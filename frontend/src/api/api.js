import axios from 'axios';
import toast from 'react-hot-toast';

// Nom de la clé sous laquelle le token est rangé dans le navigateur.
const CLE_TOKEN = 'token';

/*
 * localStorage : petite mémoire du navigateur qui survit au rechargement de
 * la page. On y garde le token pour ne pas redemander le mot de passe à chaque F5.
 * try/catch : certains navigateurs (navigation privée) refusent localStorage ;
 * on évite alors que toute l'application plante.
 */
export function lireToken() {
  try {
    return localStorage.getItem(CLE_TOKEN);
  } catch {
    return null;
  }
}

export function enregistrerToken(token) {
  // Nouvel utilisateur connecté : on oublie les données de l'utilisateur précédent.
  viderCache();
  try {
    localStorage.setItem(CLE_TOKEN, token);
  } catch {
    // rien : l'utilisateur devra se reconnecter après un rechargement
  }
}

export function supprimerToken() {
  // Déconnexion : on oublie aussi les listes gardées en mémoire.
  viderCache();
  try {
    localStorage.removeItem(CLE_TOKEN);
  } catch {
    // rien
  }
}

/*
 * axios.create : une instance d'Axios avec des réglages communs.
 * - baseURL : on écrira api.get('/articles') au lieu de l'adresse complète.
 * - Accept: application/json : dit à Laravel de répondre en JSON, même en
 *   cas d'erreur (sinon il pourrait renvoyer une page HTML).
 */
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL,
  headers: { Accept: 'application/json' },
});

/* =====================================================================
 * CACHE DES LISTES
 *
 * Problème : chaque ouverture de page redemande toute la liste à Laravel,
 * et "php artisan serve" traite une seule requête à la fois sous Windows.
 *
 * Solution : on garde en mémoire (dans l'onglet du navigateur) la réponse
 * des listes qui changent rarement, pendant DUREE_CACHE millisecondes.
 * La mémoire est vidée à chaque rechargement de la page (F5).
 * ===================================================================== */

// Durée de vie d'une réponse en cache : 60 secondes.
const DUREE_CACHE = 60 * 1000;

/*
 * Seules ces adresses sont mises en cache. On n'y met PAS :
 * - /commandes, /cuisine/commandes, /tables : l'état change toutes les minutes
 *   et les écrans serveur/cuisine/caisse doivent voir la réalité (polling) ;
 * - /statistiques, /clotures : chiffres à jour attendus.
 */
const URLS_EN_CACHE = ['/articles', '/categories', '/utilisateurs'];

// cache   : clé -> { expire: date limite en ms, reponse: réponse Axios }
const cache = new Map();
// enCours : clé -> promesse d'une requête déjà partie et pas encore revenue.
const enCours = new Map();

/*
 * cleCache() : identifie une requête par son adresse ET ses paramètres.
 * /articles et /articles?disponibles=1 sont deux entrées différentes.
 */
function cleCache(url, config) {
  return `${url}?${JSON.stringify(config?.params ?? {})}`;
}

// viderCache() : oublie tout (après une modification, une connexion, une déconnexion).
// "function" (et non const) : utilisable plus haut dans le fichier (enregistrerToken).
export function viderCache() {
  cache.clear();
  enCours.clear();
}

/*
 * On remplace api.get par une version avec cache.
 * getSansCache : la vraie méthode get d'Axios, gardée pour faire les appels réseau.
 * bind(api) : garde "this" = api à l'intérieur de la méthode d'origine.
 */
const getSansCache = api.get.bind(api);

api.get = (url, config = {}) => {
  // Adresse non concernée, ou appel explicite { sansCache: true } : appel normal.
  if (!URLS_EN_CACHE.includes(url) || config.sansCache) {
    return getSansCache(url, config);
  }

  const cle = cleCache(url, config);

  // 1) Réponse encore fraîche en mémoire : renvoyée tout de suite, sans réseau.
  const entree = cache.get(cle);
  if (entree && entree.expire > Date.now()) {
    return Promise.resolve(entree.reponse);
  }

  // 2) La même requête est déjà partie (ex. StrictMode qui lance l'effet 2 fois,
  //    ou deux composants qui demandent les catégories) : on partage sa promesse.
  if (enCours.has(cle)) {
    return enCours.get(cle);
  }

  // 3) Sinon : vrai appel à Laravel, puis mise en cache de la réponse.
  const promesse = getSansCache(url, config)
    .then((reponse) => {
      cache.set(cle, { expire: Date.now() + DUREE_CACHE, reponse });
      return reponse;
    })
    .finally(() => {
      // Succès ou erreur : la requête n'est plus "en cours".
      enCours.delete(cle);
    });

  enCours.set(cle, promesse);
  return promesse;
};

