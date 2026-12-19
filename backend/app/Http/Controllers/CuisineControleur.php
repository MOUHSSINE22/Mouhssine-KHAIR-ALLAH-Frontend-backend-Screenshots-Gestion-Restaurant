<?php

/*Le cuisinier a une seule page : les commandes à préparer, 
les plus anciennes en premier. React rappelle cette route toutes les 5 secondes (polling) pour voir les nouvelles commandes ; 
le changement de statut passe par PATCH /commandes/{id}/statut de la partie 5.*/
namespace App\Http\Controllers;

use App\Models\Commande;
use Illuminate\Http\JsonResponse;

/*
 * CuisineControleur : ce que la cuisine doit préparer.
 * Route protégée par role:cuisinier,admin.
 */
class CuisineControleur extends Controller
{
    /**
     * GET /api/cuisine/commandes
     *
     * Renvoie les commandes "en_attente" et "en_preparation" avec :
     * - seulement les lignes PAS encore prêtes : après un ajout d'articles,
     *   le cuisinier ne voit que les nouveaux plats, pas ceux déjà servis ;
     * - le nom de l'article et la remarque ("sans oignon") de chaque ligne ;
     * - le numéro de table (ou rien si à emporter).
     *
     * React range ensuite les commandes en deux colonnes selon leur statut.
     */
    public function commandesAPreparer(): JsonResponse
    {
        $commandes = Commande::query()
            // Seulement ce qui concerne la cuisine. "prete" n'y est plus :
            // une fois prête, la commande disparaît de l'écran.
            ->whereIn('statut', ['en_attente', 'en_preparation'])
            ->with([
                // Fonction dans with() : filtre les lignes chargées.
                'lignes' => fn ($q) => $q->where('statut', '!=', 'prete')
                    ->with('article:id,nom')
                    ->select('id', 'commande_id', 'article_id', 'quantite', 'remarque', 'statut'),
                'tableRestaurant:id,numero',
            ])
            // select() : on ne renvoie que les colonnes utiles à la cuisine
            // (pas le total ni le serveur), réponse plus légère pour le polling.
            ->select('id', 'table_restaurant_id', 'type', 'statut', 'date_creation')
            // La plus ancienne d'abord : premier arrivé, premier servi.
            ->orderBy('date_creation')
            ->get();

        return response()->json($commandes);
    }
}