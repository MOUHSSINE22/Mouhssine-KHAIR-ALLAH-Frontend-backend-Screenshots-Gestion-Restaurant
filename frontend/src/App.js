import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { MDBSpinner } from 'mdb-react-ui-kit';

import { PAGE_ACCUEIL, useAuth } from './context/ContexteAuth';
import RouteProtegee from './composants/RouteProtegee';
import MiseEnPage from './composants/MiseEnPage';
import Connexion from './pages/Connexion';
import Page403 from './pages/Page403';
// Admin
import TableauDeBord from './pages/admin/TableauDeBord';
import Employes from './pages/admin/Employes';
import Categories from './pages/admin/Categories';
import Articles from './pages/admin/Articles';
import Tables from './pages/admin/Tables';
import Commandes from './pages/admin/Commandes';
// Serveur
import PlanSalle from './pages/serveur/PlanSalle';
import PriseCommande from './pages/serveur/PriseCommande';
import DetailCommande from './pages/serveur/DetailCommande';
// Cuisine
import EcranCuisine from './pages/cuisine/EcranCuisine';
// Caisse
import Caisse from './pages/caisse/Caisse';
import Clotures from './pages/caisse/Clotures';

// "/" : renvoie chacun vers sa page d'accueil, ou vers /connexion.
function Accueil() {
  const { utilisateur, chargement } = useAuth();
  if (chargement) {
    return <div className="text-center py-5"><MDBSpinner role="status" /></div>;
  }
  return <Navigate to={utilisateur ? PAGE_ACCUEIL[utilisateur.role] : '/connexion'} replace />;
}

export default function App() {
  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />

      <Routes>
        {/* ---------- Pages publiques ---------- */}
        <Route path="/" element={<Accueil />} />
        <Route path="/connexion" element={<Connexion />} />
        <Route path="/403" element={<Page403 />} />

        {/* ---------- Admin ---------- */}
        <Route element={<RouteProtegee roles={['admin']} />}>
          <Route path="/admin" element={<MiseEnPage />}>
            <Route index element={<TableauDeBord />} />
            <Route path="employes" element={<Employes />} />
            <Route path="categories" element={<Categories />} />
            <Route path="articles" element={<Articles />} />
            <Route path="tables" element={<Tables />} />
            <Route path="commandes" element={<Commandes />} />
          </Route>
        </Route>

        {/* ---------- Serveur ----------
            :id = paramètre d'URL, lu avec useParams() dans la page.
            key différente sur les deux PriseCommande : sans elle, React
            réutiliserait le même composant en passant de "nouvelle" à "ajouter",
            et le panier de l'une resterait dans l'autre. */}
        <Route element={<RouteProtegee roles={['serveur']} />}>
          <Route path="/serveur" element={<MiseEnPage />}>
            <Route index element={<PlanSalle />} />
            <Route path="commande/nouvelle" element={<PriseCommande key="nouvelle" />} />
            <Route path="commande/:id" element={<DetailCommande />} />
            <Route path="commande/:id/ajouter" element={<PriseCommande key="ajouter" />} />
          </Route>
        </Route>

        {/* ---------- Cuisine ---------- */}
        <Route element={<RouteProtegee roles={['cuisinier']} />}>
          <Route path="/cuisine" element={<MiseEnPage />}>
            <Route index element={<EcranCuisine />} />
          </Route>
        </Route>

        {/* ---------- Caisse ---------- */}
        <Route element={<RouteProtegee roles={['caissier']} />}>
          <Route path="/caisse" element={<MiseEnPage />}>
            <Route index element={<Caisse />} />
            <Route path="clotures" element={<Clotures />} />
          </Route>
        </Route>

        {/* ---------- Adresse inconnue ---------- */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}