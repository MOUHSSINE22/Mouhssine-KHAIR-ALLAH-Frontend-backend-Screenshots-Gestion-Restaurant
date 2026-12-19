<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/*
 * Modèle LigneCommande : un article dans une commande, avec quantité et prix.
 */
class LigneCommande extends Model
{
    // Obligatoire : Laravel devinerait "ligne_commandes".
    protected $table = 'lignes_commande';

    const CREATED_AT = 'date_creation';
    const UPDATED_AT = 'date_modification';

    protected $fillable = [
        'commande_id', 'article_id', 'quantite', 'prix_unitaire', 'remarque', 'statut',
    ];

    protected function casts(): array
    {
        return ['prix_unitaire' => 'decimal:2'];
    }

    /** commande() : la commande dont fait partie la ligne. */
    public function commande(): BelongsTo
    {
        return $this->belongsTo(Commande::class, 'commande_id');
    }

    /** article() : l'article commandé (pour afficher son nom). */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class, 'article_id');
    }
}