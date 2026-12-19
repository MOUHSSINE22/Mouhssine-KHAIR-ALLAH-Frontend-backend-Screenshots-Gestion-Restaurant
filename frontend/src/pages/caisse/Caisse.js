import { useCallback, useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import {
  MDBBtn, MDBCard, MDBCardBody, MDBCol, MDBIcon, MDBRow, MDBSpinner,
  MDBTable, MDBTableBody, MDBTableHead,
} from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { appliquerErreursServeur, messageErreur } from '../../api/api';
import { schemaPaiement } from '../../validation/schemas';
import FenetreFormulaire from '../../composants/FenetreFormulaire';
import ChampSelect from '../../composants/formulaire/ChampSelect';
import ChampTexte from '../../composants/formulaire/ChampTexte';
import BadgeStatut from '../../composants/BadgeStatut';

const formatDH = (v) => `${Number(v).toFixed(2).replace('.', ',')} DH`;
const MODES = [
  { valeur: 'especes', libelle: 'Espèces' },
  { valeur: 'carte', libelle: 'Carte bancaire' },
];

// Date du jour au format AAAA-MM-JJ (même fonction que dans Commandes.js admin).
function aujourdhui() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/*
 * telechargerFacture() : récupère le PDF de Laravel et le télécharge.
 * export : la fonction peut être réutilisée ailleurs.
 */
export async function telechargerFacture(idCommande) {
  try {
    const { data } = await api.get(`/commandes/${idCommande}/facture`, { responseType: 'blob' });
    const url = URL.createObjectURL(data);
    // Lien invisible : download donne le nom du fichier, click() lance le téléchargement.
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `facture-${String(idCommande).padStart(6, '0')}.pdf`;
    lien.click();
    // On libère l'adresse temporaire une fois le téléchargement lancé.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // Avec responseType blob, le message JSON de Laravel n'est pas lisible
    // directement : message générique.
    toast.error('Facture indisponible (commande non payée ?).');
  }
}

/*
 * FenetrePaiement : formulaire d'encaissement d'une commande.
 */
function FenetrePaiement({ commande, onFermer, onPaye }) {
  const { control, handleSubmit, setError, formState: { isSubmitting } } = useForm({
    resolver: yupResolver(schemaPaiement),
    mode: 'onChange',
    defaultValues: { mode: 'especes', remise: '' },
  });

  // remise saisie, suivie en direct pour recalculer le montant à chaque frappe.
  const remise = useWatch({ control, name: 'remise' });
  const taux = Math.min(Math.max(Number(remise) || 0, 0), 100); // borné entre 0 et 100
  // Même calcul que PaiementControleur : total × (1 - remise / 100), arrondi au centime.
  const montant = commande ? Math.round(Number(commande.total) * (1 - taux / 100) * 100) / 100 : 0;

  const onSubmit = async (donnees) => {
    try {
      await api.post(`/commandes/${commande.id}/paiement`, {
        mode: donnees.mode,
        remise: donnees.remise ?? 0,
      });
      toast.success(`Commande n° ${commande.id} encaissée : ${formatDH(montant)}.`);
      onPaye(commande.id);
    } catch (erreur) {
      if (!appliquerErreursServeur(erreur, setError)) toast.error(messageErreur(erreur));
    }
  };

  return (
    <FenetreFormulaire
      ouvert={!!commande}
      onFermer={onFermer}
      titre={commande ? `Encaisser la commande n° ${commande.id}` : ''}
      idFormulaire="form-paiement"
      enCours={isSubmitting}
    >
      {commande && (
        <form id="form-paiement" onSubmit={handleSubmit(onSubmit)} noValidate>
          <p className="mb-3">
            {commande.table_restaurant ? `Table ${commande.table_restaurant.numero}` : 'À emporter'}
            {' · '}Total : <strong>{formatDH(commande.total)}</strong>
          </p>
          <ChampSelect nom="mode" control={control} label="Mode de paiement" options={MODES} vide="Choisir..." />
          <ChampTexte nom="remise" control={control} label="Remise en % (facultatif)" type="number" min="0" max="100" step="0.01" />
          {/* Montant final, recalculé à chaque frappe dans le champ remise. */}
          <div className="alert alert-success text-center mb-0">
            Montant à encaisser : <strong className="fs-4">{formatDH(montant)}</strong>
          </div>
        </form>
      )}
    </FenetreFormulaire>
  );
}

export default function Caisse() {
  const [aEncaisser, setAEncaisser] = useState([]);
  const [payees, setPayees] = useState([]);
  const [chargement, setChargement] = useState(true);
  // commandeAPayer : commande ouverte dans la fenêtre de paiement (null = fermée).
  const [commandeAPayer, setCommandeAPayer] = useState(null);
  // cle : change à chaque ouverture -> formulaire neuf (remise vide).
  const [cle, setCle] = useState(0);

  const charger = useCallback(async () => {
    try {
      const [repAEncaisser, repPayees] = await Promise.all([
        // "servie,prete" : les deux statuts en une requête (filtre de lister()).
        api.get('/commandes', { params: { statut: 'servie,prete' } }),
        api.get('/commandes', { params: { statut: 'payee', date: aujourdhui() } }),
      ]);
      // Une commande sur place "prete" n'est pas encore servie : pas encore encaissable.
      setAEncaisser(repAEncaisser.data.filter((c) => c.statut === 'servie' || c.type === 'a_emporter'));
      setPayees(repPayees.data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    charger();
    const minuteur = setInterval(charger, 10000);
    return () => clearInterval(minuteur);
  }, [charger]);

  const ouvrirPaiement = (commande) => {
    setCle(Date.now());
    setCommandeAPayer(commande);
  };

  // Après paiement : fermer, recharger, et proposer la facture tout de suite.
  const apresPaiement = async (idCommande) => {
    setCommandeAPayer(null);
    await charger();
    if (window.confirm('Paiement enregistré. Télécharger la facture ?')) {
      telechargerFacture(idCommande);
    }
  };

  if (chargement) {
    return <div className="text-center py-5"><MDBSpinner role="status" /></div>;
  }

  return (
    <>
      <h3 className="fw-bold mb-4">Caisse</h3>

      <MDBRow className="g-4">
        {/* ----- À encaisser ----- */}
        <MDBCol lg="7">
          <MDBCard>
            <MDBCardBody>
              <h6 className="fw-bold mb-3">À encaisser ({aEncaisser.length})</h6>
              {aEncaisser.length === 0 ? (
                <p className="text-muted mb-0">Aucune commande à encaisser.</p>
              ) : (
                <MDBTable hover responsive align="middle">
                  <MDBTableHead>
                    <tr><th>N°</th><th>Table</th><th>Statut</th><th className="text-end">Total</th><th /></tr>
                  </MDBTableHead>
                  <MDBTableBody>
                    {aEncaisser.map((c) => (
                      <tr key={c.id}>
                        <td className="fw-semibold">{c.id}</td>
                        <td>{c.table_restaurant ? `Table ${c.table_restaurant.numero}` : 'À emporter'}</td>
                        <td><BadgeStatut statut={c.statut} /></td>
                        <td className="text-end fw-semibold">{formatDH(c.total)}</td>
                        <td className="text-end">
                          <MDBBtn size="sm" color="success" onClick={() => ouvrirPaiement(c)}>
                            <MDBIcon fas icon="cash-register" className="me-1" /> Encaisser
                          </MDBBtn>
                        </td>
                      </tr>
                    ))}
                  </MDBTableBody>
                </MDBTable>
              )}
            </MDBCardBody>
          </MDBCard>
        </MDBCol>

        {/* ----- Payées aujourd'hui ----- */}
        <MDBCol lg="5">
          <MDBCard>
            <MDBCardBody>
              <h6 className="fw-bold mb-3">Payées aujourd'hui ({payees.length})</h6>
              {payees.length === 0 ? (
                <p className="text-muted mb-0">Aucun paiement aujourd'hui.</p>
              ) : (
                payees.map((c) => (
                  <div key={c.id} className="d-flex justify-content-between align-items-center py-2 border-bottom">
                    <span>
                      n° {c.id} — {c.table_restaurant ? `Table ${c.table_restaurant.numero}` : 'À emporter'}
                    </span>
                    <MDBBtn size="sm" color="light" onClick={() => telechargerFacture(c.id)} title="Facture PDF">
                      <MDBIcon fas icon="file-pdf" className="text-danger" />
                    </MDBBtn>
                  </div>
                ))
              )}
            </MDBCardBody>
          </MDBCard>
        </MDBCol>
      </MDBRow>

      <FenetrePaiement
        key={cle}
        commande={commandeAPayer}
        onFermer={() => setCommandeAPayer(null)}
        onPaye={apresPaiement}
      />
    </>
  );
}