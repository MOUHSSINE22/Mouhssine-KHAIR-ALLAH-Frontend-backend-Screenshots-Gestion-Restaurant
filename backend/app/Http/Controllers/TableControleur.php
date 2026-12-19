<?php

/*

Attention au nom {table} : dans les routes, le paramètre s'appelle {table} et la variable $table.
 Ce n'est pas un problème pour Laravel (table n'est réservé qu'en SQL), et l'URL reste lisible : /api/tables/3.


*/
namespace App\Http\Controllers;

use App\Models\TableRestaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/*
 * TableControleur : tables de la salle.
 * - lister : admin, serveur et caissier (plan de salle).
 * - creer, afficher, modifier, supprimer : admin seulement.
 */
class TableControleur extends Controller
{
    /**
     * Statuts d'une commande qui n'est pas encore terminée.
     * Une commande "payee" ou "annulee" ne bloque plus la table.
     */
    private const STATUTS_EN_COURS = ['en_attente', 'en_preparation', 'prete', 'servie'];

    /**
     * GET /api/tables
     * Pour le plan de salle, le serveur doit savoir quelle commande est
     * ouverte sur une table occupée (pour l'ouvrir d'un clic).
     * with(['commandes' => fonction]) : charge les commandes de chaque table,
     * mais seulement celles qui sont encore en cours (filtre dans la fonction).
     */
    public function lister(): JsonResponse
    {
        $tables = TableRestaurant::with(['commandes' => function ($requete) {
            $requete->whereIn('statut', self::STATUTS_EN_COURS)
                    ->select('id', 'table_restaurant_id', 'statut', 'total');
        }])
            ->orderBy('numero')
            ->get();

        return response()->json($tables);
    }

    /**
     * POST /api/tables
     * Reçoit : numero, nb_places
     */
    public function creer(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            // unique : deux tables ne portent pas le même numéro.
            'numero' => ['required', 'integer', 'min:1', 'unique:tables_restaurant,numero'],
            // between:1,50 : limite réaliste, et tient dans un TINYINT (max 255).
            'nb_places' => ['required', 'integer', 'between:1,50'],
        ]);

        // statut n'est pas envoyé : la base met 'libre' par défaut.
        $table = TableRestaurant::create($donnees);

        // refresh() : relit la ligne en base pour récupérer statut = 'libre'
        // (valeur par défaut mise par MySQL, inconnue du modèle avant).
        return response()->json($table->refresh(), 201);
    }

    /**
     * GET /api/tables/{table}
     */
    public function afficher(TableRestaurant $table): JsonResponse
    {
        return response()->json($table);
    }

    /**
     * PUT /api/tables/{table}
     * L'admin peut aussi forcer le statut (ex. remettre "libre" une table
     * restée bloquée par erreur).
     */
    public function modifier(Request $request, TableRestaurant $table): JsonResponse
    {
        $donnees = $request->validate([
            'numero' => [
                'sometimes', 'required', 'integer', 'min:1',
                Rule::unique('tables_restaurant', 'numero')->ignore($table->id),
            ],
            'nb_places' => ['sometimes', 'required', 'integer', 'between:1,50'],
            'statut' => ['sometimes', Rule::in(['libre', 'occupee', 'addition'])],
        ]);

        $table->update($donnees);

        return response()->json($table);
    }

    /**
     * DELETE /api/tables/{table}
     * Refusé si une commande est en cours sur la table. Les anciennes commandes
     * payées ne bloquent pas : grâce à nullOnDelete, elles gardent leur
     * historique avec table_restaurant_id = NULL.
     */
    public function supprimer(TableRestaurant $table): JsonResponse
    {
        $commandeEnCours = $table->commandes()
            ->whereIn('statut', self::STATUTS_EN_COURS)
            ->exists();

        if ($commandeEnCours) {
            return response()->json([
                'message' => 'Impossible : une commande est en cours sur cette table.',
            ], 409);
        }

        $table->delete();

        return response()->json(['message' => 'Table supprimée.']);
    }
}