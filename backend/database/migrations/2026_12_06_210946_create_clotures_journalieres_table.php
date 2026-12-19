<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Table "clotures_journalieres" : le bilan de la caisse à la fin de chaque journée.
 * Le caissier "clôture" la journée : on fige les totaux, qui ne bougent plus
 * même si un paiement est modifié plus tard.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clotures_journalieres', function (Blueprint $table) {
            $table->id();

            // date : le jour clôturé (2026-12-06), sans l'heure.
            // unique() : on ne clôture qu'une fois par jour.
            $table->date('date')->unique();

            // total_especes / total_carte : sommes encaissées ce jour-là par mode.
            // Séparées pour comparer avec le tiroir-caisse et le terminal carte.
            $table->decimal('total_especes', 10, 2)->default(0);
            $table->decimal('total_carte', 10, 2)->default(0);

            // nb_commandes : nombre de commandes payées ce jour-là.
            // Sert au tableau de bord (activité par jour).
            $table->unsignedInteger('nb_commandes')->default(0);

            // cloture_par : le caissier (ou l'admin) qui a fait la clôture.
            // Le nom ne finit pas par _id, donc constrained('users') est obligatoire.
            $table->foreignId('cloture_par')
                  ->constrained('users')
                  ->restrictOnDelete();

            $table->timestamp('date_creation')->nullable();
            $table->timestamp('date_modification')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clotures_journalieres');
    }
};