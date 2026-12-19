<?php

namespace App\Http\Controllers;

use App\Models\Commande;
// Pdf : façade fournie par barryvdh/laravel-dompdf.
use Barryvdh\DomPDF\Facade\Pdf;

/*
 * FactureControleur : génère la facture PDF d'une commande payée.
 * Route protégée par role:caissier,admin.
 */
class FactureControleur extends Controller
{
    /**
     * GET /api/commandes/{commande}/facture
     * Renvoie un fichier PDF (pas du JSON). React le télécharge avec
     * axios { responseType: 'blob' } puis l'ouvre ou l'imprime.
     */
    public function telechargerPdf(Commande $commande)
    {
        // Pas de facture tant que la commande n'est pas payée : le montant
        // final (avec remise) n'est connu qu'au paiement.
        if (! $commande->paiement) {
            return response()->json(['message' => 'Facture disponible après le paiement.'], 409);
        }

        // Tout ce dont la facture a besoin, chargé en une fois.
        $commande->load(['lignes.article:id,nom', 'tableRestaurant:id,numero', 'serveur:id,name', 'paiement.caissier:id,name']);

        // loadView('factures.facture', [...]) : utilise le fichier
        // resources/views/factures/facture.blade.php, et lui passe $commande.
        // setPaper('a5') : format A5, taille habituelle d'une note de restaurant.
        $pdf = Pdf::loadView('factures.facture', ['commande' => $commande])
            ->setPaper('a5');

        // download() : force le téléchargement avec ce nom de fichier.
        // str_pad : numéro sur 6 chiffres -> facture-000012.pdf.
        return $pdf->download('facture-' . str_pad($commande->id, 6, '0', STR_PAD_LEFT) . '.pdf');
    }
}