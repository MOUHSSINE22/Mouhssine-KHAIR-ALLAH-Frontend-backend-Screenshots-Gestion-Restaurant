import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MDBBtn, MDBCard, MDBCardBody, MDBCol, MDBIcon, MDBRow, MDBSpinner } from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { messageErreur } from '../../api/api';
import BadgeStatut from '../../composants/BadgeStatut';

// Intervalle de mise à jour : 10 s, assez rapide pour la salle sans charger l'API.
const INTERVALLE = 10000;
// Couleur de chaque carte selon le statut de la table.
const COULEUR = { libre: 'success', occupee: 'danger', addition: 'warning' };

export default function PlanSalle() {
  const navigate = useNavigate();
  const [tables, setTables] = useState([]);
  const [pretes, setPretes] = useState([]);
  const [chargement, setChargement] = useState(true);
  /*
   * idsDejaVus : ids des commandes prêtes déjà affichées. Sert à ne notifier
   * QUE les nouvelles. useRef : la valeur survit entre deux chargements sans
   * provoquer de nouvel affichage. null au départ = premier chargement, on ne
   * notifie rien (sinon toutes les commandes déjà prêtes sonneraient).
   */
  const idsDejaVus = useRef(null);

  const charger = useCallback(async () => {
    try {
      /*
       * Promise.all : lance les deux appels EN MÊME TEMPS et attend les deux,
       * au lieu de les faire l'un après l'autre. Page plus rapide.
       * /commandes?statut=prete : grâce au filtre côté Laravel, le serveur
       * ne reçoit que SES commandes prêtes.
       */
      const [repTables, repPretes] = await Promise.all([
        api.get('/tables'),
        api.get('/commandes', { params: { statut: 'prete' } }),
      ]);
      setTables(repTables.data);
      setPretes(repPretes.data);

      // Notification pour chaque commande prête qu'on ne connaissait pas encore.
      const ids = repPretes.data.map((c) => c.id);
      if (idsDejaVus.current) {
        ids.filter((id) => !idsDejaVus.current.includes(id))
          .forEach((id) => toast.success(`Commande n° ${id} prête à servir !`, { icon: '🍽️' }));
      }
      idsDejaVus.current = ids;
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    charger();
    // setInterval : rappelle charger() toutes les 10 s.
    const minuteur = setInterval(charger, INTERVALLE);
    // Nettoyage OBLIGATOIRE : quand on quitte la page, on arrête le minuteur,
    // sinon il continuerait à appeler l'API en arrière-plan.
    return () => clearInterval(minuteur);
  }, [charger]);

  /*
   * ouvrirTable() : clic sur une carte.
   * - libre : nouvelle commande. L'id va dans l'URL (?table=4), le numéro dans
   *   "state" (données invisibles transmises à la page suivante).
   * - occupée/addition : on ouvre la commande en cours (première de la liste
   *   "commandes" que renvoie /tables).
   */
  const ouvrirTable = (table) => {
    if (table.statut === 'libre') {
      navigate(`/serveur/commande/nouvelle?table=${table.id}`, { state: { numero: table.numero } });
      return;
    }
    const enCours = table.commandes?.[0];
    if (enCours) {
      navigate(`/serveur/commande/${enCours.id}`);
    }
  };

  // Bouton "Servir" du bandeau : passe la commande de "prete" à "servie".
  const servir = async (commande) => {
    try {
      await api.patch(`/commandes/${commande.id}/statut`, { statut: 'servie' });
      toast.success(`Commande n° ${commande.id} servie.`);
      charger();
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    }
  };

  if (chargement) {
    return <div className="text-center py-5"><MDBSpinner role="status" /></div>;
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h3 className="fw-bold mb-0">Plan de salle</h3>
        <MDBBtn color="light" onClick={() => navigate('/serveur/commande/nouvelle')}>
          <MDBIcon fas icon="shopping-bag" className="me-2" /> À emporter
        </MDBBtn>
      </div>

      {/* ----- Bandeau des commandes prêtes (affiché seulement s'il y en a) ----- */}
      {pretes.length > 0 && (
        <MDBCard className="mb-4 border border-primary">
          <MDBCardBody>
            <h6 className="fw-bold text-primary mb-3">
              <MDBIcon fas icon="bell" className="me-2" /> Prêtes à servir ({pretes.length})
            </h6>
            {pretes.map((c) => (
              <div key={c.id} className="d-flex justify-content-between align-items-center py-2 border-bottom">
                <span>
                  <strong>n° {c.id}</strong>{' — '}
                  {c.table_restaurant ? `Table ${c.table_restaurant.numero}` : 'À emporter'}
                </span>
                <MDBBtn size="sm" onClick={() => servir(c)}>Servir</MDBBtn>
              </div>
            ))}
          </MDBCardBody>
        </MDBCard>
      )}

      {/* ----- Grille des tables ----- */}
      <MDBRow className="g-3">
        {tables.map((t) => (
          <MDBCol size="6" md="4" lg="3" key={t.id}>
            {/* role="button" + cursor pointer : la carte se comporte comme un bouton. */}
            <MDBCard
              border={COULEUR[t.statut]}
              className="text-center h-100 border-2 shadow-2-strong"
              role="button"
              style={{ cursor: 'pointer' }}
              onClick={() => ouvrirTable(t)}
            >
              <MDBCardBody>
                <MDBIcon fas icon="chair" size="2x" className={`text-${COULEUR[t.statut]} mb-2`} />
                <h5 className="fw-bold mb-1">Table {t.numero}</h5>
                <p className="small text-muted mb-2">{t.nb_places} places</p>
                <BadgeStatut statut={t.statut} />
                {/* Total de la commande en cours, pour un coup d'œil rapide. */}
                {t.commandes?.[0] && (
                  <p className="small mt-2 mb-0">{Number(t.commandes[0].total).toFixed(2)} DH</p>
                )}
              </MDBCardBody>
            </MDBCard>
          </MDBCol>
        ))}
      </MDBRow>
    </>
  );
}