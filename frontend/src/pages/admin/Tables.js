import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { MDBBtn, MDBCard, MDBCardBody, MDBCol, MDBIcon, MDBRow, MDBSpinner } from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { appliquerErreursServeur, messageErreur } from '../../api/api';
import { schemaTable } from '../../validation/schemas';
import FenetreFormulaire from '../../composants/FenetreFormulaire';
import TableauDonnees from '../../composants/TableauDonnees';
import ChampTexte from '../../composants/formulaire/ChampTexte';
import ChampSelect from '../../composants/formulaire/ChampSelect';
import BadgeStatut from '../../composants/BadgeStatut';

const COULEUR_PLAN = { libre: 'success', occupee: 'danger', addition: 'warning' };
const STATUTS = [
  { valeur: 'libre', libelle: 'Libre' },
  { valeur: 'occupee', libelle: 'Occupée' },
  { valeur: 'addition', libelle: 'Addition demandée' },
];

/* ---------------- Fenêtre de formulaire (inchangée) ---------------- */
function FenetreTable({ ouvert, table, onFermer, onEnregistre }) {
  const creation = !table;

  const { control, handleSubmit, setError, formState: { isSubmitting } } = useForm({
    resolver: yupResolver(schemaTable),
    mode: 'onChange',
    defaultValues: {
      numero: table?.numero ?? '',
      nb_places: table?.nb_places ?? 4,
      statut: table?.statut ?? 'libre',
    },
  });

  const onSubmit = async (donnees) => {
    try {
      if (creation) {
        const { statut, ...corps } = donnees;
        await api.post('/tables', corps);
        toast.success('Table créée.');
      } else {
        await api.put(`/tables/${table.id}`, donnees);
        toast.success('Table modifiée.');
      }
      onEnregistre();
    } catch (erreur) {
      if (!appliquerErreursServeur(erreur, setError)) toast.error(messageErreur(erreur));
    }
  };

  return (
    <FenetreFormulaire ouvert={ouvert} onFermer={onFermer}
      titre={creation ? 'Nouvelle table' : `Modifier la table ${table.numero}`}
      idFormulaire="form-table" enCours={isSubmitting}>
      <form id="form-table" onSubmit={handleSubmit(onSubmit)} noValidate>
        <ChampTexte nom="numero" control={control} label="Numéro" type="number" min="1" />
        <ChampTexte nom="nb_places" control={control} label="Nombre de places" type="number" min="1" max="50" />
        {!creation && <ChampSelect nom="statut" control={control} label="Statut" options={STATUTS} />}
      </form>
    </FenetreFormulaire>
  );
}

/* ---------------- Page ---------------- */
export default function Tables() {
  const [tables, setTables] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [fenetre, setFenetre] = useState({ ouvert: false, table: null, cle: 0 });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const { data } = await api.get('/tables');
      setTables(data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const ouvrir = (table = null) => setFenetre({ ouvert: true, table, cle: Date.now() });
  const fermer = () => setFenetre((f) => ({ ...f, ouvert: false }));

  const supprimer = async (table) => {
    if (!window.confirm(`Supprimer la table ${table.numero} ?`)) return;
    try {
      await api.delete(`/tables/${table.id}`);
      toast.success('Table supprimée.');
      charger();
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    }
  };

  const colonnes = [
    {
      cle: 'numero',
      titre: 'Table',
      filtre: 'texte',
      rendu: (t) => <span className="fw-semibold"><MDBIcon fas icon="chair" className="me-2 text-muted" />Table {t.numero}</span>,
    },
    { cle: 'nb_places', titre: 'Places', filtre: 'select' },
    {
      cle: 'statut',
      titre: 'Statut',
      filtre: 'select',
      options: STATUTS,
      rendu: (t) => <BadgeStatut statut={t.statut} />,
    },
    {
      cle: 'en_cours',
      titre: 'Commande en cours',
      align: 'end',
      // Total de la commande ouverte sur la table (renvoyée par /tables), sinon vide.
      valeur: (t) => (t.commandes?.[0] ? Number(t.commandes[0].total) : ''),
      rendu: (t) => (t.commandes?.[0]
        ? `n° ${t.commandes[0].id} — ${Number(t.commandes[0].total).toFixed(2)} DH`
        : <span className="text-muted">—</span>),
    },
  ];

  // Compteurs pour la légende du plan.
  const compter = (statut) => tables.filter((t) => t.statut === statut).length;

  return (
    <>
      <h3 className="fw-bold mb-4">Tables</h3>

      {/* ----- Plan de salle ----- */}
      <MDBCard className="mb-4 shadow-1">
        <MDBCardBody>
          <div className="d-flex flex-wrap gap-3 mb-3 small">
            <span><span className="badge bg-success me-1">&nbsp;</span>Libres : {compter('libre')}</span>
            <span><span className="badge bg-danger me-1">&nbsp;</span>Occupées : {compter('occupee')}</span>
            <span><span className="badge bg-warning me-1">&nbsp;</span>Addition : {compter('addition')}</span>
          </div>
          {chargement ? (
            <div className="text-center py-3"><MDBSpinner role="status" /></div>
          ) : (
            <MDBRow className="g-3">
              {tables.map((t) => (
                <MDBCol size="6" md="3" lg="2" key={t.id}>
                  <MDBCard border={COULEUR_PLAN[t.statut]} className="text-center h-100 border-2">
                    <MDBCardBody className="py-3">
                      <MDBIcon fas icon="chair" size="lg" className={`text-${COULEUR_PLAN[t.statut]} mb-2`} />
                      <h6 className="fw-bold mb-1">Table {t.numero}</h6>
                      <small className="text-muted">{t.nb_places} places</small>
                    </MDBCardBody>
                  </MDBCard>
                </MDBCol>
              ))}
            </MDBRow>
          )}
        </MDBCardBody>
      </MDBCard>

      {/* ----- Tableau de gestion ----- */}
      <TableauDonnees
        titre="Gestion des tables"
        donnees={tables}
        colonnes={colonnes}
        chargement={chargement}
        outils={<MDBBtn size="sm" onClick={() => ouvrir()}><MDBIcon fas icon="plus" className="me-2" /> Ajouter</MDBBtn>}
        actions={(t) => (
          <>
            <MDBBtn color="link" size="sm" onClick={() => ouvrir(t)} title="Modifier"><MDBIcon fas icon="pen" /></MDBBtn>
            <MDBBtn color="link" size="sm" className="text-danger" onClick={() => supprimer(t)} title="Supprimer">
              <MDBIcon fas icon="trash" />
            </MDBBtn>
          </>
        )}
      />

      <FenetreTable key={fenetre.cle} ouvert={fenetre.ouvert} table={fenetre.table}
        onFermer={fermer} onEnregistre={() => { fermer(); charger(); }} />
    </>
  );
}