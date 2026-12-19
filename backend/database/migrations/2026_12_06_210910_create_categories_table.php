<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Table "categories" : les rubriques du menu (Entrées, Plats, Desserts, Boissons...).
 * Le serveur voit le menu groupé par catégorie quand il prend une commande.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Schema::create : crée une NOUVELLE table.
        Schema::create('categories', function (Blueprint $table) {

            // id : clé primaire BIGINT auto-incrémentée (1, 2, 3...).
            // C'est elle que les articles utiliseront pour dire à quelle catégorie
            // ils appartiennent.
            $table->id();

            // nom : le nom affiché ("Boissons").
            // - 100 caractères suffisent pour un nom de rubrique.
            // - unique() : deux catégories ne peuvent pas avoir le même nom,
            //   sinon le menu afficherait deux fois "Boissons".
            $table->string('nom', 100)->unique();

            // ordre : position de la catégorie dans le menu (0, 1, 2...).
            // Sans cette colonne, MySQL renverrait les catégories dans un ordre
            // quelconque ; avec elle, l'admin choisit Entrées -> Plats -> Desserts.
            // unsignedInteger : nombre entier positif uniquement.
            $table->unsignedInteger('ordre')->default(0);

            // Dates de création et de dernière modification de la ligne.
            // Laravel les remplit tout seul si le modèle les déclare
            // (voir CREATED_AT et UPDATED_AT dans le modèle Categorie).
            // On ne met pas $table->timestamps() car il créerait created_at et
            // updated_at en anglais.
            // nullable() : la colonne peut être vide (insertion directe en SQL).
            $table->timestamp('date_creation')->nullable();
            $table->timestamp('date_modification')->nullable();
        });
    }

    public function down(): void
    {
        // dropIfExists : supprime la table si elle existe, sans erreur sinon.
        Schema::dropIfExists('categories');
    }
};