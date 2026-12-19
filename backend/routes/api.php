<?php

use App\Http\Controllers\ArticleControleur;
use App\Http\Controllers\AuthControleur;
use App\Http\Controllers\CategorieControleur;
use App\Http\Controllers\ClotureControleur;
use App\Http\Controllers\CommandeControleur;
use App\Http\Controllers\CuisineControleur;
use App\Http\Controllers\FactureControleur;
use App\Http\Controllers\PaiementControleur;
use App\Http\Controllers\StatistiqueControleur;
use App\Http\Controllers\TableControleur;
use App\Http\Controllers\UtilisateurControleur;
use Illuminate\Support\Facades\Route;

/*
 * Toutes les routes commencent par /api (ajouté par Laravel).
 * {utilisateur}, {categorie}, {article}, {table}, {commande} : Laravel charge
 * automatiquement la ligne correspondante (route model binding) et répond 404
 * si l'id n'existe pas.
 */

// ======================================================================
// PUBLIQUE : la seule route sans token.
// ======================================================================
Route::post('/connexion', [AuthControleur::class, 'connexion']);

// ======================================================================
// PROTÉGÉES : token JWT obligatoire (auth:api).
// ======================================================================
Route::middleware('auth:api')->group(function () {

    // ---------------- Authentification : tous les rôles ----------------
    Route::get('/moi', [AuthControleur::class, 'moi']);
    Route::post('/rafraichir', [AuthControleur::class, 'rafraichir']);
    Route::post('/deconnexion', [AuthControleur::class, 'deconnexion']);

    // ---------------- Lecture du menu : tous les rôles ----------------
    // Le serveur prend les commandes, la cuisine et la caisse lisent les noms.
    Route::middleware('role:admin,serveur,cuisinier,caissier')->group(function () {
        Route::get('/categories', [CategorieControleur::class, 'lister']);
        Route::get('/articles', [ArticleControleur::class, 'lister']);
        Route::get('/commandes', [CommandeControleur::class, 'lister']);
        Route::get('/commandes/{commande}', [CommandeControleur::class, 'afficher']);
    });

    // ---------------- Plan de salle ----------------
    Route::get('/tables', [TableControleur::class, 'lister'])
        ->middleware('role:admin,serveur,caissier');

    // ---------------- Espace admin ----------------
    Route::middleware('role:admin')->group(function () {
        // Employés
        Route::get('/utilisateurs', [UtilisateurControleur::class, 'lister']);
        Route::post('/utilisateurs', [UtilisateurControleur::class, 'creer']);
        Route::get('/utilisateurs/{utilisateur}', [UtilisateurControleur::class, 'afficher']);
        Route::put('/utilisateurs/{utilisateur}', [UtilisateurControleur::class, 'modifier']);
        Route::delete('/utilisateurs/{utilisateur}', [UtilisateurControleur::class, 'supprimer']);

        // Catégories (lister est plus haut, ouvert à tous les rôles)
        Route::post('/categories', [CategorieControleur::class, 'creer']);
        Route::get('/categories/{categorie}', [CategorieControleur::class, 'afficher']);
        Route::put('/categories/{categorie}', [CategorieControleur::class, 'modifier']);
        Route::delete('/categories/{categorie}', [CategorieControleur::class, 'supprimer']);

        // Articles. PUT appelé en POST + _method=PUT depuis React (photo en FormData).
        Route::post('/articles', [ArticleControleur::class, 'creer']);
        Route::get('/articles/{article}', [ArticleControleur::class, 'afficher']);
        Route::put('/articles/{article}', [ArticleControleur::class, 'modifier']);
        Route::delete('/articles/{article}', [ArticleControleur::class, 'supprimer']);

        // Tables
        Route::post('/tables', [TableControleur::class, 'creer']);
        Route::get('/tables/{table}', [TableControleur::class, 'afficher']);
        Route::put('/tables/{table}', [TableControleur::class, 'modifier']);
        Route::delete('/tables/{table}', [TableControleur::class, 'supprimer']);

        // Tableau de bord
        Route::get('/statistiques/tableau-de-bord', [StatistiqueControleur::class, 'tableauDeBord']);
    });

    // ---------------- Serveur : prise de commande ----------------
    Route::middleware('role:admin,serveur')->group(function () {
        Route::post('/commandes', [CommandeControleur::class, 'creer']);
        Route::post('/commandes/{commande}/articles', [CommandeControleur::class, 'ajouterArticles']);
        Route::post('/commandes/{commande}/addition', [CommandeControleur::class, 'demanderAddition']);
    });

    // ---------------- Changement de statut : serveur ET cuisinier ----------------
    // Le contrôleur vérifie ensuite QUEL statut chaque rôle peut mettre.
    Route::patch('/commandes/{commande}/statut', [CommandeControleur::class, 'changerStatut'])
        ->middleware('role:admin,serveur,cuisinier');

    // ---------------- Cuisine ----------------
    Route::get('/cuisine/commandes', [CuisineControleur::class, 'commandesAPreparer'])
        ->middleware('role:admin,cuisinier');

    // ---------------- Caisse ----------------
    Route::middleware('role:admin,caissier')->group(function () {
        Route::post('/commandes/{commande}/paiement', [PaiementControleur::class, 'encaisser']);
        Route::get('/commandes/{commande}/facture', [FactureControleur::class, 'telechargerPdf']);
        Route::get('/clotures', [ClotureControleur::class, 'lister']);
        Route::post('/clotures', [ClotureControleur::class, 'cloturerJournee']);
    });
});