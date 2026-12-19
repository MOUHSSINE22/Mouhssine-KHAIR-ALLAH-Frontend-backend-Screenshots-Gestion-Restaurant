<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/*
 * Modèle Categorie : une rubrique du menu (Entrées, Plats, Boissons...).
 */
class Categorie extends Model
{
    /**
     * $table : nom réel de la table. Ici Laravel aurait deviné "categories"
     * correctement, mais on l'écrit dans tous les modèles pour être cohérent.
     */
    protected $table = 'categories';

    /**
     * Par défaut, Laravel remplit created_at et updated_at.
     * Nos colonnes s'appellent date_creation et date_modification :
     * ces deux constantes disent à Laravel lesquelles remplir.
     * Sans elles, chaque save() plante avec "Unknown column 'updated_at'".
     */
    const CREATED_AT = 'date_creation';
    const UPDATED_AT = 'date_modification';

    /**
     * Colonnes remplissables par l'admin via le formulaire.
     * id et les dates ne sont pas dedans : Laravel/MySQL les gèrent.
     */
    protected $fillable = ['nom', 'ordre'];

    /**
     * articles() : tous les articles de cette catégorie.
     * Le 2e paramètre est la clé étrangère dans la table articles.
     * Utilisation : $categorie->articles  ou  Categorie::with('articles')->get()
     * (with() charge tout en 2 requêtes au lieu d'une requête par catégorie).
     */
    public function articles(): HasMany
    {
        return $this->hasMany(Article::class, 'categorie_id');
    }
}