import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { MDBBtn, MDBContainer, MDBIcon, MDBNavbar } from 'mdb-react-ui-kit';
import { useAuth } from '../context/ContexteAuth';

/*
 * Liens du menu POUR CHAQUE RÔLE. La barre latérale affiche ceux du rôle
 * de l'utilisateur connecté.
 * - chemin  : URL de la page (déclarée dans App.js).
 * - libelle : texte affiché dans le menu.
 * - icone   : nom d'icône Font Awesome (sans "fa-").
 * - exact   : true sur la page d'accueil de chaque espace (/admin, /serveur...) :
 *             sinon NavLink la considérerait active sur TOUTES les sous-pages
 *             (ex. /admin resterait surligné sur /admin/articles).
 */
const MENUS = {
  admin: [
    { chemin: '/admin', libelle: 'Tableau de bord', icone: 'chart-line', exact: true },
    { chemin: '/admin/employes', libelle: 'Employés', icone: 'users' },
    { chemin: '/admin/categories', libelle: 'Catégories', icone: 'tags' },
    { chemin: '/admin/articles', libelle: 'Articles', icone: 'hamburger' },
    { chemin: '/admin/tables', libelle: 'Tables', icone: 'chair' },
    { chemin: '/admin/commandes', libelle: 'Commandes', icone: 'receipt' },
  ],
  serveur: [
    { chemin: '/serveur', libelle: 'Plan de salle', icone: 'th-large', exact: true },
    { chemin: '/serveur/commande/nouvelle', libelle: 'Commande à emporter', icone: 'shopping-bag' },
  ],
  cuisinier: [
    { chemin: '/cuisine', libelle: 'Écran cuisine', icone: 'fire', exact: true },
  ],
  caissier: [
    { chemin: '/caisse', libelle: 'À encaisser', icone: 'cash-register', exact: true },
    { chemin: '/caisse/clotures', libelle: 'Clôtures', icone: 'calendar-check' },
  ],
};

/*
 * Titre affiché en haut de la barre latérale selon le rôle, pour que
 * l'utilisateur sache dans quel espace il se trouve.
 */
const TITRES = {
  admin: 'Administration',
  serveur: 'Espace serveur',
  cuisinier: 'Cuisine',
  caissier: 'Caisse',
};

/*
 * MiseEnPage : cadre commun à tous les espaces (admin, serveur, cuisine, caisse).
 * - à gauche : barre latérale avec le menu du rôle connecté ;
 * - en haut  : nom de l'utilisateur et bouton de déconnexion ;
 * - au milieu : <Outlet />, où React Router affiche la page demandée.
 * Sur téléphone, la barre latérale est cachée et s'ouvre avec le bouton ☰.
 */
export default function MiseEnPage() {
  const { utilisateur, deconnexion } = useAuth();
  const navigate = useNavigate();
  // menuOuvert : sur téléphone seulement, barre latérale visible ou non.
  const [menuOuvert, setMenuOuvert] = useState(false);

  // Menu du rôle connecté. || [] : rôle inconnu -> menu vide, pas de plantage.
  const liens = MENUS[utilisateur?.role] || [];

  /*
   * seDeconnecter() : met le token en liste noire (via le contexte), puis
   * renvoie vers la page de connexion. replace : la page quittée ne reste pas
   * dans l'historique, le bouton "Retour" n'y ramène pas.
   */
  const seDeconnecter = async () => {
    await deconnexion();
    navigate('/connexion', { replace: true });
  };

  return (
    // d-lg-flex : sur grand écran, barre latérale et contenu côte à côte.
    <div className="d-lg-flex">
      {/* ---------------- Barre latérale ----------------
          d-none + d-lg-block : cachée sur téléphone, toujours visible sur grand écran.
          Si menuOuvert, on retire d-none : elle s'affiche aussi sur téléphone. */}
      <nav className={`barre-laterale ${menuOuvert ? '' : 'd-none'} d-lg-block`}>
        <div className="p-4 border-bottom">
          <MDBIcon fas icon="utensils" className="text-primary me-2" />
          <span className="fw-bold">Restaurant</span>
          {/* ?. et ?? : si le rôle est inconnu, on n'affiche rien. */}
          <div className="small text-muted mt-1">{TITRES[utilisateur?.role] ?? ''}</div>
        </div>

        <div className="list-group list-group-flush mt-2">
          {liens.map((lien) => (
            /*
             * NavLink : comme Link, mais ajoute automatiquement la classe "active"
             * quand l'URL correspond -> le lien de la page courante est surligné
             * (style dans index.css).
             * end={lien.exact} : correspondance exacte pour les pages d'accueil.
             * onClick : sur téléphone, referme le menu après un choix.
             */
            <NavLink
              key={lien.chemin}
              to={lien.chemin}
              end={lien.exact}
              className="list-group-item list-group-item-action border-0 px-4 py-3"
              onClick={() => setMenuOuvert(false)}
            >
              <MDBIcon fas icon={lien.icone} className="me-3" style={{ width: 18 }} />
              {lien.libelle}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* ---------------- Partie droite ----------------
          flex-grow-1 : prend toute la largeur restante.
          min-width: 0 évite que les grands tableaux débordent de l'écran. */}
      <div className="flex-grow-1" style={{ minWidth: 0 }}>
        <MDBNavbar light bgColor="white" className="shadow-1">
          <MDBContainer fluid>
            {/* Bouton ☰ visible seulement sur téléphone (d-lg-none). */}
            <MDBBtn color="link" className="d-lg-none px-2" onClick={() => setMenuOuvert(!menuOuvert)}>
              <MDBIcon fas icon="bars" size="lg" />
            </MDBBtn>

            {/* ms-auto : pousse ce bloc tout à droite. */}
            <div className="d-flex align-items-center ms-auto">
              <MDBIcon fas icon="user-circle" size="lg" className="me-2 text-muted" />
              <span className="me-3">{utilisateur?.name}</span>
              <MDBBtn color="danger" size="sm" onClick={seDeconnecter}>
                <MDBIcon fas icon="sign-out-alt" className="me-1" /> Déconnexion
              </MDBBtn>
            </div>
          </MDBContainer>
        </MDBNavbar>

        {/* Outlet : ici s'affiche la page demandée (TableauDeBord, PlanSalle, Caisse...). */}
        <main className="p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}