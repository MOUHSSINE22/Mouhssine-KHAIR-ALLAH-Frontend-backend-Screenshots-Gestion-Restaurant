<?php

// Migration : classe de base de toutes les migrations Laravel.
use Illuminate\Database\Migrations\Migration;
// Blueprint : objet qui décrit les colonnes d'une table ($table->string(...), etc.).
use Illuminate\Database\Schema\Blueprint;
// Schema : façade qui crée, modifie ou supprime les tables dans MySQL.
use Illuminate\Support\Facades\Schema;

/*
 * But de cette migration :
 * La table "users" créée par Laravel contient seulement name, email et password.
 * Notre application a besoin de savoir QUI fait QUOI (admin, serveur, cuisinier,
 * caissier) et de pouvoir désactiver un employé qui quitte le restaurant.
 * On ajoute donc deux colonnes sans toucher à la migration d'origine de Laravel.
 */
return new class extends Migration
{
    /**
     * up() : exécutée par "php artisan migrate".
     * Elle applique la modification sur la base.
     */
    public function up(): void
    {
        // Schema::table (et non Schema::create) : on MODIFIE une table qui existe déjà.
        Schema::table('users', function (Blueprint $table) {

            // role : le rôle de l'employé.
            // - enum : MySQL n'accepte QUE ces 4 valeurs, une faute de frappe est refusée.
            // - default('serveur') : un compte créé sans rôle devient serveur,
            //   le rôle qui a le moins de droits après le cuisinier ; on évite ainsi
            //   de donner par erreur les droits admin.
            // - after('password') : place la colonne juste après password dans
            //   phpMyAdmin (purement visuel, pour la lisibilité).
            $table->enum('role', ['admin', 'serveur', 'cuisinier', 'caissier'])
                  ->default('serveur')
                  ->after('password');

            // est_actif : true = l'employé peut se connecter, false = compte bloqué.
            // Pourquoi ne pas supprimer l'employé ? Parce que ses commandes et ses
            // paiements passés pointent vers lui (clés étrangères) : le supprimer
            // casserait l'historique. On le désactive simplement.
            $table->boolean('est_actif')
                  ->default(true)
                  ->after('role');
        });
    }

    /**
     * down() : exécutée par "php artisan migrate:rollback".
     * Elle annule exactement ce que up() a fait, pour revenir en arrière.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Supprime les deux colonnes ajoutées.
            $table->dropColumn(['role', 'est_actif']);
        });
    }
};