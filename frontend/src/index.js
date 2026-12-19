// React et ReactDOM : la bibliothèque et son affichage dans le navigateur.
import React from 'react';
import ReactDOM from 'react-dom/client';
// BrowserRouter : active la navigation par URL dans toute l'application.
import { BrowserRouter } from 'react-router-dom';

// Styles de MDB (Bootstrap 5 + Material Design). À importer UNE seule fois,
// ici, pour qu'ils s'appliquent à toutes les pages.
import 'mdb-react-ui-kit/dist/css/mdb.min.css';
// Icônes Font Awesome : <i className="fas fa-utensils" /> ou <MDBIcon fas icon="utensils" />.
import '@fortawesome/fontawesome-free/css/all.min.css';
// Nos styles à nous, importés APRÈS MDB pour pouvoir le surcharger.
import './index.css';

import App from './App';
// FournisseurAuth : partage l'utilisateur connecté avec toutes les pages (étape 4).
import { FournisseurAuth } from './context/ContexteAuth';

const racine = ReactDOM.createRoot(document.getElementById('root'));

racine.render(
  // StrictMode : en développement, React signale les erreurs courantes.
  // Il n'a aucun effet une fois l'application compilée.
  <React.StrictMode>
    {/* L'ordre compte : FournisseurAuth utilise la navigation, il doit
        donc être DANS BrowserRouter. */}
    <BrowserRouter>
      <FournisseurAuth>
        <App />
      </FournisseurAuth>
    </BrowserRouter>
  </React.StrictMode>
);