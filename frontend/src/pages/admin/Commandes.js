import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MDBBtn, MDBCard, MDBCardBody, MDBCol, MDBIcon, MDBModal, MDBModalBody, MDBModalContent,
  MDBModalDialog, MDBModalHeader, MDBModalTitle, MDBRow, MDBSpinner, MDBTable, MDBTableBody, MDBTableHead,
} from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { messageErreur } from '../../api/api';
import BadgeStatut from '../../composants/BadgeStatut';
import TableauDonnees from '../../composants/TableauDonnees';

const formatDH = (v) => `${Number(v).toFixed(2).replace('.', ',')} DH`;

/*
 * dateISO : "2026-12-12T20:15:33.000000Z" -> "2026-12-12 20:15" (heure locale).
 * Sert à la recherche, au filtre et au tri de la colonne Date.
 */
const dateISO = (iso) => {
  const d = new Date(iso);
  const deux = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())} ${deux(d.getHours())}:${deux(d.getMinutes())}`;
};
// formatDate : affichage lisible "12/12/2026 20:15".
const formatDate = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

const STATUTS = [
  { valeur: 'en_attente', libelle: 'En attente' },
  { valeur: 'en_preparation', libelle: 'En préparation' },
  { valeur: 'prete', libelle: 'Prête' },
  { valeur: 'servie', libelle: 'Servie' },
  { valeur: 'payee', libelle: 'Payée' },
  { valeur: 'annulee', libelle: 'Annulée' },
];

/* ---------------- Fenêtre de détail (inchangée) ---------------- */
function FenetreDetail({ idCommande, onFermer }) {
  const [commande, setCommande] = useState(null);

  useEffect(() => {
    if (!idCommande) return;
    setCommande(null);
    api.get(`/commandes/${idCommande}`)
      .then(({ data }) => setCommande(data))
      .catch((erreur) => toast.error(messageErreur(erreur)));
  }, [idCommande]);

  return (
    <MDBModal open={!!idCommande} onClose={onFermer} tabIndex="-1">
      <MDBModalDialog size="lg">
        <MDBModalContent>
          <MDBModalHeader>
            <MDBModalTitle>Commande n° {idCommande}</MDBModalTitle>
            <MDBBtn className="btn-close" color="none" onClick={onFermer} />
          </MDBModalHeader>
          <MDBModalBody>
            {!commande ? (
              <div className="text-center py-4"><MDBSpinner role="status" /></div>
            ) : (
              <>
                <p className="mb-1">
                  <strong>Table :</strong> {commande.table_restaurant ? commande.table_restaurant.numero : 'À emporter'}
                  {' · '}<strong>Serveur :</strong> {commande.serveur?.name}
                  {' · '}<BadgeStatut statut={commande.statut} />
                </p>
                <p className="text-muted small">Créée le {formatDate(commande.date_creation)}</p>
                <MDBTable small>
                  <MDBTableHead>
                    <tr><th>Article</th><th>Remarque</th><th className="text-end">Qté</th><th className="text-end">P.U.</th><th className="text-end">Total</th></tr>
                  </MDBTableHead>
                  <MDBTableBody>
                    {commande.lignes.map((l) => (
                      <tr key={l.id}>
                        <td>{l.article?.nom}</td>
                        <td className="text-muted">{l.remarque || '—'}</td>
                        <td className="text-end">{l.quantite}</td>
                        <td className="text-end">{formatDH(l.prix_unitaire)}</td>
                        <td className="text-end">{formatDH(l.quantite * l.prix_unitaire)}</td>
                      </tr>
                    ))}
                  </MDBTableBody>
                </MDBTable>
                <p className="text-end fw-bold">Total : {formatDH(commande.total)}</p>
                {commande.paiement && (
                  <p className="text-end text-success mb-0">
                    Payé {formatDH(commande.paiement.montant)}
                    {Number(commande.paiement.remise) > 0 && ` (remise ${Number(commande.paiement.remise)} %)`}
                    {' en '}{commande.paiement.mode === 'especes' ? 'espèces' : 'carte'}
                  </p>
                )}
              </>
            )}
          </MDBModalBody>
        </MDBModalContent>
      </MDBModalDialog>
    </MDBModal>
  );
}

// Petite carte de chiffre au-dessus du tableau.
function Compteur({ libelle, valeur, couleur }) {
  return (
    <MDBCard className="shadow-1 h-100">
      <MDBCardBody className="py-3">
        <small className="text-muted">{libelle}</small>
        <h5 className={`fw-bold mb-0 text-${couleur}`}>{valeur}</h5>
      </MDBCardBody>
    </MDBCard>
  );
}

/* ---------------- Page ---------------- */
export default function Commandes() {
  const [commandes, setCommandes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [idDetail, setIdDetail] = useState(null);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      // Sans paramètre : toutes les commandes (l'admin voit celles de tous les serveurs).
      const { data } = await api.get('/commandes');
      setCommandes(data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  /*
   * Compteurs globaux. useMemo : recalculés seulement quand la liste change,
   * pas à chaque frappe dans la recherche.
   */
  const compteurs = useMemo(() => ({
    total: commandes.length,
    payees: commandes.filter((c) => c.statut === 'payee').length,
    enCours: commandes.filter((c) => ['en_attente', 'en_preparation', 'prete', 'servie'].includes(c.statut)).length,
    annulees: commandes.filter((c) => c.statut === 'annulee').length,
  }), [commandes]);

  /*
   * Colonnes. useMemo : la liste des serveurs (options du filtre) est calculée
   * une seule fois par chargement.
   */
  const colonnes = useMemo(() => [
    { cle: 'id', titre: 'N°', filtre: 'texte', rendu: (c) => <span className="fw-bold">#{c.id}</span> },
    {
      cle: 'date',
      titre: 'Date',
      filtre: 'texte',
      valeur: (c) => dateISO(c.date_creation),
      rendu: (c) => formatDate(c.date_creation),
    },
    {
      cle: 'table',
      titre: 'Table',
      filtre: 'select',
      valeur: (c) => (c.table_restaurant ? `Table ${c.table_restaurant.numero}` : 'À emporter'),
    },
    {
      cle: 'type',
      titre: 'Type',
      filtre: 'select',
      options: [{ valeur: 'Sur place', libelle: 'Sur place' }, { valeur: 'À emporter', libelle: 'À emporter' }],
      valeur: (c) => (c.type === 'sur_place' ? 'Sur place' : 'À emporter'),
      rendu: (c) => (
        <span className="small">
          <MDBIcon fas icon={c.type === 'sur_place' ? 'utensils' : 'shopping-bag'} className="me-1 text-muted" />
          {c.type === 'sur_place' ? 'Sur place' : 'À emporter'}
        </span>
      ),
    },
    { cle: 'serveur', titre: 'Serveur', filtre: 'select', valeur: (c) => c.serveur?.name ?? '' },
    {
      cle: 'statut',
      titre: 'Statut',
      filtre: 'select',
      options: STATUTS,
      rendu: (c) => <BadgeStatut statut={c.statut} />,
    },
    {
      cle: 'total',
      titre: 'Total',
      align: 'end',
      valeur: (c) => Number(c.total),
      rendu: (c) => <span className="fw-semibold">{formatDH(c.total)}</span>,
    },
  ], []);

  return (
    <>
      <h3 className="fw-bold mb-4">Commandes</h3>

      <MDBRow className="g-3 mb-4">
        <MDBCol size="6" md="3"><Compteur libelle="Total" valeur={compteurs.total} couleur="dark" /></MDBCol>
        <MDBCol size="6" md="3"><Compteur libelle="Payées" valeur={compteurs.payees} couleur="success" /></MDBCol>
        <MDBCol size="6" md="3"><Compteur libelle="En cours" valeur={compteurs.enCours} couleur="primary" /></MDBCol>
        <MDBCol size="6" md="3"><Compteur libelle="Annulées" valeur={compteurs.annulees} couleur="danger" /></MDBCol>
      </MDBRow>

      <TableauDonnees
        titre="Historique"
        donnees={commandes}
        colonnes={colonnes}
        chargement={chargement}
        vide="Aucune commande."
        outils={(
          <MDBBtn size="sm" color="light" onClick={charger} title="Actualiser">
            <MDBIcon fas icon="sync" spin={chargement} />
          </MDBBtn>
        )}
        actions={(c) => (
          <MDBBtn color="link" size="sm" onClick={() => setIdDetail(c.id)} title="Détail">
            <MDBIcon fas icon="eye" />
          </MDBBtn>
        )}
      />

      <FenetreDetail idCommande={idDetail} onFermer={() => setIdDetail(null)} />
    </>
  );
}