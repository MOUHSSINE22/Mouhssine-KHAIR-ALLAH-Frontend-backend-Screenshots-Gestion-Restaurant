import { Link } from 'react-router-dom';
import { MDBBtn, MDBIcon } from 'mdb-react-ui-kit';

// Page affichée quand un rôle essaie d'ouvrir une page qui n'est pas la sienne.
export default function Page403() {
  return (
    <div className="d-flex flex-column justify-content-center align-items-center vh-100 text-center">
      <MDBIcon fas icon="lock" size="3x" className="text-danger mb-3" />
      <h1 className="fw-bold">403</h1>
      <p className="text-muted">Vous n'avez pas accès à cette page.</p>
      {/* Link : navigation sans recharger la page (contrairement à <a href>). */}
      <Link to="/"><MDBBtn>Retour à l'accueil</MDBBtn></Link>
    </div>
  );
}