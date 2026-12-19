<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Table "tables_restaurant" : les tables physiques de la salle.
 * Le serveur voit un plan de salle coloré selon le statut de chaque table.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tables_restaurant', function (Blueprint $table) {
            $table->id();

            // numero : le numéro affiché sur la table (Table 1, Table 2...).
            // On ne réutilise pas id comme numéro : si l'admin supprime la table 3
            // et en recrée une, l'id deviendrait 9 alors que le numéro reste 3.
            // unique() : deux tables ne peuvent pas porter le même numéro.
            $table->unsignedInteger('numero')->unique();

            // nb_places : nombre de couverts (2, 4, 6...).
            // unsignedTinyInteger : entier de 0 à 255, largement suffisant
            // et plus léger qu'un INT.
            // Utile pour placer un groupe de 6 personnes sur la bonne table.
            $table->unsignedTinyInteger('nb_places');

            // statut : état actuel de la table, affiché en couleur sur le plan.
            // - libre    : personne, le serveur peut installer des clients.
            // - occupee  : une commande est en cours.
            // - addition : les clients ont demandé l'addition, le caissier doit passer.
            // default('libre') : une table qu'on vient de créer est vide.
            $table->enum('statut', ['libre', 'occupee', 'addition'])
                  ->default('libre');

            $table->timestamp('date_creation')->nullable();
            $table->timestamp('date_modification')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tables_restaurant');
    }
};