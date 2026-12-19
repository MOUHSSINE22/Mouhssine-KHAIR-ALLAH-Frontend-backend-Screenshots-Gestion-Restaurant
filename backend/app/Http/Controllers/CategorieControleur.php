<?php

namespace App\Http\Controllers;

use App\Models\Categorie;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/*
 * CategorieControleur : rubriques du menu.
 * - lister : tous les rôles (le serveur a besoin du menu).
 * - creer, afficher, modifier, supprimer : admin seulement.
 */
class CategorieControleur extends Controller
{
    /**
     * GET /api/categories
     * withCount('articles') : ajoute un champ "articles_count" (nombre
     * d'articles) calculé par MySQL. L'admin voit combien d'articles
     * contient chaque catégorie sans charger tous les articles.
     * orderBy('ordre') : l'ordre choisi par l'admin (Entrées, Plats...).
     */
    public function lister(): JsonResponse
    {
        return response()->json(
            Categorie::withCount('articles')->orderBy('ordre')->orderBy('nom')->get()
        );
    }

    /**
     * POST /api/categories
     * Reçoit : nom, ordre (facultatif)
     */
    public function creer(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            // unique:categories,nom : pas deux fois "Boissons".
            'nom' => ['required', 'string', 'max:100', 'unique:categories,nom'],
            // integer + min:0 : position positive (0, 1, 2...).
            'ordre' => ['nullable', 'integer', 'min:0'],
        ]);

        $categorie = Categorie::create($donnees);

        return response()->json($categorie, 201);
    }

    /**
     * GET /api/categories/{categorie}
     * load('articles') : charge aussi les articles de la catégorie,
     * pour la page de détail.
     */
    public function afficher(Categorie $categorie): JsonResponse
    {
        return response()->json($categorie->load('articles'));
    }

    /**
     * PUT /api/categories/{categorie}
     */
    public function modifier(Request $request, Categorie $categorie): JsonResponse
    {
        $donnees = $request->validate([
            // ignore() : la catégorie peut garder son propre nom.
            'nom' => [
                'sometimes', 'required', 'string', 'max:100',
                Rule::unique('categories', 'nom')->ignore($categorie->id),
            ],
            'ordre' => ['sometimes', 'integer', 'min:0'],
        ]);

        $categorie->update($donnees);

        return response()->json($categorie);
    }

    /**
     * DELETE /api/categories/{categorie}
     * Refusé si la catégorie contient encore des articles : la clé étrangère
     * (restrictOnDelete) l'interdirait de toute façon, mais MySQL renverrait
     * une erreur 500 illisible. On vérifie avant pour renvoyer un message clair.
     * 409 = conflit avec l'état actuel des données.
     */
    public function supprimer(Categorie $categorie): JsonResponse
    {
        if ($categorie->articles()->exists()) {
            return response()->json([
                'message' => 'Impossible : cette catégorie contient des articles. Déplacez-les ou supprimez-les d\'abord.',
            ], 409);
        }

        $categorie->delete();

        return response()->json(['message' => 'Catégorie supprimée.']);
    }
}