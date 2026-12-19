<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/*
 * Modèle ClotureJournaliere : bilan de caisse d'une journée.
 */
class ClotureJournaliere extends Model
{
    // Obligatoire : Laravel devinerait "cloture_journalieres".
    protected $table = 'clotures_journalieres';

    const CREATED_AT = 'date_creation';
    const UPDATED_AT = 'date_modification';

    protected $fillable = [
        'date', 'total_especes', 'total_carte', 'nb_commandes', 'cloture_par',
    ];

    /**
     * date 'date' : objet Carbon sans heure, pour comparer facilement les jours.
     */
    protected function casts(): array
    {
        return [
            'date' => 'date',
            'total_especes' => 'decimal:2',
            'total_carte' => 'decimal:2',
        ];
    }

    /** cloturePar() : l'employé qui a clôturé la journée. */
    public function cloturePar(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cloture_par');
    }
}