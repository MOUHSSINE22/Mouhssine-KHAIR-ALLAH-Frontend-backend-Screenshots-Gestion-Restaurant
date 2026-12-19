<?php

namespace App\Models;

// (1) Les deux "use" ajoutés pour l'URL de la photo :
// Attribute : sert à créer un champ calculé (accesseur).
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
// Storage : sert à construire l'URL publique du fichier.
use Illuminate\Support\Facades\Storage;

/*
 * Modèle Article : un plat ou une boisson du menu.
 */
class Article extends Model
{
    protected $table = 'articles';

    const CREATED_AT = 'date_creation';
    const UPDATED_AT = 'date_modification';

    protected $fillable = [
        'categorie_id', 'nom', 'description', 'prix', 'image', 'est_disponible',
    ];

    // (2) Le code ajouté commence ici, juste après $fillable.

    /**
     * $appends : champs calculés ajoutés automatiquement au JSON.
     * Sans cette ligne, image_url existerait en PHP mais pas dans la réponse API.
     */
    protected $appends = ['image_url'];

    /**
     * imageUrl() -> champ "image_url".
     * Laravel transforme le nom de la méthode en snake_case : imageUrl -> image_url.
     * Storage::disk('public')->url() construit http://localhost:8000/storage/articles/xxx.jpg
     * à partir de APP_URL. Si l'article n'a pas de photo, on renvoie null.
     */
    protected function imageUrl(): Attribute
    {
        return Attribute::get(
            fn () => $this->image ? Storage::disk('public')->url($this->image) : null
        );
    }

    // (2) Fin du code ajouté.

    /**
     * casts() :
     * - prix 'decimal:2' : toujours renvoyé avec 2 décimales ("45.00").
     * - est_disponible 'boolean' : renvoie true/false au lieu de 1/0.
     */
    protected function casts(): array
    {
        return [
            'prix' => 'decimal:2',
            'est_disponible' => 'boolean',
        ];
    }

    /** categorie() : la catégorie de l'article. */
    public function categorie(): BelongsTo
    {
        return $this->belongsTo(Categorie::class, 'categorie_id');
    }

    /** lignesCommande() : toutes les fois où cet article a été commandé. */
    public function lignesCommande(): HasMany
    {
        return $this->hasMany(LigneCommande::class, 'article_id');
    }
}