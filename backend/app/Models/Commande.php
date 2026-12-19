<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
// DB : façade pour écrire un morceau de SQL brut (utilisé dans recalculerTotal).
use Illuminate\Support\Facades\DB;

/*
 * Modèle Commande : en-tête d'une commande (table, serveur, statut, total).
 */
class Commande extends Model
{
    protected $table = 'commandes';

    const CREATED_AT = 'date_creation';
    const UPDATED_AT = 'date_modification';

    protected $fillable = [
        'table_restaurant_id', 'utilisateur_id', 'type', 'statut', 'total',
    ];

    protected function casts(): array
    {
        return ['total' => 'decimal:2'];
    }

    /**
     * tableRestaurant() : la table de la commande (null si à emporter).
     */
    public function tableRestaurant(): BelongsTo
    {
        return $this->belongsTo(TableRestaurant::class, 'table_restaurant_id');
    }

    /**
     * serveur() : l'employé qui a pris la commande.
     * On l'appelle "serveur" (et pas "user") pour que le code se lise bien :
     * $commande->serveur->name
     */
    public function serveur(): BelongsTo
    {
        return $this->belongsTo(User::class, 'utilisateur_id');
    }

    /**
     * lignes() : les articles de la commande.
     * Utilisation : Commande::with('lignes.article')->find(12)
     * charge la commande, ses lignes, et l'article de chaque ligne.
     */
    public function lignes(): HasMany
    {
        return $this->hasMany(LigneCommande::class, 'commande_id');
    }

    /**
     * paiement() : le paiement de la commande (null tant qu'elle n'est pas payée).
     * hasOne car une commande n'a qu'un seul paiement (colonne unique).
     */
    public function paiement(): HasOne
    {
        return $this->hasOne(Paiement::class, 'commande_id');
    }

    /**
     * recalculerTotal() : recalcule le total à partir des lignes et l'enregistre.
     * À appeler après chaque ajout ou suppression d'article.
     * Le calcul est fait par MySQL : SUM(quantite * prix_unitaire), en une seule
     * requête, au lieu de charger toutes les lignes en PHP.
     */
    public function recalculerTotal(): void
    {
        $this->total = $this->lignes()->sum(DB::raw('quantite * prix_unitaire'));
        $this->save();
    }
}