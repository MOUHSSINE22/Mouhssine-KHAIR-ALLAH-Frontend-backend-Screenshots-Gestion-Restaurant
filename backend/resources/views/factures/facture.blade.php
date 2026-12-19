{{--
    Vue Blade de la facture. dompdf la convertit en PDF.
    {{ ... }} affiche une valeur PHP (et la protège contre le HTML malveillant).
    @foreach / @if : boucles et conditions Blade.
    Les styles sont dans la page : dompdf ne charge pas de fichier CSS externe.
--}}
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <style>
        /* DejaVu Sans est incluse avec dompdf et affiche les accents (é, à...). */
        body { font-family: 'DejaVu Sans', sans-serif; font-size: 11px; color: #222; }
        h1 { font-size: 18px; margin: 0; }
        .centre { text-align: center; }
        .droite { text-align: right; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th { border-bottom: 1px solid #222; text-align: left; padding: 4px 0; }
        td { padding: 3px 0; border-bottom: 1px dotted #999; }
        .total td { border: none; font-weight: bold; font-size: 13px; }
    </style>
</head>
<body>
    <div class="centre">
        <h1>Restaurant</h1>
        <p>Facture n° {{ str_pad($commande->id, 6, '0', STR_PAD_LEFT) }}</p>
    </div>

    {{-- format() : date lisible. Les dates sont des objets Carbon grâce aux casts. --}}
    <p>
        Date : {{ $commande->paiement->date_paiement->format('d/m/Y H:i') }}<br>
        {{-- ?-> : si la commande n'a pas de table (à emporter), pas d'erreur. --}}
        @if ($commande->tableRestaurant)
            Table : {{ $commande->tableRestaurant->numero }}<br>
        @else
            À emporter<br>
        @endif
        Serveur : {{ $commande->serveur?->name }}<br>
        Caissier : {{ $commande->paiement->caissier?->name }}
    </p>

    <table>
        <tr>
            <th>Article</th>
            <th class="droite">Qté</th>
            <th class="droite">P.U.</th>
            <th class="droite">Total</th>
        </tr>
        {{-- Une ligne par article. Le prix est celui copié au moment de la commande. --}}
        @foreach ($commande->lignes as $ligne)
            <tr>
                <td>{{ $ligne->article->nom }}</td>
                <td class="droite">{{ $ligne->quantite }}</td>
                {{-- number_format(nombre, 2, ',', ' ') : 1 234,50 (format marocain/français). --}}
                <td class="droite">{{ number_format($ligne->prix_unitaire, 2, ',', ' ') }}</td>
                <td class="droite">{{ number_format($ligne->quantite * $ligne->prix_unitaire, 2, ',', ' ') }}</td>
            </tr>
        @endforeach
    </table>

    <table>
        <tr class="total">
            <td>Sous-total</td>
            <td class="droite">{{ number_format($commande->total, 2, ',', ' ') }} DH</td>
        </tr>
        {{-- La remise n'apparaît que si elle existe. --}}
        @if ($commande->paiement->remise > 0)
            <tr>
                <td>Remise ({{ rtrim(rtrim($commande->paiement->remise, '0'), '.') }} %)</td>
                <td class="droite">- {{ number_format($commande->total - $commande->paiement->montant, 2, ',', ' ') }} DH</td>
            </tr>
        @endif
        <tr class="total">
            <td>Total payé ({{ $commande->paiement->mode === 'especes' ? 'espèces' : 'carte' }})</td>
            <td class="droite">{{ number_format($commande->paiement->montant, 2, ',', ' ') }} DH</td>
        </tr>
    </table>

    <p class="centre">Merci de votre visite !</p>
</body>
</html>