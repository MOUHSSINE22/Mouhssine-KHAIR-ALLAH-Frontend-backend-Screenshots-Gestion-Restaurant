<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

/*
 * bootstrap/app.php : le point de départ de l'application Laravel.
 * Depuis Laravel 11, c'est ici qu'on déclare les fichiers de routes,
 * les middlewares et la façon de gérer les erreurs.
 */
return Application::configure(basePath: dirname(__DIR__))

    // Fichiers de routes chargés par Laravel.
    // api: ajouté par "php artisan install:api" ; toutes ses routes
    // commencent automatiquement par /api.
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )

    ->withMiddleware(function (Middleware $middleware): void {
        // Quand un visiteur non connecté appelle une route protégée :
        // - route /api/... : null = pas de redirection, Laravel renverra une 401 JSON.
        // - autre route    : redirection classique vers la page login.
        $middleware->redirectGuestsTo(
            fn (Request $request) => $request->is('api/*') ? null : route('login')
        );

                // alias() : donne un nom court au middleware, pour écrire 'role:admin'
        // dans les routes au lieu du nom complet de la classe.
        $middleware->alias([
            'role' => \App\Http\Middleware\VerifierRole::class,
        ]);
    })

    ->withExceptions(function (Exceptions $exceptions): void {
        // Toute erreur sur une route /api/... est renvoyée en JSON
        // (validation 422, non connecté 401, introuvable 404, erreur 500...).
        // Sans ça, Laravel renverrait une page HTML que React ne sait pas lire.
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request, Throwable $e) => $request->is('api/*')
        );
    })

    ->create();