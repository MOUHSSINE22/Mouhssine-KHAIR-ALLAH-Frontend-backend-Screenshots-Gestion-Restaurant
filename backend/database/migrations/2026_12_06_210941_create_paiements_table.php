<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Table "paiements" : l'encaissement d'une commande par le caissier.
 * On sépare le paiement de la commande pour garder qui a encaissé, comment,
 * avec quelle remise et à quelle heure, sans alourdir la table commandes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('paiements', function (Blueprint $table) {
            $table->id();

            // commande_id : la commande payée.
            // unique() : une commande ne peut être payée qu'UNE fois. Si le caissier
            // clique deux fois sur "Encaisser", MySQL refuse le second paiement.
            $table->foreignId('commande_id')
                  ->unique()
                  ->constrained('commandes')
                  ->restrictOnDelete();

            // caissier_id : l'employé qui a encaissé (table users).
            // Utile pour contrôler la caisse en fin de journée.
            $table->foreignId('caissier_id')
                  ->constrained('users')
                  ->restrictOnDelete();

            // montant : somme réellement encaissée, APRÈS la remise.
            // On la stocke car c'est elle qui compte pour la caisse.
            $table->decimal('montant', 10, 2);

            // remise : réduction en pourcentage (10.00 = 10 %).
            // decimal(5, 2) : jusqu'à 999,99 ; la validation limitera à 100.
            // On la garde pour savoir pourquoi montant est inférieur au total.
            $table->decimal('remise', 5, 2)->default(0);

            // mode : espèces ou carte.
            // La clôture de la journée additionne séparément les deux, pour comparer
            // avec l'argent dans le tiroir et le relevé du terminal de paiement.
            $table->enum('mode', ['especes', 'carte']);

            // date_paiement : moment exact de l'encaissement.
            // useCurrent() : MySQL met la date et l'heure actuelles automatiquement.
            // On ne réutilise pas date_creation pour que le sens soit clair dans
            // les requêtes de statistiques.
            $table->timestamp('date_paiement')->useCurrent();

            $table->timestamp('date_creation')->nullable();
            $table->timestamp('date_modification')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('paiements');
    }
};