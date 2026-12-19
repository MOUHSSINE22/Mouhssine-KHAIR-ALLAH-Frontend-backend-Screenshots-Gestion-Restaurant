import { Navigate, Outlet } from 'react-router-dom';
import { MDBSpinner } from 'mdb-react-ui-kit';
import { useAuth } from '../context/ContexteAuth';

/*
 * RouteProtegee : entoure des routes dans App.js.
 * - roles : rôles autorisés, ex. ['admin']. Absent = tout utilisateur connecté.
 * Outlet : emplacement où React Router affiche la page demandée si tout est bon.
 */
export default function RouteProtegee({ roles }) {
  const { utilisateur, chargement } = useAuth();

  // Pendant la vérification du token au démarrage : un spinner au centre.
  if (chargement) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <MDBSpinner role="status" />
      </div>
    );
  }

  // Pas connecté -> page de connexion. replace : la page protégée ne reste pas
  // dans l'historique, le bouton "Retour" ne ramène pas dessus.
  if (!utilisateur) {
    return <Navigate to="/connexion" replace />;
  }

  // Connecté mais mauvais rôle -> page 403.
  if (roles && !roles.includes(utilisateur.role)) {
    return <Navigate to="/403" replace />;
  }

  return <Outlet />;
}