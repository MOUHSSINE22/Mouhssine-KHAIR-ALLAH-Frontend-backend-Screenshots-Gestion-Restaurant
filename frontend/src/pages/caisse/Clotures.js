import { useCallback, useEffect, useState } from 'react';
import {
  MDBBtn, MDBCard, MDBCardBody, MDBIcon, MDBSpinner, MDBTable, MDBTableBody, MDBTableHead,
} from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { messageErreur } from '../../api/api';

const formatDH = (v) => `${Number(v).toFixed(2).replace('.', ',')} DH`;

/*
 * formatJour : "2026-12-13" (ou "2026-12-13T00:00:00.000000Z") -> "13/12/2026".
 * slice(0, 10) garde seulement la partie date, quel que soit le format reçu.
 */
const formatJour = (valeur) => {
  const [annee, mois, jour] = valeur.slice(0, 10).split('-');
  return `${jour}/${mois}/${annee}`;
};

export default function Clotures() {
  const [clotures, setClotures] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    try {
      const { data } = await api.get('/clotures');
      setClotures(data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const cloturer = async () => {
    // Confirmation : une clôture est définitive (une seule par jour).
    if (!window.confirm('Clôturer la journée ? Cette action est définitive.')) return;
    setEnCours(true);
    try {
      const { data } = await api.post('/clotures');
      // Total général = espèces + carte, affiché dans la notification.
      const totalJour = Number(data.total_especes) + Number(data.total_carte);
      toast.success(`Journée clôturée : ${data.nb_commandes} commande(s), ${formatDH(totalJour)}.`);
      charger();
    } catch (erreur) {
      // 409 : "déjà clôturée" ou "X commande(s) servie(s) pas encore encaissée(s)".
      toast.error(messageErreur(erreur), { duration: 6000 });
    } finally {
      setEnCours(false);
    }
  };

  return (
    <>
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-4">
        <h3 className="fw-bold mb-0">Clôtures</h3>
        <MDBBtn color="danger" onClick={cloturer} disabled={enCours}>
          {enCours
            ? <MDBSpinner size="sm" role="status" tag="span" className="me-2" />
            : <MDBIcon fas icon="lock" className="me-2" />}
          Clôturer la journée
        </MDBBtn>
      </div>

      <MDBCard>
        <MDBCardBody>
          {chargement ? (
            <div className="text-center py-4"><MDBSpinner role="status" /></div>
          ) : clotures.length === 0 ? (
            <p className="text-muted mb-0">Aucune clôture pour l'instant.</p>
          ) : (
            <MDBTable hover responsive align="middle">
              <MDBTableHead>
                <tr>
                  <th>Date</th>
                  <th className="text-end">Commandes</th>
                  <th className="text-end">Espèces</th>
                  <th className="text-end">Carte</th>
                  <th className="text-end">Total</th>
                  <th>Clôturée par</th>
                </tr>
              </MDBTableHead>
              <MDBTableBody>
                {clotures.map((c) => (
                  <tr key={c.id}>
                    <td className="fw-semibold">{formatJour(c.date)}</td>
                    <td className="text-end">{c.nb_commandes}</td>
                    <td className="text-end">{formatDH(c.total_especes)}</td>
                    <td className="text-end">{formatDH(c.total_carte)}</td>
                    <td className="text-end fw-bold">{formatDH(Number(c.total_especes) + Number(c.total_carte))}</td>
                    {/* cloture_par : relation chargée par with('cloturePar') dans Laravel,
                        renvoyée en snake_case dans le JSON. */}
                    <td>{c.cloture_par?.name}</td>
                  </tr>
                ))}
              </MDBTableBody>
            </MDBTable>
          )}
        </MDBCardBody>
      </MDBCard>
    </>
  );
}