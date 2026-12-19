<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
// Authenticatable : donne au modèle tout ce qu'il faut pour se connecter
// (vérification du mot de passe, identifiant...). C'est pour ça que User
// n'hérite pas de Model directement.
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
// JWTSubject : interface du package jwt-auth. Un modèle qui l'implémente
// peut recevoir un token JWT.
use PHPOpenSourceSaver\JWTAuth\Contracts\JWTSubject;

/*
 * Modèle User : un employé du restaurant (admin, serveur, cuisinier, caissier).
 * Table : users (table par défaut de Laravel, on garde son nom anglais).
 */
class User extends Authenticatable implements JWTSubject
{
    // HasFactory : permet de créer de faux utilisateurs pour les tests (seeders).
    // Notifiable : permet d'envoyer des notifications (inutilisé pour l'instant,
    // on le garde car Laravel le met par défaut).
    use HasFactory, Notifiable;

    /**
     * $fillable : liste des colonnes qu'on a le droit de remplir "en masse"
     * avec User::create($request->all()) ou $user->update([...]).
     * Protection : si un pirate ajoute "id" ou "remember_token" dans la requête,
     * ces champs sont ignorés car ils ne sont pas dans la liste.
     * On ajoute role et est_actif car l'admin les remplit dans son formulaire.
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'est_actif',
    ];

    /**
     * $hidden : colonnes JAMAIS renvoyées dans le JSON de l'API.
     * Même haché, le mot de passe ne doit pas sortir du serveur.
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * casts() : convertit automatiquement les valeurs lues dans MySQL.
     * - email_verified_at -> objet date Carbon.
     * - password => 'hashed' : quand on écrit $user->password = '1234', Laravel
     *   le hache tout seul avec bcrypt. On n'a jamais de mot de passe en clair en base.
     * - est_actif -> vrai booléen true/false (MySQL stocke 1/0).
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'est_actif' => 'boolean',
        ];
    }

    // ===================== Méthodes imposées par JWTSubject =====================

    /**
     * getJWTIdentifier() : la valeur qui identifie l'utilisateur dans le token.
     * On renvoie la clé primaire (id). Quand React renvoie le token, jwt-auth
     * lit cet id et retrouve l'utilisateur en base.
     */
    public function getJWTIdentifier()
    {
        return $this->getKey();
    }

    /**
     * getJWTCustomClaims() : données supplémentaires mises DANS le token.
     * On y met le rôle : React peut le lire directement pour rediriger le serveur
     * vers le plan de salle et le cuisinier vers l'écran cuisine, sans appeler l'API.
     * On n'y met rien de secret : un token se décode facilement (il est signé,
     * pas chiffré).
     */
    public function getJWTCustomClaims(): array
    {
        return ['role' => $this->role];
    }

    // ================================ Relations =================================

    /**
     * commandes() : les commandes prises par ce serveur.
     * hasMany = "un utilisateur a plusieurs commandes".
     * 2e paramètre 'utilisateur_id' : nom de la clé étrangère dans commandes.
     * Obligatoire, car Laravel chercherait "user_id" par défaut.
     * Utilisation : $user->commandes
     */
    public function commandes(): HasMany
    {
        return $this->hasMany(Commande::class, 'utilisateur_id');
    }

    /**
     * paiements() : les paiements encaissés par ce caissier (colonne caissier_id).
     */
    public function paiements(): HasMany
    {
        return $this->hasMany(Paiement::class, 'caissier_id');
    }

    /**
     * clotures() : les clôtures de journée faites par cet employé (colonne cloture_par).
     */
    public function clotures(): HasMany
    {
        return $this->hasMany(ClotureJournaliere::class, 'cloture_par');
    }
}