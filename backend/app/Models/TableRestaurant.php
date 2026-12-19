<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/*
 * Modèle TableRestaurant : une table de la salle.
 */
class TableRestaurant extends Model
{
    // Obligatoire : Laravel devinerait "table_restaurants".
    protected $table = 'tables_restaurant';

    const CREATED_AT = 'date_creation';
    const UPDATED_AT = 'date_modification';

    protected $fillable = ['numero', 'nb_places', 'statut'];

    /**
     * commandes() : toutes les commandes passées à cette table.
     * Clé étrangère précisée car Laravel chercherait "table_restaurant_id"...
     * qui est justement notre nom, mais on l'écrit pour être explicite.
     */
    public function commandes(): HasMany
    {
        return $this->hasMany(Commande::class, 'table_restaurant_id');
    }
}