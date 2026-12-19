<?php


/*Liaison de modèle (route model binding) : dans les routes on écrit {utilisateur}, 
et dans la méthode User $utilisateur. Laravel lit l'id dans l'URL, charge la ligne et la passe à la méthode. 
Si l'id n'existe pas, il répond 404 tout seul. Le nom entre accolades doit être identique au nom de la variable.*/


namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
// Rule : règles de validation avancées (unique en ignorant une ligne, in...).
use Illuminate\Validation\Rule;

/*
 * UtilisateurControleur : l'admin crée et gère les comptes des employés.
 * Toutes ces routes sont protégées par auth:api + role:admin.
 */
class UtilisateurControleur extends Controller
{
    /**
     * Les 4 rôles possibles, en constante pour ne pas les réécrire dans
     * creer() et modifier(). Mêmes valeurs que l'enum de la migration.
     */
    private const ROLES = ['admin', 'serveur', 'cuisinier', 'caissier'];

    /**
     * GET /api/utilisateurs
     * Liste de tous les employés, triée par nom pour l'affichage.
     * Les mots de passe ne sortent pas : ils sont dans $hidden du modèle.
     */
    public function lister(): JsonResponse
    {
        return response()->json(User::orderBy('name')->get());
    }

    /**
     * POST /api/utilisateurs
     * Reçoit : name, email, mot_de_passe, role, est_actif (facultatif)
     */
    public function creer(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            // max:100 : évite un nom de 10 000 caractères qui casserait l'affichage.
            'name' => ['required', 'string', 'max:100'],
            // unique:users,email : refuse un email déjà pris dans la table users,
            // car l'email sert d'identifiant de connexion.
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            // min:6 : mot de passe d'au moins 6 caractères.
            'mot_de_passe' => ['required', 'string', 'min:6'],
            // Rule::in : la valeur doit être exactement l'un des 4 rôles.
            'role' => ['required', Rule::in(self::ROLES)],
            // boolean : accepte true, false, 1, 0, "1", "0".
            'est_actif' => ['sometimes', 'boolean'],
        ]);

        // On construit le tableau à enregistrer. Le champ API s'appelle
        // mot_de_passe (français) mais la colonne s'appelle password :
        // on fait la correspondance ici. Le cast 'hashed' du modèle le hache.
        $utilisateur = User::create([
            'name' => $donnees['name'],
            'email' => $donnees['email'],
            'password' => $donnees['mot_de_passe'],
            'role' => $donnees['role'],
            // ?? true : si est_actif n'est pas envoyé, le compte est actif.
            'est_actif' => $donnees['est_actif'] ?? true,
        ]);

        // 201 = ressource créée (au lieu de 200).
        return response()->json($utilisateur, 201);
    }

    /**
     * GET /api/utilisateurs/{utilisateur}
     * $utilisateur est déjà chargé par Laravel grâce à l'id de l'URL.
     */
    public function afficher(User $utilisateur): JsonResponse
    {
        return response()->json($utilisateur);
    }

    /**
     * PUT /api/utilisateurs/{utilisateur}
     * Tous les champs sont facultatifs : l'admin peut changer seulement le rôle.
     */
    public function modifier(Request $request, User $utilisateur): JsonResponse
    {
        $donnees = $request->validate([
            // sometimes : la règle ne s'applique que si le champ est envoyé.
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            // ignore($utilisateur->id) : l'email doit être unique SAUF pour cet
            // utilisateur lui-même, sinon il ne pourrait pas garder son email.
            'email' => [
                'sometimes', 'required', 'email', 'max:150',
                Rule::unique('users', 'email')->ignore($utilisateur->id),
            ],
            // nullable : champ vide = on ne change pas le mot de passe.
            'mot_de_passe' => ['nullable', 'string', 'min:6'],
            'role' => ['sometimes', 'required', Rule::in(self::ROLES)],
            'est_actif' => ['sometimes', 'boolean'],
        ]);

        // Sécurité : l'admin ne doit pas se retirer ses propres droits ou se
        // désactiver lui-même, sinon plus personne ne peut administrer.
        $estLuiMeme = $utilisateur->id === auth('api')->id();
        $perdRoleAdmin = isset($donnees['role']) && $donnees['role'] !== 'admin';
        $seDesactive = isset($donnees['est_actif']) && ! $donnees['est_actif'];
        if ($estLuiMeme && ($perdRoleAdmin || $seDesactive)) {
            return response()->json([
                'message' => 'Vous ne pouvez pas retirer vos propres droits d\'admin.',
            ], 422);
        }

        // Mot de passe : seulement s'il a été rempli.
        if (! empty($donnees['mot_de_passe'])) {
            $utilisateur->password = $donnees['mot_de_passe'];
        }
        // unset : on retire mot_de_passe du tableau avant fill(), car ce n'est
        // pas une colonne de la table.
        unset($donnees['mot_de_passe']);

        // fill() : copie les champs du tableau dans le modèle (seulement ceux
        // de $fillable), puis save() fait l'UPDATE en base.
        $utilisateur->fill($donnees)->save();

        return response()->json($utilisateur);
    }

    /**
     * DELETE /api/utilisateurs/{utilisateur}
     * Un employé qui a déjà travaillé (commandes, paiements, clôtures) ne peut
     * pas être supprimé : les clés étrangères le bloquent, et on perdrait
     * l'historique. Dans ce cas on le désactive à la place.
     */
    public function supprimer(User $utilisateur): JsonResponse
    {
        if ($utilisateur->id === auth('api')->id()) {
            return response()->json([
                'message' => 'Vous ne pouvez pas supprimer votre propre compte.',
            ], 422);
        }

        // exists() : requête légère "y a-t-il au moins une ligne ?" sans tout charger.
        $aUnHistorique = $utilisateur->commandes()->exists()
            || $utilisateur->paiements()->exists()
            || $utilisateur->clotures()->exists();

        if ($aUnHistorique) {
            $utilisateur->update(['est_actif' => false]);

            return response()->json([
                'message' => 'Cet employé a un historique : compte désactivé au lieu d\'être supprimé.',
            ]);
        }

        $utilisateur->delete();

        return response()->json(['message' => 'Employé supprimé.']);
    }
}