import {
  MDBBtn, MDBModal, MDBModalBody, MDBModalContent, MDBModalDialog,
  MDBModalFooter, MDBModalHeader, MDBModalTitle, MDBSpinner,
} from 'mdb-react-ui-kit';

/*
 * FenetreFormulaire : fenêtre MDB qui contient un formulaire.
 * - ouvert       : true pour afficher la fenêtre.
 * - onFermer     : appelée par la croix, "Annuler" ou un clic à côté.
 * - idFormulaire : id du <form> à l'intérieur. Le bouton "Enregistrer" est dans
 *                  le pied de la fenêtre, HORS du <form> : l'attribut form={id}
 *                  le relie quand même au formulaire.
 * - enCours      : true pendant l'envoi à l'API -> bouton désactivé + spinner,
 *                  pour éviter un double clic qui créerait deux fois la même ligne.
 */
export default function FenetreFormulaire({ ouvert, onFermer, titre, idFormulaire, enCours, children }) {
  return (
    <MDBModal open={ouvert} onClose={onFermer} tabIndex="-1">
      <MDBModalDialog>
        <MDBModalContent>
          <MDBModalHeader>
            <MDBModalTitle>{titre}</MDBModalTitle>
            <MDBBtn className="btn-close" color="none" onClick={onFermer} />
          </MDBModalHeader>

          <MDBModalBody>{children}</MDBModalBody>

          <MDBModalFooter>
            <MDBBtn color="light" type="button" onClick={onFermer}>Annuler</MDBBtn>
            <MDBBtn type="submit" form={idFormulaire} disabled={enCours}>
              {enCours && <MDBSpinner size="sm" role="status" tag="span" className="me-2" />}
              Enregistrer
            </MDBBtn>
          </MDBModalFooter>
        </MDBModalContent>
      </MDBModalDialog>
    </MDBModal>
  );
}