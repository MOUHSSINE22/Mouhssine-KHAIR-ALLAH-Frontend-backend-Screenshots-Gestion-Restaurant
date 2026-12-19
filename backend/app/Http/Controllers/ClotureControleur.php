<?php

namespace App\Http\Controllers;

use App\Models\ClotureJournaliere;
use App\Models\Commande;
use App\Models\Paiement;
use Illuminate\Http\JsonResponse;

/*
 * ClotureControleur : bilan de caisse de la journée.
 * Routes protégées par role:caissier,admin.
 */
class ClotureControleur extends Controller
{
    /**
     * GET /api/clotures
     * Historique des clôtures, la plus récente d'abord, avec le nom de
     * l'employé qui a clôturé.
     */
    public function lister(): JsonResponse
    {
        return response()->json(
            ClotureJournaliere::with('cloturePar:id,name')->orderByDesc('date')->get()
        );
    }

    /**
     * POST /api/clotures
     * Clôture la journée d'aujourd'hui. Rien à envoyer dans le corps.
     */
    public function cloturerJournee(): JsonResponse
    {
        // today() : la date du jour à minuit, dans le fuseau de config/app.php.
        $aujourdhui = today();

        // Une seule clôture par jour (colonne date unique).
        if (ClotureJournaliere::whereDate('date', $aujourdhui)->exists()) {
            return response()->json(['message' => 'La journée est déjà clôturée.'], 409);
        }

        // On refuse de clôturer s'il reste des commandes servies non payées :
        // elles manqueraient dans le bilan.
        $nonPayees = Commande::where('statut', 'servie')->count();
        if ($nonPayees > 0) {
            return response()->json([
                'message' => "Impossible : {$nonPayees} commande(s) servie(s) pas encore encaissée(s).",
            ], 409);
        }

        // Requête de base : les paiements dont la date est aujourd'hui.
        // clone : on réutilise la même requête pour 3 calculs sans qu'un filtre
        // ajouté pour l'un (ex. mode = especes) s'applique aux autres.
        $paiementsDuJour = Paiement::whereDate('date_paiement', $aujourdhui);

        // sum('montant') : SUM(montant) calculé par MySQL.
        $totalEspeces = (clone $paiementsDuJour)->where('mode', 'especes')->sum('montant');
        $totalCarte = (clone $paiementsDuJour)->where('mode', 'carte')->sum('montant');
        // Un paiement = une commande payée.
        $nbCommandes = (clone $paiementsDuJour)->count();

        $cloture = ClotureJournaliere::create([
            'date' => $aujourdhui,
            'total_especes' => $totalEspeces,
            'total_carte' => $totalCarte,
            'nb_commandes' => $nbCommandes,
            'cloture_par' => auth('api')->id(),
        ]);

        return response()->json($cloture, 201);
    }
}