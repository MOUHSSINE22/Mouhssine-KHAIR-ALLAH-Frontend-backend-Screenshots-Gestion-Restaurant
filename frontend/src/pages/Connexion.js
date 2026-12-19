import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { MDBBtn, MDBCard, MDBCardBody, MDBIcon, MDBSpinner } from 'mdb-react-ui-kit';

import ChampTexte from '../composants/formulaire/ChampTexte';
import { schemaConnexion } from '../validation/schemas';
import { messageErreur, appliquerErreursServeur } from '../api/api';
import { PAGE_ACCUEIL, useAuth } from '../context/ContexteAuth';

export default function Connexion() {
  const { utilisateur, connexion } = useAuth();
  // useNavigate : permet de changer de page depuis le code (après connexion).
  const navigate = useNavigate();
  // erreurGenerale : message hors champ (mauvais mot de passe, compte désactivé).
  const [erreurGenerale, setErreurGenerale] = useState('');

  /*
   * useForm : crée le formulaire.
   * - resolver : utilise le schéma yup pour valider.
   * - mode 'onChange' : valide à CHAQUE frappe -> validation en temps réel.
   * - defaultValues : valeurs de départ (chaînes vides).
   * formState.isSubmitting : true pendant l'exécution de onSubmit.
   */
  const { control, handleSubmit, setError, formState: { isSubmitting } } = useForm({
    resolver: yupResolver(schemaConnexion),
    mode: 'onChange',
    defaultValues: { email: '', mot_de_passe: '' },
  });

  // Déjà connecté (ex. retour sur /connexion) : direction sa page d'accueil.
  if (utilisateur) {
    return <Navigate to={PAGE_ACCUEIL[utilisateur.role]} replace />;
  }

  /*
   * onSubmit : appelée par handleSubmit SEULEMENT si toutes les règles yup
   * passent. donnees = { email, mot_de_passe }.
   */
  const onSubmit = async (donnees) => {
    setErreurGenerale('');
    try {
      const u = await connexion(donnees.email, donnees.mot_de_passe);
      navigate(PAGE_ACCUEIL[u.role], { replace: true });
    } catch (erreur) {
      // 422 : erreurs placées sous les champs. Sinon (401, 403...) : message global.
      if (!appliquerErreursServeur(erreur, setError)) {
        setErreurGenerale(messageErreur(erreur));
      }
    }
  };

  return (
    <div className="d-flex justify-content-center align-items-center vh-100 px-3">
      <MDBCard style={{ maxWidth: 420, width: '100%' }} className="shadow-3">
        <MDBCardBody className="p-5">
          <div className="text-center mb-4">
            <MDBIcon fas icon="utensils" size="2x" className="text-primary mb-2" />
            <h4 className="fw-bold">Gestion de restaurant</h4>
            <p className="text-muted">Connectez-vous pour continuer</p>
          </div>

          {/* alert-danger : bandeau rouge Bootstrap. */}
          {erreurGenerale && <div className="alert alert-danger py-2">{erreurGenerale}</div>}

          {/* noValidate : désactive la validation native du navigateur,
              c'est yup qui valide (messages en français, même style partout). */}
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <ChampTexte nom="email" control={control} label="Email" type="email" />
            <ChampTexte nom="mot_de_passe" control={control} label="Mot de passe" type="password" />

            <MDBBtn type="submit" block disabled={isSubmitting}>
              {isSubmitting && <MDBSpinner size="sm" role="status" tag="span" className="me-2" />}
              Se connecter
            </MDBBtn>
          </form>
        </MDBCardBody>
      </MDBCard>
    </div>
  );
}