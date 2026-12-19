<?php

namespace App\Http\Controllers;

use App\Models\Article;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
// Storage : lire, écrire et supprimer des fichiers sur un "disque" (ici 'public').
use Illuminate\Support\Facades\Storage;

/*
 * ArticleControleur : plats et boissons du menu.
 * - lister : tous les rôles.
 * - creer, afficher, modifier, supprimer : admin seulement.
 *
 * IMPORTANT pour React : une requête qui contient un fichier doit être envoyée
 * en FormData (multipart/form-data), pas en JSON.
 */
class ArticleControleur extends Controller
{
    /**
     * Règles communes à creer() et modifier(), regroupées pour ne pas les écrire
     * deux fois. $creation = true : les champs principaux sont obligatoires.
     */
    private function regles(bool $creation): array
    {
        // À la création : 'required'. À la modification : 'sometimes'
        // (on ne valide que ce qui est envoyé).
        $obligatoire = $creation ? 'required' : 'sometimes';

        return [
            // exists:categories,id : la catégorie doit exister en base.
            'categorie_id' => [$obligatoire, 'integer', 'exists:categories,id'],
            'nom' => [$obligatoire, 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            // numeric : nombre (45 ou 45.50). min:0 : pas de prix négatif.
            // max: limite de decimal(8,2).
            'prix' => [$obligatoire, 'numeric', 'min:0', 'max:999999.99'],
            // image : doit être une vraie image (Laravel vérifie le contenu,
            // pas seulement l'extension).
            // mimes : formats acceptés.
            // max:10240 : 10 240 Ko = 10 Mo, comme upload_max_filesize dans php.ini.
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            // boolean : avec FormData, React doit envoyer 1 ou 0 (pas "true").
            'est_disponible' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * GET /api/articles
     * Filtres facultatifs dans l'URL :
     *   ?categorie_id=2    seulement les articles de la catégorie 2
     *   ?disponibles=1     seulement les articles disponibles (écran serveur)
     * when(condition, fonction) : ajoute le filtre SEULEMENT si la condition
     * est vraie, sans écrire de if.
     */
    public function lister(Request $request): JsonResponse
    {
        $articles = Article::with('categorie:id,nom')
            ->when($request->filled('categorie_id'), fn ($q) => $q->where('categorie_id', $request->integer('categorie_id')))
            ->when($request->boolean('disponibles'), fn ($q) => $q->where('est_disponible', true))
            ->orderBy('nom')
            ->get();

        return response()->json($articles);
    }

    /**
     * POST /api/articles   (FormData)
     */
    public function creer(Request $request): JsonResponse
    {
        $donnees = $request->validate($this->regles(true));

        // hasFile : une photo a-t-elle été envoyée ?
        // store('articles', 'public') : enregistre le fichier dans
        // storage/app/public/articles avec un nom unique aléatoire (pour ne jamais
        // écraser une autre photo) et renvoie le chemin "articles/AbC123.jpg".
        if ($request->hasFile('image')) {
            $donnees['image'] = $request->file('image')->store('articles', 'public');
        }

        $article = Article::create($donnees);

        return response()->json($article->load('categorie:id,nom'), 201);
    }

    /**
     * GET /api/articles/{article}
     */
    public function afficher(Article $article): JsonResponse
    {
        return response()->json($article->load('categorie:id,nom'));
    }

    /**
     * PUT /api/articles/{article}
     *
     * PHP ne lit pas les fichiers envoyés avec PUT. React envoie donc un POST
     * avec le champ _method=PUT dans le FormData : Laravel le traite comme un PUT
     * ("method spoofing"). C'est pour ça que la route est déclarée en PUT
     * mais appelée en POST.
     */
    public function modifier(Request $request, Article $article): JsonResponse
    {
        $donnees = $request->validate($this->regles(false));

        if ($request->hasFile('image')) {
            // On supprime l'ancienne photo du disque, sinon les fichiers
            // inutilisés s'accumulent dans storage.
            if ($article->image) {
                Storage::disk('public')->delete($article->image);
            }
            $donnees['image'] = $request->file('image')->store('articles', 'public');
        }

        $article->update($donnees);

        return response()->json($article->load('categorie:id,nom'));
    }

    /**
     * DELETE /api/articles/{article}
     * Un article déjà commandé ne peut pas être supprimé : les anciennes
     * factures perdraient le nom du plat. On propose de le rendre indisponible.
     */
    public function supprimer(Article $article): JsonResponse
    {
        if ($article->lignesCommande()->exists()) {
            return response()->json([
                'message' => 'Cet article a déjà été commandé : rendez-le indisponible au lieu de le supprimer.',
            ], 409);
        }

        if ($article->image) {
            Storage::disk('public')->delete($article->image);
        }
        $article->delete();

        return response()->json(['message' => 'Article supprimé.']);
    }
}