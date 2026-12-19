<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Table "articles" : chaque plat ou boisson vendu par le restaurant.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('articles', function (Blueprint $table) {
            $table->id();

            // categorie_id : la catégorie de l'article (clé étrangère).
            // - foreignId : crée une colonne BIGINT UNSIGNED, du même type que id.
            // - constrained('categories') : ajoute la contrainte FOREIGN KEY vers
            //   categories.id ; MySQL refuse un categorie_id qui n'existe pas.
            //   On précise 'categories' car Laravel devinerait "categories" ici,
            //   mais on l'écrit pour que ce soit clair.
            // - restrictOnDelete() : interdit de supprimer une catégorie qui contient
            //   encore des articles. Sans ça, on pourrait effacer "Plats" et laisser
            //   des articles orphelins.
            $table->foreignId('categorie_id')
                  ->constrained('categories')
                  ->restrictOnDelete();

            // nom : nom de l'article affiché sur le menu et la facture.
            $table->string('nom', 150);

            // description : texte libre ("Tajine de poulet aux olives").
            // text : jusqu'à 65 535 caractères. nullable : facultatif.
            $table->text('description')->nullable();

            // prix : prix de vente en dirhams.
            // decimal(8, 2) : 8 chiffres au total dont 2 après la virgule
            // (max 999 999,99). On n'utilise JAMAIS float pour l'argent :
            // float arrondit (0.1 + 0.2 = 0.30000000000000004), decimal est exact.
            $table->decimal('prix', 8, 2);

            // image : chemin de la photo dans storage ("articles/tajine.jpg").
            // On stocke le chemin, pas le fichier lui-même : le fichier reste
            // sur le disque, la base reste légère. nullable : photo facultative.
            $table->string('image')->nullable();

            // est_disponible : false quand le plat est épuisé aujourd'hui.
            // Le serveur ne peut plus le commander, mais l'article reste dans le
            // menu et dans les anciennes commandes (pas besoin de le supprimer).
            $table->boolean('est_disponible')->default(true);

            $table->timestamp('date_creation')->nullable();
            $table->timestamp('date_modification')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('articles');
    }
};