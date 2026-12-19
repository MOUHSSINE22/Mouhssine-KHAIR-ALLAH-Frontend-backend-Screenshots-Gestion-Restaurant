import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api, { enregistrerToken, lireToken, supprimerToken } from '../api/api';

// Le contexte lui-même. null tant qu'aucun fournisseur ne l'entoure.
const ContexteAuth = createContext(null);

/*
 * Page d'accueil de chaque rôle, utilisée après la connexion et sur "/".
 * Les pages serveur, cuisine et caisse seront faites plus tard.
 */
export const PAGE_ACCUEIL = {
  admin: '/admin',
  serveur: '/serveur',
  cuisinier: '/cuisine',
  caissier: '/caisse',
};

/*
 * secondesRestantes() : combien de secondes avant l'expiration du token.
 * Un JWT a 3 parties séparées par des points : en-tête.contenu.signature.
 * Le contenu (2e partie) est du JSON encodé en base64url ; il contient "exp",
 * la date d'expiration en secondes. On le décode sans bibliothèque :
 * - base64url utilise - et _ à la place de + et / : on les remplace ;
 * - atob() décode le base64, JSON.parse lit l'objet.
 * Si le token est illisible, on renvoie 0 (considéré comme expiré).
 */
function secondesRestantes(token) {
  try {
    const contenu = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(contenu));
    return exp - Math.floor(Date.now() / 1000);
  } catch {
    return 0;
  }
}

/*
 * FournisseurAuth : entoure toute l'application (voir index.js) et fournit
 * l'utilisateur et les fonctions à toutes les pages.
 */
export function FournisseurAuth({ children }) {
  // utilisateur : null si personne n'est connecté, sinon { id, name, role... }.
  const [utilisateur, setUtilisateur] = useState(null);
  // chargement : true pendant qu'on vérifie le token au démarrage. Les routes
  // protégées attendent la fin, sinon elles renverraient vers /connexion
  // pendant une fraction de seconde à chaque rechargement.
  const [chargement, setChargement] = useState(true);
  // useRef : garde l'identifiant du minuteur entre deux affichages sans
  // provoquer de nouvel affichage (contrairement à useState).
  const minuteur = useRef(null);

  /*
   * planifierRafraichissement() : programme l'appel à /rafraichir 60 secondes
   * AVANT l'expiration du token, pour que l'utilisateur ne soit jamais
   * déconnecté en pleine prise de commande.
   * useCallback : la fonction garde la même identité d'un affichage à l'autre,
   * ce qui permet de la mettre sans risque dans les dépendances de useEffect.
   */
  const planifierRafraichissement = useCallback((secondes) => {
    clearTimeout(minuteur.current);
    // Au moins 10 secondes, pour ne pas boucler si le token expire très vite.
    const delai = Math.max((secondes - 60) * 1000, 10000);
    minuteur.current = setTimeout(async () => {
      try {
        const { data } = await api.post('/rafraichir');
        enregistrerToken(data.token);
        // Le nouveau token a sa propre durée : on reprogramme.
        planifierRafraichissement(data.expire_dans);
      } catch {
        // Un 401 est déjà géré par l'intercepteur (retour à /connexion).
      }
    }, delai);
  }, []);

  /*
   * Au démarrage (ou F5) : si un token est gardé et encore valide, on demande
   * à l'API qui est l'utilisateur (/moi). Le tableau [planifierRafraichissement]
   * fait que cet effet ne s'exécute qu'une fois.
   */
  useEffect(() => {
    const token = lireToken();
    const restant = token ? secondesRestantes(token) : 0;

    if (restant <= 0) {
      // Pas de token, ou déjà expiré : personne n'est connecté.
      supprimerToken();
      setChargement(false);
      return undefined;
    }

    api
      .get('/moi')
      .then(({ data }) => {
        setUtilisateur(data);
        planifierRafraichissement(restant);
      })
      .catch(() => supprimerToken())
      .finally(() => setChargement(false));

    // Nettoyage : si le composant disparaît, on arrête le minuteur.
    return () => clearTimeout(minuteur.current);
  }, [planifierRafraichissement]);

  /*
   * connexion() : appelée par la page de connexion.
   * Envoie email et mot de passe, garde le token, renvoie l'utilisateur
   * pour que la page sache où rediriger. Une erreur (401, 403, 422) remonte
   * jusqu'à la page, qui l'affiche.
   */
  const connexion = async (email, motDePasse) => {
    const { data } = await api.post('/connexion', { email, mot_de_passe: motDePasse });
    enregistrerToken(data.token);
    setUtilisateur(data.utilisateur);
    planifierRafraichissement(data.expire_dans);
    return data.utilisateur;
  };

  /*
   * deconnexion() : met le token en liste noire côté Laravel, puis l'efface
   * côté navigateur. Si l'appel échoue (serveur arrêté), on déconnecte quand
   * même localement : l'utilisateur a cliqué « Déconnexion », il doit sortir.
   */
  const deconnexion = async () => {
    try {
      await api.post('/deconnexion');
    } catch {
      // on continue
    }
    clearTimeout(minuteur.current);
    supprimerToken();
    setUtilisateur(null);
  };

  // value : ce que les pages reçoivent avec useAuth().
  return (
    <ContexteAuth.Provider value={{ utilisateur, chargement, connexion, deconnexion }}>
      {children}
    </ContexteAuth.Provider>
  );
}

/*
 * useAuth() : raccourci pour lire le contexte dans une page.
 * Exemple : const { utilisateur, deconnexion } = useAuth();
 */
export function useAuth() {
  return useContext(ContexteAuth);
}