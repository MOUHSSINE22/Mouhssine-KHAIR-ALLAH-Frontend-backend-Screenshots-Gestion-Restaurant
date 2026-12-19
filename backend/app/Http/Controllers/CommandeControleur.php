<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Commande;
use App\Models\TableRestaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
// DB : pour DB::transaction().
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
// ValidationException : permet de renvoyer une erreur 422 sur un champ précis
// depuis n'importe où dans le code (pas seulement dans validate()).
use Illuminate\Validation\ValidationException;

/*
 * CommandeControleur : prise de commande par le serveur et suivi des statuts.
 *
 * [NOUVEAU] Règle de visibilité :
 * - un SERVEUR ne voit et ne modifie que les commandes qu'il a prises lui-même
 *   (colonne utilisateur_id) ;
 * - l'admin, le cuisinier et le caissier voient toutes les commandes, car la
 *   cuisine et la caisse travaillent pour tous les serveurs.
 */
class CommandeControleur extends Controller
{
    /** Statuts d'une commande pas encore terminée. */
    private const STATUTS_EN_COURS = ['en_attente', 'en_preparation', 'prete', 'servie'];

    /**
     * Passages de statut autorisés : depuis la clé, on peut aller vers les valeurs.
     * Exemple : une commande "prete" peut devenir "servie" ou "annulee".
     * "payee" n'apparaît nulle part : seul le paiement (partie 7) la met.
     */
    private const PASSAGES = [
        'en_attente'     => ['en_preparation', 'annulee'],
        'en_preparation' => ['prete', 'annulee'],
        'prete'          => ['servie', 'annulee'],
        'servie'         => ['annulee'],
    ];

    /**
     * Statuts que chaque rôle a le droit de mettre.
     * Le cuisinier ne peut pas marquer "servie" (il n'est pas en salle),
     * le serveur ne peut pas marquer "prete" (c'est la cuisine qui le sait).
     */
    private const STATUTS_PAR_ROLE = [
        'cuisinier' => ['en_preparation', 'prete'],
        'serveur'   => ['servie', 'annulee'],
        'admin'     => ['en_preparation', 'prete', 'servie', 'annulee'],
    ];

    /**
     * GET /api/commandes
     * Filtres facultatifs :
     *   ?statut=prete,servie   un ou plusieurs statuts séparés par des virgules
     *   ?date=2026-12-10       commandes d'un jour (historique admin)
     */
    public function lister(Request $request): JsonResponse
    {
        $utilisateur = auth('api')->user();

        $commandes = Commande::with(['tableRestaurant:id,numero', 'serveur:id,name'])
            // [NOUVEAU] Un serveur ne reçoit que SES commandes.
            // when(condition, ...) : le filtre n'est ajouté que si l'utilisateur
            // connecté est un serveur. Pour les autres rôles, rien ne change.
            ->when($utilisateur->role === 'serveur', fn ($q) => $q->where('utilisateur_id', $utilisateur->id))
            // explode(',', ...) : "prete,servie" -> ['prete', 'servie'].
            ->when($request->filled('statut'), fn ($q) => $q->whereIn('statut', explode(',', $request->string('statut'))))
            // whereDate : compare seulement la date, sans l'heure.
            ->when($request->filled('date'), fn ($q) => $q->whereDate('date_creation', $request->date('date')))
            // Les plus récentes en premier.
            ->orderByDesc('date_creation')
            ->get();

        return response()->json($commandes);
    }

    /**
     * GET /api/commandes/{commande}
     * Détail complet : lignes avec le nom de chaque article, table, serveur, paiement.
     */
    public function afficher(Commande $commande): JsonResponse
    {
        // [NOUVEAU] Un serveur ne peut pas ouvrir la commande d'un collègue.
        $this->verifierProprietaire($commande);

        return response()->json(
            $commande->load(['lignes.article:id,nom', 'tableRestaurant:id,numero', 'serveur:id,name', 'paiement'])
        );
    }

