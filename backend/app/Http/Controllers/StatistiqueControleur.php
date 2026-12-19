<?php

namespace App\Http\Controllers;

use App\Models\Commande;
use App\Models\LigneCommande;
use App\Models\Paiement;
use App\Models\TableRestaurant;
// Carbon : bibliothèque de dates de Laravel (now(), startOfDay(), diffInDays()...).
use Illuminate\Support\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/*
 * StatistiqueControleur : toutes les données du tableau de bord pour une période.
 * Route protégée par role:admin.
 *
 * Règle de calcul :
 * - ce qui parle d'ARGENT ENCAISSÉ (CA, modes de paiement) se lit dans
 *   "paiements", filtré sur date_paiement ;
 * - ce qui parle de COMMANDES (heures, serveurs, articles, catégories) se lit
 *   dans "commandes" PAYÉES, filtré sur date_creation.
 */
class StatistiqueControleur extends Controller
{
    /**
     * GET /api/statistiques/tableau-de-bord?debut=AAAA-MM-JJ&fin=AAAA-MM-JJ
     * Sans paramètres : les 30 derniers jours.
     */
    public function tableauDeBord(Request $request): JsonResponse
    {
        // ---------------- 1) Période ----------------
        // date : format de date valide. after_or_equal:debut : fin >= début.
        $donnees = $request->validate([
            'debut' => ['nullable', 'date'],
            'fin' => ['nullable', 'date', 'after_or_equal:debut'],
        ]);

        // startOfDay() = 00:00:00, endOfDay() = 23:59:59 : la journée de fin est
        // comprise en entier.
        $debut = isset($donnees['debut'])
            ? Carbon::parse($donnees['debut'])->startOfDay()
            : now()->subDays(29)->startOfDay();
        $fin = isset($donnees['fin'])
            ? Carbon::parse($donnees['fin'])->endOfDay()
            : now()->endOfDay();

        /*
         * Regroupement de la courbe : par JOUR jusqu'à 3 mois (92 jours), par MOIS
         * au-delà. Sinon une année donnerait 365 barres illisibles.
         * DATE_FORMAT : %Y-%m-%d = 2026-03-15 ; %Y-%m = 2026-03.
         */
        $parMois = $debut->diffInDays($fin) > 92;
        $format = $parMois ? '%Y-%m' : '%Y-%m-%d';

        /*
         * Requêtes de base, réutilisées avec clone : chaque statistique ajoute ses
         * propres select/groupBy sans modifier la requête de départ.
         */
        $paiements = Paiement::query()->whereBetween('date_paiement', [$debut, $fin]);
        $commandesPayees = Commande::query()
            ->where('commandes.statut', 'payee')
            ->whereBetween('commandes.date_creation', [$debut, $fin]);

        // ---------------- 2) Résumé (cartes du haut) ----------------
        $ca = (float) (clone $paiements)->sum('montant');
        $nbPayees = (clone $paiements)->count();

        // Remises accordées = total des commandes - montant réellement payé.
        $remises = (float) (clone $paiements)
            ->join('commandes', 'commandes.id', '=', 'paiements.commande_id')
            ->sum(DB::raw('commandes.total - paiements.montant'));

        $resume = [
            'chiffre_affaires' => $ca,
            'commandes_payees' => $nbPayees,
            // Panier moyen : CA / nombre de commandes. max(..., 1) évite /0.
            'panier_moyen' => round($ca / max($nbPayees, 1), 2),
            'remises' => round($remises, 2),
            'commandes_annulees' => Commande::where('statut', 'annulee')
                ->whereBetween('date_creation', [$debut, $fin])->count(),
        ];

        // ---------------- 3) Évolution (courbe CA + barres commandes) ----------------
        // ? : la valeur de $format est passée à part (requête préparée), sans être
        // collée dans le SQL.
        $evolution = (clone $paiements)
            ->selectRaw('DATE_FORMAT(date_paiement, ?) AS periode, SUM(montant) AS chiffre, COUNT(*) AS commandes', [$format])
            ->groupBy('periode')
            ->orderBy('periode')
            ->get();

        // ---------------- 4) CA par catégorie ----------------
        // lignes -> commandes (payées, dans la période) -> articles -> catégories.
        $parCategorie = LigneCommande::query()
            ->join('commandes', 'commandes.id', '=', 'lignes_commande.commande_id')
            ->join('articles', 'articles.id', '=', 'lignes_commande.article_id')
            ->join('categories', 'categories.id', '=', 'articles.categorie_id')
            ->where('commandes.statut', 'payee')
            ->whereBetween('commandes.date_creation', [$debut, $fin])
            ->select('categories.nom', DB::raw('SUM(lignes_commande.quantite * lignes_commande.prix_unitaire) AS chiffre'))
            ->groupBy('categories.id', 'categories.nom')
            ->orderByDesc('chiffre')
            ->get();

        // ---------------- 5) Modes de paiement ----------------
        $parMode = (clone $paiements)
            ->select('mode', DB::raw('SUM(montant) AS chiffre'), DB::raw('COUNT(*) AS nombre'))
            ->groupBy('mode')
            ->get();

        // ---------------- 6) Sur place / à emporter ----------------
        $parType = (clone $commandesPayees)
            ->select('type', DB::raw('COUNT(*) AS nombre'), DB::raw('SUM(total) AS chiffre'))
            ->groupBy('type')
            ->get();

        // ---------------- 7) Commandes par heure (affluence) ----------------
        // HOUR() : 0 à 23. Montre les heures de pointe du restaurant.
        $parHeure = (clone $commandesPayees)
            ->selectRaw('HOUR(date_creation) AS heure, COUNT(*) AS nombre')
            ->groupBy('heure')
            ->orderBy('heure')
            ->get();

        // ---------------- 8) Performance des serveurs ----------------
        $parServeur = (clone $commandesPayees)
            ->join('users', 'users.id', '=', 'commandes.utilisateur_id')
            ->select('users.name AS serveur', DB::raw('COUNT(*) AS nombre'), DB::raw('SUM(commandes.total) AS chiffre'))
            ->groupBy('users.id', 'users.name')
            ->orderByDesc('chiffre')
            ->get();

        // ---------------- 9) Top 10 des articles ----------------
        $topArticles = LigneCommande::query()
            ->join('commandes', 'commandes.id', '=', 'lignes_commande.commande_id')
            ->join('articles', 'articles.id', '=', 'lignes_commande.article_id')
            ->where('commandes.statut', 'payee')
            ->whereBetween('commandes.date_creation', [$debut, $fin])
            ->select(
                'articles.nom',
                DB::raw('SUM(lignes_commande.quantite) AS quantite_vendue'),
                DB::raw('SUM(lignes_commande.quantite * lignes_commande.prix_unitaire) AS chiffre')
            )
            ->groupBy('articles.id', 'articles.nom')
            ->orderByDesc('quantite_vendue')
            ->limit(10)
            ->get();

        // ---------------- 10) Occupation actuelle (hors période) ----------------
        $totalTables = TableRestaurant::count();
        $occupees = TableRestaurant::where('statut', '!=', 'libre')->count();

        return response()->json([
            // La période réellement utilisée, renvoyée pour l'affichage.
            'periode' => [
                'debut' => $debut->toDateString(),
                'fin' => $fin->toDateString(),
                'regroupement' => $parMois ? 'mois' : 'jour',
            ],
            'resume' => $resume,
            'evolution' => $evolution,
            'par_categorie' => $parCategorie,
            'par_mode' => $parMode,
            'par_type' => $parType,
            'par_heure' => $parHeure,
            'par_serveur' => $parServeur,
            'top_articles' => $topArticles,
            'tables' => [
                'total' => $totalTables,
                'occupees' => $occupees,
                'taux_occupation' => round($occupees / max($totalTables, 1) * 100, 1),
            ],
        ]);
    }
}