<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/*
 * Modèle Paiement : encaissement d'une commande.
 */
class Paiement extends Model
{
    protected $table = 'paiements';

    const CREATED_AT = 'date_creation';
    const UPDATED_AT = 'date_modification';

    protected $fillable = [
        'commande_id', 'caissier_id', 'montant', 'remise', 'mode', 'date_paiement',
    ];

    /**
     * date_paiement 'datetime' : devient un objet Carbon, ce qui permet
     * $paiement->date_paiement->format('d/m/Y H:i') sur la facture.
     */
    protected function casts(): array
    {
        return [
            'montant' => 'decimal:2',
            'remise' => 'decimal:2',
            'date_paiement' => 'datetime',
        ];
    }

    /** commande() : la commande payée. */
    public function commande(): BelongsTo
    {
        return $this->belongsTo(Commande::class, 'commande_id');
    }

    /** caissier() : l'employé qui a encaissé. */
    public function caissier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'caissier_id');
    }
}