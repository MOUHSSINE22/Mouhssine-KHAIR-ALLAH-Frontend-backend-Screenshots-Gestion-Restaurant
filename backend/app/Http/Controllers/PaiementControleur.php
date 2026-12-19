<?php
/* Le caissier encaisse une commande servie : il choisit le mode (espèces ou carte) et une remise éventuelle. 
Le paiement met la commande en payee et libère la table.*/

namespace App\Http\Controllers;

use App\Models\Commande;
use App\Models\Paiement;
use App\Models\TableRestaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/*
 * PaiementControleur : encaissement d'une commande.
 * Route protégée par role:caissier,admin.
 */
class PaiementControleur extends Controller
{
    /**
     * POST /api/commandes/{commande}/paiement
     * Reçoit : { "mode": "especes", "remise": 10 }   (remise en %, facultative)
     */
    public function encaisser(Request $request, Commande $commande): JsonResponse
    {
        $donnees = $request->validate([
            'mode' => ['required', Rule::in(['especes', 'carte'])],
            // between:0,100 : une remise de 150 % n'a pas de sens.
            'remise' => ['nullable', 'numeric', 'between:0,100'],
        ]);

        // On n'encaisse qu'une commande servie (les clients ont mangé).
        // Pour à emporter, "prete" suffit : le client part avec son sac.
        $encaissable = $commande->statut === 'servie'
            || ($commande->type === 'a_emporter' && $commande->statut === 'prete');

        if (! $encaissable) {
            return response()->json([
                'message' => "Cette commande ne peut pas être encaissée (statut : {$commande->statut}).",
            ], 409);
        }

        // Double clic sur "Encaisser" : la colonne commande_id est unique dans
        // paiements, MySQL refuserait. On vérifie avant pour un message clair.
        if ($commande->paiement()->exists()) {
            return response()->json(['message' => 'Cette commande est déjà payée.'], 409);
        }

        $remise = (float) ($donnees['remise'] ?? 0);

        // Montant après remise, arrondi au centime.
        // Exemple : 135 DH avec 10 % -> 135 x (1 - 10/100) = 121,50 DH.
        $montant = round($commande->total * (1 - $remise / 100), 2);

        $paiement = DB::transaction(function () use ($commande, $donnees, $remise, $montant) {
            $paiement = Paiement::create([
                'commande_id' => $commande->id,
                // Le caissier connecté, jamais pris dans la requête.
                'caissier_id' => auth('api')->id(),
                'montant' => $montant,
                'remise' => $remise,
                'mode' => $donnees['mode'],
                // now() : date et heure actuelles (fuseau Africa/Casablanca
                // si 'timezone' est réglé dans config/app.php).
                'date_paiement' => now(),
            ]);

            $commande->update(['statut' => 'payee']);

            // La table redevient libre, sauf si une autre commande y est encore ouverte.
            if ($commande->table_restaurant_id) {
                $autreCommande = Commande::where('table_restaurant_id', $commande->table_restaurant_id)
                    ->whereKeyNot($commande->id)
                    ->whereIn('statut', ['en_attente', 'en_preparation', 'prete', 'servie'])
                    ->exists();

                if (! $autreCommande) {
                    TableRestaurant::whereKey($commande->table_restaurant_id)->update(['statut' => 'libre']);
                }
            }

            return $paiement;
        });

        return response()->json($paiement, 201);
    }
}