    /**
     * POST /api/commandes
     * Reçoit :
     * {
     *   "type": "sur_place",
     *   "table_restaurant_id": 4,
     *   "lignes": [
     *     { "article_id": 7, "quantite": 2, "remarque": "sans olives" },
     *     { "article_id": 12, "quantite": 1 }
     *   ]
     * }
     * Pas de vérification de propriétaire ici : la commande n'existe pas encore,
     * et elle est créée au nom du serveur connecté.
     */
    public function creer(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            'type' => ['required', Rule::in(['sur_place', 'a_emporter'])],
            // required_if : la table est obligatoire SEULEMENT pour sur place.
            'table_restaurant_id' => ['required_if:type,sur_place', 'nullable', 'integer', 'exists:tables_restaurant,id'],
            // array + min:1 : au moins un article ; une commande vide n'a pas de sens.
            'lignes' => ['required', 'array', 'min:1'],
            // lignes.* : règle appliquée à CHAQUE élément du tableau.
            'lignes.*.article_id' => ['required', 'integer', 'exists:articles,id'],
            // between:1,99 : évite une faute de frappe comme 200 tajines.
            'lignes.*.quantite' => ['required', 'integer', 'between:1,99'],
            'lignes.*.remarque' => ['nullable', 'string', 'max:255'],
        ]);

        // À emporter : pas de table, même si React en a envoyé une par erreur.
        $tableId = $donnees['type'] === 'sur_place' ? $donnees['table_restaurant_id'] : null;

        // Une table déjà occupée ne peut pas recevoir une 2e commande :
        // le serveur doit ajouter les articles à la commande existante.
        if ($tableId) {
            $table = TableRestaurant::findOrFail($tableId);
            if ($table->statut !== 'libre') {
                return response()->json([
                    'message' => "La table {$table->numero} est déjà occupée : ajoutez les articles à sa commande en cours.",
                ], 409);
            }
        }

        // Tout ce qui est dans la fonction est enregistré ensemble, ou pas du tout.
        $commande = DB::transaction(function () use ($donnees, $tableId) {
            $commande = Commande::create([
                'table_restaurant_id' => $tableId,
                // id() : l'id du serveur connecté (lu dans le token).
                // On ne le prend JAMAIS dans la requête : un serveur pourrait
                // sinon créer une commande au nom d'un autre.
                'utilisateur_id' => auth('api')->id(),
                'type' => $donnees['type'],
                'statut' => 'en_attente',
            ]);

            $this->ajouterLignes($commande, $donnees['lignes']);
            $commande->recalculerTotal();

            // La table passe en "occupee" sur le plan de salle.
            if ($tableId) {
                TableRestaurant::whereKey($tableId)->update(['statut' => 'occupee']);
            }

            return $commande;
        });

        return response()->json($commande->load(['lignes.article:id,nom', 'tableRestaurant:id,numero']), 201);
    }

    /**
     * POST /api/commandes/{commande}/articles
     * Le client commande un dessert après le plat : on ajoute des lignes à la
     * même commande. Reçoit : { "lignes": [ ... même format que creer() ... ] }
     */
    public function ajouterArticles(Request $request, Commande $commande): JsonResponse
    {
        // [NOUVEAU] Seul le serveur de la commande (ou l'admin) peut y ajouter des articles.
        $this->verifierProprietaire($commande);

        if (! in_array($commande->statut, self::STATUTS_EN_COURS, true)) {
            return response()->json([
                'message' => 'Cette commande est terminée (payée ou annulée) : impossible d\'ajouter des articles.',
            ], 409);
        }

        $donnees = $request->validate([
            'lignes' => ['required', 'array', 'min:1'],
            'lignes.*.article_id' => ['required', 'integer', 'exists:articles,id'],
            'lignes.*.quantite' => ['required', 'integer', 'between:1,99'],
            'lignes.*.remarque' => ['nullable', 'string', 'max:255'],
        ]);

        DB::transaction(function () use ($commande, $donnees) {
            $this->ajouterLignes($commande, $donnees['lignes']);
            $commande->recalculerTotal();

            // Les nouveaux plats doivent passer en cuisine : si la commande
            // était déjà prête ou servie, elle revient "en_attente" pour réapparaître
            // sur l'écran cuisine. Les anciennes lignes gardent leur statut "prete".
            if (in_array($commande->statut, ['prete', 'servie'], true)) {
                $commande->update(['statut' => 'en_attente']);
            }
        });

        return response()->json($commande->load('lignes.article:id,nom'));
    }

    /**
     * PATCH /api/commandes/{commande}/statut
     * Reçoit : { "statut": "en_preparation" }
     * Vérifie trois choses : le serveur est bien celui de la commande, le rôle a
     * le droit de mettre ce statut, et le passage est logique.
     */
    public function changerStatut(Request $request, Commande $commande): JsonResponse
    {
        // [NOUVEAU] Un serveur ne peut pas marquer "servie" ou annuler la commande
        // d'un collègue. Le cuisinier n'est pas concerné : il travaille sur toutes.
        $this->verifierProprietaire($commande);

        $donnees = $request->validate([
            'statut' => ['required', Rule::in(['en_preparation', 'prete', 'servie', 'annulee'])],
        ]);
        $nouveau = $donnees['statut'];
        $role = auth('api')->user()->role;

        // 1) Le rôle a-t-il le droit ? ?? [] : un caissier n'a aucun statut autorisé ici.
        if (! in_array($nouveau, self::STATUTS_PAR_ROLE[$role] ?? [], true)) {
            return response()->json([
                'message' => "Le rôle {$role} ne peut pas mettre le statut {$nouveau}.",
            ], 403);
        }

        // 2) Le passage est-il logique ? On ne peut pas aller de en_attente à servie.
        $autorises = self::PASSAGES[$commande->statut] ?? [];
        if (! in_array($nouveau, $autorises, true)) {
            return response()->json([
                'message' => "Passage impossible : {$commande->statut} → {$nouveau}.",
            ], 409);
        }

        DB::transaction(function () use ($commande, $nouveau) {
            $commande->update(['statut' => $nouveau]);

            // Les lignes suivent la commande en cuisine. On ne touche pas aux lignes
            // déjà "prete" (plats servis avant un ajout d'articles).
            if (in_array($nouveau, ['en_preparation', 'prete'], true)) {
                $commande->lignes()->where('statut', '!=', 'prete')->update(['statut' => $nouveau]);
            }

            // Commande annulée : la table redevient libre.
            if ($nouveau === 'annulee') {
                $this->libererTable($commande);
            }
        });

        return response()->json($commande->fresh(['lignes.article:id,nom', 'tableRestaurant:id,numero']));
    }

    /**
     * POST /api/commandes/{commande}/addition
     * Le serveur signale que les clients demandent l'addition : la table
     * change de couleur sur le plan et le caissier sait qu'il doit encaisser.
     */
    public function demanderAddition(Commande $commande): JsonResponse
    {
        // [NOUVEAU] Seul le serveur de la commande (ou l'admin) peut demander l'addition.
        $this->verifierProprietaire($commande);

        if ($commande->statut !== 'servie' || ! $commande->table_restaurant_id) {
            return response()->json([
                'message' => 'L\'addition se demande sur une commande servie, sur place.',
            ], 409);
        }

        $commande->tableRestaurant()->update(['statut' => 'addition']);

        return response()->json(['message' => 'Addition demandée.']);
    }

    /**
     * [NOUVEAU] verifierProprietaire() : PRIVÉE.
     * Bloque un serveur qui essaie d'agir sur la commande d'un autre serveur.
     * - Rôle serveur + commande prise par quelqu'un d'autre -> erreur 403.
     * - Tous les autres cas (admin, cuisinier, caissier, ou le bon serveur) -> on continue.
     *
     * abort(403, message) : arrête immédiatement la méthode et renvoie une erreur
     * 403. Grâce à shouldRenderJsonWhen (bootstrap/app.php), elle arrive en JSON :
     * { "message": "Cette commande appartient à un autre serveur." }
     *
     * Pourquoi une méthode séparée ? La même vérification sert dans 4 méthodes :
     * l'écrire une seule fois évite les oublis et les différences.
     */
    private function verifierProprietaire(Commande $commande): void
    {
        $utilisateur = auth('api')->user();

        // !== : comparaison stricte. Les deux valeurs sont des entiers grâce à Eloquent.
        if ($utilisateur->role === 'serveur' && $commande->utilisateur_id !== $utilisateur->id) {
            abort(403, 'Cette commande appartient à un autre serveur.');
        }
    }

    /**
     * ajouterLignes() : PRIVÉE, utilisée par creer() et ajouterArticles().
     * Pour chaque ligne : vérifie que l'article est disponible et COPIE son prix
     * actuel dans prix_unitaire (pour que les factures ne changent jamais).
     */
    private function ajouterLignes(Commande $commande, array $lignes): void
    {
        foreach ($lignes as $index => $ligne) {
            $article = Article::findOrFail($ligne['article_id']);

            // Plat épuisé : erreur 422 sur le champ précis (lignes.0.article_id).
            // Comme on est dans une transaction, rien n'est enregistré.
            if (! $article->est_disponible) {
                throw ValidationException::withMessages([
                    "lignes.{$index}.article_id" => "« {$article->nom} » n'est plus disponible.",
                ]);
            }

            // create() via la relation : commande_id est rempli automatiquement.
            $commande->lignes()->create([
                'article_id' => $article->id,
                'quantite' => $ligne['quantite'],
                'prix_unitaire' => $article->prix,
                'remarque' => $ligne['remarque'] ?? null,
                'statut' => 'en_attente',
            ]);
        }
    }

    /**
     * libererTable() : PRIVÉE. Remet la table "libre" si plus aucune commande
     * n'y est en cours. Utilisée à l'annulation.
     */
    private function libererTable(Commande $commande): void
    {
        if (! $commande->table_restaurant_id) {
            return; // à emporter : pas de table
        }

        $encoreOccupee = Commande::where('table_restaurant_id', $commande->table_restaurant_id)
            ->whereKeyNot($commande->id)
            ->whereIn('statut', self::STATUTS_EN_COURS)
            ->exists();

        if (! $encoreOccupee) {
            TableRestaurant::whereKey($commande->table_restaurant_id)->update(['statut' => 'libre']);
        }
    }
}