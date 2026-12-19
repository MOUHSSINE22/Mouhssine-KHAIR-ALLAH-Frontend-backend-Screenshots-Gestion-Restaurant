<?php

namespace App\Http\Controllers;

// JsonResponse : type de retour des méthodes, une réponse HTTP au format JSON.
use Illuminate\Http\JsonResponse;
// Request : contient tout ce que React a envoyé (corps, en-têtes, fichiers).
use Illuminate\Http\Request;

/*
 * AuthControleur : connexion, utilisateur connecté, rafraîchissement du token
 * et déconnexion.
 *
 * auth('api') : on demande à Laravel le guard "api" déclaré dans
 * config/auth.php (driver jwt). C'est lui qui fabrique et lit les tokens.
 */
class AuthControleur extends Controller
{
    /**
     * POST /api/connexion
     * Reçoit : { "email": "...", "mot_de_passe": "..." }
     * Renvoie : le token, sa durée et l'utilisateur.
     */
    public function connexion(Request $request): JsonResponse
    {
        // validate() : vérifie les données AVANT de toucher à la base.
        // Si une règle échoue, Laravel arrête tout et renvoie une erreur 422
        // avec le message de chaque champ : React peut l'afficher sous le champ.
        // - required : obligatoire.
        // - email    : doit avoir la forme d'un email.
        // - string   : doit être du texte.
        $donnees = $request->validate([
            'email' => ['required', 'email'],
            'mot_de_passe' => ['required', 'string'],
        ]);

        // attempt() : cherche l'utilisateur par email, compare le mot de passe
        // avec le hash en base, et s'ils correspondent, fabrique un token.
        // La clé doit s'appeler "password" : c'est le nom de la colonne dans users.
        // Renvoie le token (chaîne) ou false si email/mot de passe faux.
        $token = auth('api')->attempt([
            'email' => $donnees['email'],
            'password' => $donnees['mot_de_passe'],
        ]);

        // 401 = non autorisé. On ne dit pas SI c'est l'email ou le mot de passe
        // qui est faux : sinon un pirate saurait quels emails existent.
        if (! $token) {
            return response()->json([
                'message' => 'Email ou mot de passe incorrect.',
            ], 401);
        }

        // user() : l'utilisateur qu'attempt() vient de reconnaître.
        $utilisateur = auth('api')->user();

        // Compte désactivé par l'admin : on annule le token qu'on vient de créer
        // et on refuse l'accès. 403 = connu mais interdit.
        if (! $utilisateur->est_actif) {
            auth('api')->logout();

            return response()->json([
                'message' => 'Ce compte est désactivé. Contactez l\'administrateur.',
            ], 403);
        }

        return $this->reponseAvecToken($token);
    }

    /**
     * GET /api/moi
     * Renvoie l'utilisateur du token envoyé (protégée par auth:api).
     * React l'appelle au rechargement de la page pour savoir qui est connecté
     * et afficher le bon menu selon le rôle.
     */
    public function moi(): JsonResponse
    {
        // Le mot de passe n'est pas renvoyé : il est dans $hidden du modèle User.
        return response()->json(auth('api')->user());
    }

    /**
     * POST /api/rafraichir
     * Remplace le token actuel par un nouveau, valable 60 minutes de plus.
     * L'ancien token passe en liste noire : il ne peut plus servir.
     */
    public function rafraichir(): JsonResponse
    {
        return $this->reponseAvecToken(auth('api')->refresh());
    }

    /**
     * POST /api/deconnexion
     * Met le token en liste noire. React doit aussi le supprimer de son côté.
     */
    public function deconnexion(): JsonResponse
    {
        auth('api')->logout();

        return response()->json(['message' => 'Déconnexion réussie.']);
    }

    /**
     * reponseAvecToken() : méthode PRIVÉE (pas de route) qui construit la
     * réponse commune à connexion() et rafraichir(), pour ne pas répéter le code.
     */
    private function reponseAvecToken(string $token): JsonResponse
    {
        return response()->json([
            // Le token à mettre dans "Authorization: Bearer ...".
            'token' => $token,
            // Type du token : React écrira "Bearer " devant.
            'type' => 'bearer',
            // Durée en secondes. getTTL() renvoie des minutes (JWT_TTL),
            // on multiplie par 60. React s'en sert pour rafraîchir à temps.
            'expire_dans' => auth('api')->factory()->getTTL() * 60,
            // L'utilisateur, pour que React connaisse tout de suite son rôle.
            'utilisateur' => auth('api')->user(),
        ]);
    }
}