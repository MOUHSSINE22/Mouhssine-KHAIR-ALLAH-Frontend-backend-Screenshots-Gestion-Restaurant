<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Table "lignes_commande" : chaque article d'une commande, avec sa quantité.
 * Exemple : commande n°12 = 2 x Tajine + 1 x Thé = deux lignes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lignes_commande', function (Blueprint $table) {
            $table->id();

            // commande_id : la commande à laquelle appartient la ligne.
            // cascadeOnDelete() : si une commande est supprimée, ses lignes le sont
            // aussi. Une ligne n'a aucun sens sans sa commande.
            $table->foreignId('commande_id')
                  ->constrained('commandes')
                  ->cascadeOnDelete();

            // article_id : l'article commandé.
            // restrictOnDelete() : on ne peut pas supprimer un article déjà vendu,
            // sinon les anciennes factures perdraient le nom du plat.
            // Pour retirer un plat du menu, on met est_disponible à false.
            $table->foreignId('article_id')
                  ->constrained('articles')
                  ->restrictOnDelete();

            // quantite : nombre d'exemplaires (2 tajines).
            // unsignedSmallInteger : 0 à 65 535, jamais négatif.
            $table->unsignedSmallInteger('quantite')->default(1);

            // prix_unitaire : prix de l'article AU MOMENT de la commande.
            // Pourquoi ne pas lire articles.prix ? Si l'admin augmente le prix
            // du tajine demain, les factures d'hier doivent garder l'ancien prix.
            // On copie donc le prix dans la ligne quand elle est créée.
            $table->decimal('prix_unitaire', 8, 2);

            // remarque : instruction du client pour la cuisine ("sans oignon").
            $table->string('remarque')->nullable();

            // statut : avancement de CE plat en cuisine.
            // Permet au cuisinier de marquer les plats un par un : l'entrée peut
            // être prête alors que le plat principal est encore en préparation.
            $table->enum('statut', ['en_attente', 'en_preparation', 'prete'])
                  ->default('en_attente');

            $table->timestamp('date_creation')->nullable();
            $table->timestamp('date_modification')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lignes_commande');
    }
};