/*
 * Intercepteur de REQUÊTE : s'exécute avant chaque envoi.
 * Il ajoute le token dans l'en-tête Authorization si on en a un.
 */
api.interceptors.request.use((config) => {
  const token = lireToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/*
 * Intercepteur de RÉPONSE : s'exécute après chaque réponse.
 * - Succès d'une écriture (POST, PUT, PATCH, DELETE) : les données ont changé
 *   côté Laravel, donc on vide le cache.
 * - 401 (token absent, expiré ou en liste noire) : la session est finie.
 *   On efface le token et on renvoie vers la page de connexion.
 *   Exception : sur /connexion elle-même, un 401 veut dire « mauvais mot de
 *   passe » ; la page de connexion affiche alors son propre message.
 */
api.interceptors.response.use(
  (reponse) => {
    const methode = (reponse.config?.method ?? 'get').toLowerCase();
    if (methode !== 'get') {
      viderCache();
    }
    return reponse;
  },
  (erreur) => {
    const estConnexion = erreur.config?.url?.endsWith('/connexion');
    if (erreur.response?.status === 401 && !estConnexion) {
      supprimerToken();
      // Rechargement complet vers /connexion : remet l'application à zéro.
      window.location.href = '/connexion';
    }
    // On laisse l'erreur continuer vers la page qui a fait l'appel.
    return Promise.reject(erreur);
  }
);

/*
 * messageErreur() : le texte à afficher à l'utilisateur pour une erreur.
 * Laravel met toujours son message dans "message" (ex. 409 « Catégorie non vide »).
 * Sans réponse du tout (serveur arrêté, mauvais port) : message générique.
 */
export function messageErreur(erreur) {
  if (!erreur.response) {
    return 'Impossible de joindre le serveur. Vérifiez que "php artisan serve" tourne.';
  }
  return erreur.response.data?.message || 'Une erreur est survenue.';
}

/*
 * appliquerErreursServeur() : traite une erreur 422 (validation) de Laravel.
 *
 * Laravel renvoie :
 *   { message: "...", errors: { email: ["The email has already been taken."] } }
 *
 * Ce que fait la fonction :
 * 1) TOAST : tous les messages renvoyés par l'API sont affichés dans une seule
 *    notification rouge (une liste s'il y en a plusieurs).
 * 2) CHAMPS : chaque champ concerné est marqué en erreur dans react-hook-form
 *    (bordure rouge, classe is-invalid), SANS texte sous le champ : le message
 *    est déjà dans le toast, et un texte sous le champ chevaucherait le libellé
 *    du champ suivant.
 * 3) FOCUS : le curseur est placé dans le premier champ en erreur.
 *
 * setError vient de react-hook-form.
 * Renvoie true si l'erreur était une 422 traitée ici, false sinon (la page
 * affiche alors messageErreur() elle-même, comme avant).
 */
export function appliquerErreursServeur(erreur, setError) {
  const erreurs = erreur.response?.status === 422 ? erreur.response.data?.errors : null;
  if (!erreurs) {
    return false;
  }

  // Liste à plat de tous les messages : { email: [a, b], prix: [c] } -> [a, b, c].
  const messages = Object.values(erreurs).flat();

  // Marque chaque champ en erreur. message vide = bordure rouge seulement.
  // shouldFocus : place le curseur dans le premier champ en erreur.
  Object.keys(erreurs).forEach((champ, index) => {
    setError(champ, { type: 'serveur', message: '' }, { shouldFocus: index === 0 });
  });

  /*
   * Un seul toast pour toutes les erreurs.
   * id fixe : si l'utilisateur clique plusieurs fois sur "Enregistrer", le toast
   * existant est remplacé au lieu d'en empiler plusieurs.
   * duration 6 s : un peu plus long que d'habitude, le temps de lire la liste.
   */
  toast.error(
    messages.length === 1 ? (
      messages[0]
    ) : (
      <div>
        <strong>Le formulaire contient des erreurs :</strong>
        <ul className="mb-0 mt-1 ps-3">
          {messages.map((m) => <li key={m}>{m}</li>)}
        </ul>
      </div>
    ),
    { id: 'erreurs-validation', duration: 6000 }
  );

  return true;
}

export default api;