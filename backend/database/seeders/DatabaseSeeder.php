<?php

namespace Database\Seeders;

use App\Models\Article;
use App\Models\Categorie;
use App\Models\TableRestaurant;
use App\Models\User;
use Illuminate\Database\Seeder;

/*
 * DatabaseSeeder : lancé par "php artisan db:seed" ou "migrate:fresh --seed".
 * Crée un jeu de données réaliste pour tester chaque rôle.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // ------------------------------------------------------------------
        // 1) Un compte par rôle. Mot de passe commun "password" (test seulement).
        //    Le cast 'hashed' du modèle User le hache automatiquement.
        //    updateOrCreate : si l'email existe déjà (seeder relancé sans fresh),
        //    on met à jour au lieu de créer un doublon -> pas d'erreur "unique".
        // ------------------------------------------------------------------
        $comptes = [
            ['name' => 'Administrateur', 'email' => 'admin@restaurant.ma',     'role' => 'admin'],
            ['name' => 'Karim',          'email' => 'serveur@restaurant.ma',   'role' => 'serveur'],
            ['name' => 'Salma',          'email' => 'cuisinier@restaurant.ma', 'role' => 'cuisinier'],
            ['name' => 'Youssef',        'email' => 'caissier@restaurant.ma',  'role' => 'caissier'],
        ];

        foreach ($comptes as $compte) {
            User::updateOrCreate(
                ['email' => $compte['email']],                                    // critère de recherche
                $compte + ['password' => 'password', 'est_actif' => true]        // valeurs à mettre
            );
        }

        // ------------------------------------------------------------------
        // 2) Le menu : catégories avec leurs articles (prix en DH).
        //    Tableau [nom catégorie => [[nom article, prix], ...]].
        // ------------------------------------------------------------------
        $menu = [
            'Entrées' => [['Salade marocaine', 25], ['Harira', 20], ['Briouates (4 pièces)', 30]],
            'Plats' => [['Tajine poulet olives', 60], ['Couscous royal', 75], ['Brochettes de viande', 70]],
            'Desserts' => [['Pastilla au lait', 30], ['Salade de fruits', 25]],
            'Boissons' => [['Thé à la menthe', 15], ['Jus d\'orange', 20], ['Eau minérale', 10]],
        ];

        // $ordre : position de la catégorie (0 = Entrées en premier).
        $ordre = 0;
        foreach ($menu as $nomCategorie => $articles) {
            $categorie = Categorie::updateOrCreate(
                ['nom' => $nomCategorie],
                ['ordre' => $ordre++]
            );

            foreach ($articles as [$nomArticle, $prix]) {
                Article::updateOrCreate(
                    ['nom' => $nomArticle],
                    ['categorie_id' => $categorie->id, 'prix' => $prix, 'est_disponible' => true]
                );
            }
        }

        // ------------------------------------------------------------------
        // 3) 8 tables : numéros 1 à 8, alternance 2 et 4 places, la 8 pour 6.
        // ------------------------------------------------------------------
        foreach (range(1, 8) as $numero) {
            TableRestaurant::updateOrCreate(
                ['numero' => $numero],
                ['nb_places' => $numero === 8 ? 6 : ($numero % 2 === 0 ? 4 : 2), 'statut' => 'libre']
            );
        }
    }
}