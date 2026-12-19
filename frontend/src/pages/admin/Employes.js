import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { MDBBadge, MDBBtn, MDBIcon } from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { appliquerErreursServeur, messageErreur } from '../../api/api';
import { useAuth } from '../../context/ContexteAuth';
import { schemaEmploye } from '../../validation/schemas';
import FenetreFormulaire from '../../composants/FenetreFormulaire';
import TableauDonnees from '../../composants/TableauDonnees';
import ChampTexte from '../../composants/formulaire/ChampTexte';
import ChampSelect from '../../composants/formulaire/ChampSelect';
import ChampInterrupteur from '../../composants/formulaire/ChampInterrupteur';

const ROLES = [
  { valeur: 'admin', libelle: 'Administrateur' },
  { valeur: 'serveur', libelle: 'Serveur' },
  { valeur: 'cuisinier', libelle: 'Cuisinier' },
  { valeur: 'caissier', libelle: 'Caissier' },
];
// Couleur du badge et de l'avatar de chaque rôle.
const COULEUR_ROLE = { admin: 'danger', serveur: 'primary', cuisinier: 'warning', caissier: 'success' };
const FOND_AVATAR = { admin: '#dc4c64', serveur: '#3b71ca', cuisinier: '#e4a11b', caissier: '#14a44d' };
// Libellé lisible d'un rôle ("admin" -> "Administrateur").
const libelleRole = (role) => ROLES.find((r) => r.valeur === role)?.libelle ?? role;

// Initiales : "Youssef Benali" -> "YB".
const initiales = (nom) => nom.split(' ').filter(Boolean).slice(0, 2).map((m) => m[0].toUpperCase()).join('');

/* ---------------- Fenêtre de formulaire (inchangée) ---------------- */
function FenetreEmploye({ ouvert, employe, onFermer, onEnregistre }) {
  const creation = !employe;

  const { control, handleSubmit, setError, formState: { isSubmitting } } = useForm({
    resolver: yupResolver(schemaEmploye(creation)),
    mode: 'onChange',
    defaultValues: {
      name: employe?.name ?? '',
      email: employe?.email ?? '',
      mot_de_passe: '',
      role: employe?.role ?? '',
      est_actif: employe?.est_actif ?? true,
    },
  });

  const onSubmit = async (donnees) => {
    const corps = { ...donnees };
    if (!creation && !corps.mot_de_passe) delete corps.mot_de_passe;
    try {
      if (creation) {
        await api.post('/utilisateurs', corps);
        toast.success('Employé créé.');
      } else {
        await api.put(`/utilisateurs/${employe.id}`, corps);
        toast.success('Employé modifié.');
      }
      onEnregistre();
    } catch (erreur) {
      if (!appliquerErreursServeur(erreur, setError)) toast.error(messageErreur(erreur));
    }
  };

  return (
    <FenetreFormulaire ouvert={ouvert} onFermer={onFermer}
      titre={creation ? 'Nouvel employé' : `Modifier ${employe.name}`}
      idFormulaire="form-employe" enCours={isSubmitting}>
      <form id="form-employe" onSubmit={handleSubmit(onSubmit)} noValidate>
        <ChampTexte nom="name" control={control} label="Nom complet" />
        <ChampTexte nom="email" control={control} label="Email" type="email" />
        <ChampTexte nom="mot_de_passe" control={control} type="password"
          label={creation ? 'Mot de passe' : 'Nouveau mot de passe (vide = inchangé)'} />
        <ChampSelect nom="role" control={control} label="Rôle" options={ROLES} />
        <ChampInterrupteur nom="est_actif" control={control} label="Compte actif" />
      </form>
    </FenetreFormulaire>
  );
}

/* ---------------- Page ---------------- */
export default function Employes() {
  const { utilisateur } = useAuth();
  const [employes, setEmployes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [fenetre, setFenetre] = useState({ ouvert: false, employe: null, cle: 0 });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const { data } = await api.get('/utilisateurs');
      setEmployes(data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const ouvrir = (employe = null) => setFenetre({ ouvert: true, employe, cle: Date.now() });
  const fermer = () => setFenetre((f) => ({ ...f, ouvert: false }));

  const supprimer = async (employe) => {
    if (!window.confirm(`Supprimer ${employe.name} ? S'il a déjà travaillé, il sera seulement désactivé.`)) return;
    try {
      const { data } = await api.delete(`/utilisateurs/${employe.id}`);
      toast.success(data.message);
      charger();
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    }
  };

  /*
   * Description des colonnes pour TableauDonnees.
   * - valeur : texte utilisé pour chercher/filtrer/trier ;
   * - rendu  : ce qui est affiché dans la cellule.
   */
  const colonnes = [
    {
      cle: 'name',
      titre: 'Employé',
      filtre: 'texte',
      // Avatar avec initiales coloré selon le rôle + nom en gras.
      rendu: (e) => (
        <div className="d-flex align-items-center">
          <span className="avatar-initiales me-3" style={{ backgroundColor: FOND_AVATAR[e.role] }}>{initiales(e.name)}</span>
          <span className="fw-semibold">{e.name}</span>
        </div>
      ),
    },
    { cle: 'email', titre: 'Email', filtre: 'texte', rendu: (e) => <span className="text-muted">{e.email}</span> },
    {
      cle: 'role',
      titre: 'Rôle',
      filtre: 'select',
      options: ROLES,
      // Filtre, recherche et tri utilisent la valeur brute ("serveur") ; le badge affiche le libellé.
      rendu: (e) => <MDBBadge color={COULEUR_ROLE[e.role]} light>{libelleRole(e.role)}</MDBBadge>,
    },
    {
      cle: 'est_actif',
      titre: 'État',
      filtre: 'select',
      options: [{ valeur: 'Actif', libelle: 'Actif' }, { valeur: 'Désactivé', libelle: 'Désactivé' }],
      valeur: (e) => (e.est_actif ? 'Actif' : 'Désactivé'),
      rendu: (e) => (e.est_actif
        ? <MDBBadge color="success" pill>Actif</MDBBadge>
        : <MDBBadge color="secondary" pill>Désactivé</MDBBadge>),
    },
  ];

  return (
    <>
      <h3 className="fw-bold mb-4">Employés</h3>

      <TableauDonnees
        titre="Liste des employés"
        donnees={employes}
        colonnes={colonnes}
        chargement={chargement}
        outils={(
          <MDBBtn size="sm" onClick={() => ouvrir()}>
            <MDBIcon fas icon="plus" className="me-2" /> Ajouter
          </MDBBtn>
        )}
        actions={(e) => (
          <>
            <MDBBtn color="link" size="sm" onClick={() => ouvrir(e)} title="Modifier"><MDBIcon fas icon="pen" /></MDBBtn>
            {e.id !== utilisateur.id && (
              <MDBBtn color="link" size="sm" className="text-danger" onClick={() => supprimer(e)} title="Supprimer">
                <MDBIcon fas icon="trash" />
              </MDBBtn>
            )}
          </>
        )}
      />

      <FenetreEmploye key={fenetre.cle} ouvert={fenetre.ouvert} employe={fenetre.employe}
        onFermer={fermer} onEnregistre={() => { fermer(); charger(); }} />
    </>
  );
}