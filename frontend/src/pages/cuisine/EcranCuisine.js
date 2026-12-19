import { useCallback, useEffect, useState } from 'react';
import {
  MDBBadge, MDBBtn, MDBCard, MDBCardBody, MDBCardHeader, MDBCol, MDBIcon, MDBRow, MDBSpinner,
} from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { messageErreur } from '../../api/api';

const INTERVALLE = 5000; // 5 secondes
const RETARD = 20;       // minutes au-delà desquelles la commande passe en rouge

/*
 * minutesDepuis() : temps écoulé depuis la création, en minutes entières.
 * Date.now() et new Date(iso).getTime() sont en millisecondes : / 60000.
 */
const minutesDepuis = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 60000);

/*
 * CarteCommande : une commande dans une colonne.
 * - bouton : texte et action du gros bouton (Commencer ou Prête).
 */
function CarteCommande({ commande, bouton, onAction, enCours }) {
  const minutes = minutesDepuis(commande.date_creation);
  const enRetard = minutes >= RETARD;

  return (
    <MDBCard className={`mb-3 shadow-2 ${enRetard ? 'border border-danger border-2' : ''}`}>
      <MDBCardHeader className="d-flex justify-content-between align-items-center">
        <span className="fw-bold fs-5">
          {commande.table_restaurant ? `Table ${commande.table_restaurant.numero}` : 'À emporter'}
        </span>
        <span>
          <MDBBadge color="light" className="text-dark me-2">n° {commande.id}</MDBBadge>
          <MDBBadge color={enRetard ? 'danger' : 'secondary'}>
            <MDBIcon far icon="clock" className="me-1" />{minutes} min
          </MDBBadge>
        </span>
      </MDBCardHeader>
      <MDBCardBody>
        {/* L'API n'envoie que les lignes pas encore prêtes : après un ajout
            d'articles, seuls les nouveaux plats apparaissent. */}
        {commande.lignes.map((l) => (
          <div key={l.id} className="mb-2">
            <span className="fw-bold fs-5 me-2">{l.quantite} ×</span>
            <span className="fs-5">{l.article?.nom}</span>
            {/* La remarque en orange : c'est l'info que le cuisinier ne doit pas rater. */}
            {l.remarque && (
              <div className="text-warning fw-semibold ms-4">
                <MDBIcon fas icon="exclamation-circle" className="me-1" />{l.remarque}
              </div>
            )}
          </div>
        ))}
        <MDBBtn size="lg" block color={bouton.couleur} className="mt-3" onClick={() => onAction(commande)} disabled={enCours}>
          {enCours ? <MDBSpinner size="sm" role="status" tag="span" /> : bouton.texte}
        </MDBBtn>
      </MDBCardBody>
    </MDBCard>
  );
}

export default function EcranCuisine() {
  const [commandes, setCommandes] = useState([]);
  const [chargement, setChargement] = useState(true);
  // idEnCours : commande dont le bouton vient d'être cliqué (spinner, pas de double clic).
  const [idEnCours, setIdEnCours] = useState(null);

  const charger = useCallback(async () => {
    try {
      const { data } = await api.get('/cuisine/commandes');
      setCommandes(data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    charger();
    const minuteur = setInterval(charger, INTERVALLE);
    return () => clearInterval(minuteur);
  }, [charger]);

  /*
   * changerStatut() : en_attente -> en_preparation (Commencer),
   * en_preparation -> prete (Prête). La commande change de colonne au
   * rechargement immédiat qui suit ; une fois "prete", elle disparaît de l'écran.
   */
  const changerStatut = async (commande, statut) => {
    setIdEnCours(commande.id);
    try {
      await api.patch(`/commandes/${commande.id}/statut`, { statut });
      await charger();
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setIdEnCours(null);
    }
  };

  if (chargement) {
    return <div className="text-center py-5"><MDBSpinner role="status" /></div>;
  }

  // On répartit les commandes dans les deux colonnes selon leur statut.
  const enAttente = commandes.filter((c) => c.statut === 'en_attente');
  const enPreparation = commandes.filter((c) => c.statut === 'en_preparation');

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h3 className="fw-bold mb-0">Écran cuisine</h3>
        <small className="text-muted">Mise à jour automatique toutes les 5 secondes</small>
      </div>

      <MDBRow className="g-4">
        {/* ----- Colonne 1 : en attente ----- */}
        <MDBCol md="6">
          <h5 className="fw-bold mb-3">
            <MDBBadge color="warning" className="me-2">{enAttente.length}</MDBBadge>En attente
          </h5>
          {enAttente.length === 0 && <p className="text-muted">Aucune nouvelle commande.</p>}
          {enAttente.map((c) => (
            <CarteCommande
              key={c.id}
              commande={c}
              bouton={{ texte: 'Commencer', couleur: 'info' }}
              onAction={(cmd) => changerStatut(cmd, 'en_preparation')}
              enCours={idEnCours === c.id}
            />
          ))}
        </MDBCol>

        {/* ----- Colonne 2 : en préparation ----- */}
        <MDBCol md="6">
          <h5 className="fw-bold mb-3">
            <MDBBadge color="info" className="me-2">{enPreparation.length}</MDBBadge>En préparation
          </h5>
          {enPreparation.length === 0 && <p className="text-muted">Rien en préparation.</p>}
          {enPreparation.map((c) => (
            <CarteCommande
              key={c.id}
              commande={c}
              bouton={{ texte: 'Prête', couleur: 'success' }}
              onAction={(cmd) => changerStatut(cmd, 'prete')}
              enCours={idEnCours === c.id}
            />
          ))}
        </MDBCol>
      </MDBRow>
    </>
  );
}