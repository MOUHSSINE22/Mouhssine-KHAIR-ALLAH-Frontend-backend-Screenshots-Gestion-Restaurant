<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Table "commandes" : une commande prise par un serveur, sur place ou à emporter.
 * Les articles commandés sont dans "lignes_commande".
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('commandes', function (Blueprint $table) {
            $table->id();

            // table_restaurant_id : la table où sont assis les clients.
            // - nullable() : une commande à emporter n'a pas de table, donc NULL.
            // - nullOnDelete() : si l'admin supprime une table, les anciennes
            //   commandes restent (pour les statistiques) avec table_restaurant_id = NULL.
            $table->foreignId('table_restaurant_id')
                  ->nullable()
                  ->constrained('tables_restaurant')
                  ->nullOnDelete();

            // utilisateur_id : le serveur qui a pris la commande.
            // On précise constrained('users') car le nom de colonne est en français :
            // Laravel chercherait sinon une table "utilisateurs" qui n'existe pas.
            // restrictOnDelete() : impossible de supprimer un serveur qui a des
            // commandes ; on le désactive avec est_actif à la place.
            $table->foreignId('utilisateur_id')
                  ->constrained('users')
                  ->restrictOnDelete();

            // type : sur place ou à emporter.
            // Sert à savoir si une table doit être libérée à la fin, et à séparer
            // les deux dans les statistiques.
            $table->enum('type', ['sur_place', 'a_emporter'])
                  ->default('sur_place');

            // statut : où en est la commande. Elle avance toujours dans cet ordre :
            // en_attente -> en_preparation -> prete -> servie -> payee
            // - en_attente     : le serveur vient de l'envoyer, la cuisine ne l'a pas commencée.
            // - en_preparation : le cuisinier l'a prise en charge.
            // - prete          : les plats sont prêts, le serveur est prévenu.
            // - servie         : les plats sont sur la table.
            // - payee          : le caissier a encaissé, la commande est terminée.
            // - annulee        : commande annulée (client parti, erreur...).
            $table->enum('statut', [
                'en_attente', 'en_preparation', 'prete', 'servie', 'payee', 'annulee',
            ])->default('en_attente');

            // total : somme (quantite x prix_unitaire) de toutes les lignes.
            // On le stocke au lieu de le recalculer à chaque affichage : la liste
            // des commandes et le tableau de bord sont plus rapides.
            // Il est mis à jour par la méthode recalculerTotal() du modèle Commande.
            // decimal(10, 2) : jusqu'à 99 999 999,99 DH.
            $table->decimal('total', 10, 2)->default(0);

            $table->timestamp('date_creation')->nullable();
            $table->timestamp('date_modification')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commandes');
    }
};