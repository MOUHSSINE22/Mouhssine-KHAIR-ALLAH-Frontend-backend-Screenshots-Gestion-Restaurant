<?php

namespace App\Http\Middleware;

// Closure : la "suite" de la requête (le middleware suivant ou le contrôleur).
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/*
 * VerifierRole : laisse passer la requête seulement si le rôle de
 * l'utilisateur connecté fait partie des rôles autorisés.
 *
 * Utilisation dans routes/api.php :
 *   ->middleware('role:admin')            seul l'admin
 *   ->middleware('role:admin,caissier')   l'admin OU le caissier
 * Ce qui suit "role:" est découpé par les virgules et arrive dans $roles.
 *
 * Toujours placer ce middleware APRÈS auth:api : il a besoin de savoir qui
 * est connecté.
 */
class VerifierRole
{
    /**
     * handle() : appelée automatiquement par Laravel pour chaque requête
     * qui passe par ce middleware.
     *
     * @param  string  ...$roles  Les rôles autorisés, ex. ['admin', 'caissier'].
     *                           Les "..." récupèrent tous les paramètres dans un tableau.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        // L'utilisateur reconnu par auth:api grâce au token.
        $utilisateur = auth('api')->user();

        // Compte désactivé PENDANT qu'il était connecté : son token est encore
        // valide jusqu'à expiration, donc on le bloque ici à chaque requête.
        if (! $utilisateur || ! $utilisateur->est_actif) {
            return response()->json([
                'message' => 'Compte désactivé ou non connecté.',
            ], 403);
        }

        // in_array(..., true) : comparaison stricte, "Admin" ne passe pas pour "admin".
        if (! in_array($utilisateur->role, $roles, true)) {
            // 403 = connecté, mais pas le droit. React peut afficher sa page 403.
            return response()->json([
                'message' => 'Accès refusé : rôle non autorisé pour cette action.',
            ], 403);
        }

        // Tout est bon : on passe la requête au contrôleur.
        return $next($request);
    }
}