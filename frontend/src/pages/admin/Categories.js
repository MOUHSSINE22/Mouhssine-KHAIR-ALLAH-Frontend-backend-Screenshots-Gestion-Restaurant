import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { MDBBadge, MDBBtn, MDBIcon } from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { appliquerErreursServeur, messageErreur } from '../../api/api';
import { schemaCategorie } from '../../validation/schemas';
import FenetreFormulaire from '../../composants/FenetreFormulaire';
import TableauDonnees from '../../composants/TableauDonnees';
import ChampTexte from '../../composants/formulaire/ChampTexte';

/* ---------------- Fenêtre de formulaire (inchangée) ---------------- */
function FenetreCategorie({ ouvert, categorie, onFermer, onEnregistre }) {
  const creation = !categorie;

  const { control, handleSubmit, setError, formState: { isSubmitting } } = useForm({
    resolver: yupResolver(schemaCategorie),
    mode: 'onChange',
    defaultValues: { nom: categorie?.nom ?? '', ordre: categorie?.ordre ?? 0 },
  });

  const onSubmit = async (donnees) => {
    try {
      if (creation) {
        await api.post('/categories', donnees);
        toast.success('Catégorie créée.');
      } else {
        await api.put(`/categories/${categorie.id}`, donnees);
        toast.success('Catégorie modifiée.');
      }
      onEnregistre();
    } catch (erreur) {
      if (!appliquerErreursServeur(erreur, setError)) toast.error(messageErreur(erreur));
    }
  };

  return (
    <FenetreFormulaire ouvert={ouvert} onFermer={onFermer}
      titre={creation ? 'Nouvelle catégorie' : `Modifier ${categorie.nom}`}
      idFormulaire="form-categorie" enCours={isSubmitting}>
      <form id="form-categorie" onSubmit={handleSubmit(onSubmit)} noValidate>
        <ChampTexte nom="nom" control={control} label="Nom (ex. Boissons)" />
        <ChampTexte nom="ordre" control={control} label="Ordre d'affichage (0 = en premier)" type="number" min="0" />
      </form>
    </FenetreFormulaire>
  );
}

/* ---------------- Page ---------------- */
export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [fenetre, setFenetre] = useState({ ouvert: false, categorie: null, cle: 0 });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const { data } = await api.get('/categories');
      setCategories(data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const ouvrir = (categorie = null) => setFenetre({ ouvert: true, categorie, cle: Date.now() });
  const fermer = () => setFenetre((f) => ({ ...f, ouvert: false }));

  const supprimer = async (categorie) => {
    if (!window.confirm(`Supprimer la catégorie « ${categorie.nom} » ?`)) return;
    try {
      await api.delete(`/categories/${categorie.id}`);
      toast.success('Catégorie supprimée.');
      charger();
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    }
  };

  const colonnes = [
    // Ordre : tri numérique (1, 2, ..., 10) grâce à la comparaison de nombres du composant.
    { cle: 'ordre', titre: 'Ordre', rendu: (c) => <span className="badge badge-light text-dark">{c.ordre}</span> },
    { cle: 'nom', titre: 'Nom', filtre: 'texte', rendu: (c) => <span className="fw-semibold">{c.nom}</span> },
    {
      cle: 'articles_count',
      titre: "Nombre d'articles",
      align: 'end',
      rendu: (c) => <MDBBadge color={c.articles_count > 0 ? 'info' : 'light'} light pill className="px-3">{c.articles_count}</MDBBadge>,
    },
  ];

  return (
    <>
      <h3 className="fw-bold mb-4">Catégories</h3>

      <TableauDonnees
        titre="Rubriques du menu"
        donnees={categories}
        colonnes={colonnes}
        chargement={chargement}
        outils={<MDBBtn size="sm" onClick={() => ouvrir()}><MDBIcon fas icon="plus" className="me-2" /> Ajouter</MDBBtn>}
        actions={(c) => (
          <>
            <MDBBtn color="link" size="sm" onClick={() => ouvrir(c)} title="Modifier"><MDBIcon fas icon="pen" /></MDBBtn>
            <MDBBtn color="link" size="sm" className="text-danger" onClick={() => supprimer(c)}
              disabled={c.articles_count > 0} title={c.articles_count > 0 ? 'Contient des articles' : 'Supprimer'}>
              <MDBIcon fas icon="trash" />
            </MDBBtn>
          </>
        )}
      />

      <FenetreCategorie key={fenetre.cle} ouvert={fenetre.ouvert} categorie={fenetre.categorie}
        onFermer={fermer} onEnregistre={() => { fermer(); charger(); }} />
    </>
  );
}