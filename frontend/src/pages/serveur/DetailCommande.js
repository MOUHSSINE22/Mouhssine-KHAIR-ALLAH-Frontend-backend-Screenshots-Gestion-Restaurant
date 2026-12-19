import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  MDBBtn, MDBCard, MDBCardBody, MDBIcon, MDBSpinner, MDBTable, MDBTableBody, MDBTableHead,
} from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { messageErreur } from '../../api/api';
import BadgeStatut from '../../composants/BadgeStatut';

const formatDH = (v) => `${Number(v).toFixed(2).replace('.', ',')} DH`;
const EN_COURS = ['en_attente', 'en_preparation', 'prete', 'servie'];

export default function DetailCommande() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [commande, setCommande] = useState(null);
  // erreur : message à afficher à la place de la commande (ex. 403 autre serveur).
  const [erreur, setErreur] = useState('');
  // action : nom de l'action en cours (pour désactiver les boutons pendant l'envoi).
  const [action, setAction] = useState('');

  const charger = useCallback(async () => {
    try {
      const { data } = await api.get(`/commandes/${id}`);
      setCommande(data);
      setErreur('');
    } catch (e) {
      setErreur(messageErreur(e));
    }
  }, [id]);

  useEffect(() => {
    charger();
    const minuteur = setInterval(charger, 10000);
    return () => clearInterval(minuteur);
  }, [charger]);

  /*
   * executer() : lance une action (changer le statut ou demander l'addition),
   * affiche le résultat et recharge la commande. Factorisée pour les 3 boutons.
   * - nom      : identifiant de l'action (pour le spinner du bon bouton).
   * - appel    : fonction qui fait l'appel API.
   * - message  : texte de succès.
   */
  const executer = async (nom, appel, message) => {
    setAction(nom);
    try {
      await appel();
      toast.success(message);
      await charger();
    } catch (e) {
      toast.error(messageErreur(e));
    } finally {
      setAction('');
    }
  };

  const servir = () =>
    executer('servir', () => api.patch(`/commandes/${id}/statut`, { statut: 'servie' }), 'Commande servie.');

  const addition = () =>
    executer('addition', () => api.post(`/commandes/${id}/addition`), 'Addition demandée : le caissier est prévenu.');

  const annuler = () => {
    if (!window.confirm('Annuler cette commande ? La table sera libérée.')) return;
    executer('annuler', () => api.patch(`/commandes/${id}/statut`, { statut: 'annulee' }), 'Commande annulée.');
  };

  if (erreur) {
    return (
      <div className="text-center py-5">
        <p className="text-danger">{erreur}</p>
        <MDBBtn color="light" onClick={() => navigate('/serveur')}>Retour au plan de salle</MDBBtn>
      </div>
    );
  }
  if (!commande) {
    return <div className="text-center py-5"><MDBSpinner role="status" /></div>;
  }

  const enCours = EN_COURS.includes(commande.statut);

  return (
    <>
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-4">
        <h3 className="fw-bold mb-0">
          Commande n° {commande.id}{' '}
          <small className="text-muted fs-6">
            {commande.table_restaurant ? `Table ${commande.table_restaurant.numero}` : 'À emporter'}
          </small>
        </h3>
        <BadgeStatut statut={commande.statut} />
      </div>

      <MDBCard className="mb-3">
        <MDBCardBody>
          <MDBTable small responsive align="middle">
            <MDBTableHead>
              <tr><th>Article</th><th>Remarque</th><th>Cuisine</th><th className="text-end">Qté</th><th className="text-end">Total</th></tr>
            </MDBTableHead>
            <MDBTableBody>
              {commande.lignes.map((l) => (
                <tr key={l.id}>
                  <td>{l.article?.nom}</td>
                  <td className="text-muted">{l.remarque || '—'}</td>
                  {/* Statut de CHAQUE plat : utile après un ajout d'articles. */}
                  <td><BadgeStatut statut={l.statut} /></td>
                  <td className="text-end">{l.quantite}</td>
                  <td className="text-end">{formatDH(l.quantite * l.prix_unitaire)}</td>
                </tr>
              ))}
            </MDBTableBody>
          </MDBTable>
          <p className="text-end fw-bold fs-5 mb-0">Total : {formatDH(commande.total)}</p>
        </MDBCardBody>
      </MDBCard>

      {/* ----- Boutons selon le statut (voir tableau ci-dessus) ----- */}
      <div className="d-flex flex-wrap gap-2">
        <MDBBtn color="light" onClick={() => navigate('/serveur')}>
          <MDBIcon fas icon="arrow-left" className="me-2" /> Plan de salle
        </MDBBtn>

        {commande.statut === 'prete' && (
          <MDBBtn color="success" onClick={servir} disabled={!!action}>
            <MDBIcon fas icon="concierge-bell" className="me-2" /> Marquer servie
          </MDBBtn>
        )}

        {commande.statut === 'servie' && commande.table_restaurant && (
          <MDBBtn color="warning" onClick={addition} disabled={!!action}>
            <MDBIcon fas icon="file-invoice-dollar" className="me-2" /> Demander l'addition
          </MDBBtn>
        )}

        {enCours && (
          <MDBBtn onClick={() => navigate(`/serveur/commande/${commande.id}/ajouter`)} disabled={!!action}>
            <MDBIcon fas icon="plus" className="me-2" /> Ajouter des articles
          </MDBBtn>
        )}

        {enCours && (
          <MDBBtn color="danger" outline onClick={annuler} disabled={!!action}>
            <MDBIcon fas icon="ban" className="me-2" /> Annuler
          </MDBBtn>
        )}
      </div>
    </>
  );
}