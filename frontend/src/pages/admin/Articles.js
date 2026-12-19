import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { MDBBadge, MDBBtn, MDBIcon } from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { appliquerErreursServeur, messageErreur } from '../../api/api';
import { schemaArticle } from '../../validation/schemas';
import FenetreFormulaire from '../../composants/FenetreFormulaire';
import TableauDonnees from '../../composants/TableauDonnees';
import PhotoSurvol from '../../composants/PhotoSurvol';
import ChampTexte from '../../composants/formulaire/ChampTexte';
import ChampSelect from '../../composants/formulaire/ChampSelect';
import ChampInterrupteur from '../../composants/formulaire/ChampInterrupteur';

// Formate un nombre en dirhams : 45 -> "45,00 DH".
const formatDH = (v) => `${Number(v).toFixed(2).replace('.', ',')} DH`;

/* ---------------- Fenêtre de formulaire (création / modification) ---------------- */
function FenetreArticle({ ouvert, article, categories, onFermer, onEnregistre }) {
  // Pas d'article reçu = création ; sinon modification.
  const creation = !article;

  const { control, handleSubmit, setError, formState: { isSubmitting } } = useForm({
    resolver: yupResolver(schemaArticle),
    mode: 'onChange', // validation en temps réel à chaque frappe
    defaultValues: {
      categorie_id: article ? String(article.categorie_id) : '',
      nom: article?.nom ?? '',
      description: article?.description ?? '',
      prix: article?.prix ?? '',
      est_disponible: article?.est_disponible ?? true,
      image: null,
    },
  });

  // Fichier choisi dans le champ photo (null si aucun).
  const image = useWatch({ control, name: 'image' });
  // Aperçu affiché : photo actuelle de l'article, puis la nouvelle photo choisie.
  const [apercu, setApercu] = useState(article?.image_url ?? null);

  useEffect(() => {
    if (!image) return undefined;
    // createObjectURL : adresse temporaire pour afficher le fichier local avant l'envoi.
    const url = URL.createObjectURL(image);
    setApercu(url);
    // Nettoyage : libère la mémoire quand la photo change ou que la fenêtre se ferme.
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const onSubmit = async (donnees) => {
    // FormData : obligatoire pour envoyer un fichier (multipart/form-data).
    const formulaire = new FormData();
    formulaire.append('categorie_id', donnees.categorie_id);
    formulaire.append('nom', donnees.nom);
    formulaire.append('description', donnees.description ?? '');
    formulaire.append('prix', donnees.prix);
    formulaire.append('est_disponible', donnees.est_disponible ? '1' : '0');
    if (donnees.image) formulaire.append('image', donnees.image);

    try {
      if (creation) {
        await api.post('/articles', formulaire);
        toast.success('Article créé.');
      } else {
        // PHP ne lit pas les fichiers envoyés en PUT : on envoie en POST
        // avec _method=PUT, que Laravel traite comme un PUT.
        formulaire.append('_method', 'PUT');
        await api.post(`/articles/${article.id}`, formulaire);
        toast.success('Article modifié.');
      }
      onEnregistre();
    } catch (erreur) {
      if (!appliquerErreursServeur(erreur, setError)) toast.error(messageErreur(erreur));
    }
  };

  const optionsCategories = categories.map((c) => ({ valeur: String(c.id), libelle: c.nom }));

  return (
    <FenetreFormulaire
      ouvert={ouvert}
      onFermer={onFermer}
      titre={creation ? 'Nouvel article' : `Modifier ${article.nom}`}
      idFormulaire="form-article"
      enCours={isSubmitting}
    >
      <form id="form-article" onSubmit={handleSubmit(onSubmit)} noValidate>
        <ChampSelect nom="categorie_id" control={control} label="Catégorie" options={optionsCategories} />
        <ChampTexte nom="nom" control={control} label="Nom" />
        <ChampTexte nom="description" control={control} label="Description (facultatif)" textarea rows={3} />
        <ChampTexte nom="prix" control={control} label="Prix (DH)" type="number" step="0.01" min="0" />
        <ChampInterrupteur nom="est_disponible" control={control} label="Disponible à la vente" />
        <Controller
          name="image"
          control={control}
          render={({ field, fieldState }) => (
            <div className="mb-3">
              <label className="form-label" htmlFor="image">Photo (JPG, PNG, WEBP — 10 Mo max)</label>
              <input
                id="image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={`form-control ${fieldState.invalid ? 'is-invalid' : ''}`}
                onChange={(e) => field.onChange(e.target.files[0] ?? null)}
              />
              {fieldState.error && <div className="invalid-feedback d-block">{fieldState.error.message}</div>}
            </div>
          )}
        />
        {/* photo-apercu : cadre 4/3, l'aperçu a la même forme que dans le menu.
            Pas de PhotoSurvol ici : la fenêtre est déjà au premier plan. */}
        {apercu && <img src={apercu} alt="Aperçu" className="photo-apercu" />}
      </form>
    </FenetreFormulaire>
  );
}

/* ---------------- Page ---------------- */
export default function Articles() {
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [chargement, setChargement] = useState(true);
  // cle : change à chaque ouverture pour recréer le formulaire avec des valeurs neuves.
  const [fenetre, setFenetre] = useState({ ouvert: false, article: null, cle: 0 });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      // Articles et catégories en parallèle ; le filtrage par catégorie se fait dans le tableau.
      const [repArticles, repCategories] = await Promise.all([api.get('/articles'), api.get('/categories')]);
      setArticles(repArticles.data);
      setCategories(repCategories.data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const ouvrir = (article = null) => setFenetre({ ouvert: true, article, cle: Date.now() });
  const fermer = () => setFenetre((f) => ({ ...f, ouvert: false }));

  const supprimer = async (article) => {
    if (!window.confirm(`Supprimer « ${article.nom} » ?`)) return;
    try {
      await api.delete(`/articles/${article.id}`);
      toast.success('Article supprimé.');
      charger();
    } catch (erreur) {
      // 409 : article déjà commandé -> Laravel conseille de le rendre indisponible.
      toast.error(messageErreur(erreur));
    }
  };

  const colonnes = [
    {
      cle: 'image',
      titre: 'Photo',
      triable: false,
      // valeur vide : la photo n'intervient pas dans la recherche.
      valeur: () => '',
      // PhotoSurvol : petite photo 64x48 ; au survol, grande photo au centre
      // de l'écran avec le nom et le prix. Sans photo : cadre gris + icône.
      rendu: (a) => (
        <PhotoSurvol
          src={a.image_url}
          alt={a.nom}
          className="photo-mini"
          legende={`${a.nom} — ${formatDH(a.prix)}`}
        />
      ),
    },
    {
      cle: 'nom',
      titre: 'Article',
      filtre: 'texte',
      // Nom en gras + description en petit gris dessous.
      rendu: (a) => (
        <>
          <div className="fw-semibold text-dark">{a.nom}</div>
          {a.description && <small className="text-muted">{a.description}</small>}
        </>
      ),
    },
    {
      cle: 'categorie',
      titre: 'Catégorie',
      filtre: 'select',
      // Options du filtre = liste des catégories (dans l'ordre du menu).
      options: categories.map((c) => ({ valeur: c.nom, libelle: c.nom })),
      valeur: (a) => a.categorie?.nom ?? '',
      rendu: (a) => <MDBBadge color="info" light pill>{a.categorie?.nom}</MDBBadge>,
    },
    {
      cle: 'prix',
      titre: 'Prix',
      align: 'end',
      // valeur = nombre -> tri numérique (9 DH avant 120 DH).
      valeur: (a) => Number(a.prix),
      rendu: (a) => <span className="fw-semibold text-dark">{formatDH(a.prix)}</span>,
    },
    {
      cle: 'est_disponible',
      titre: 'Disponible',
      filtre: 'select',
      options: [{ valeur: 'Oui', libelle: 'Oui' }, { valeur: 'Épuisé', libelle: 'Épuisé' }],
      valeur: (a) => (a.est_disponible ? 'Oui' : 'Épuisé'),
      rendu: (a) => (a.est_disponible
        ? <MDBBadge color="success" light pill>Oui</MDBBadge>
        : <MDBBadge color="secondary" light pill>Épuisé</MDBBadge>),
    },
  ];

  return (
    <>
      <h3 className="fw-bold mb-4">Articles</h3>

      <TableauDonnees
        titre="Menu"
        donnees={articles}
        colonnes={colonnes}
        chargement={chargement}
        vide="Aucun article."
        outils={(
          <MDBBtn size="sm" rounded onClick={() => ouvrir()} disabled={categories.length === 0}>
            <MDBIcon fas icon="plus" className="me-2" /> Ajouter
          </MDBBtn>
        )}
        actions={(a) => (
          <>
            <MDBBtn color="link" size="sm" onClick={() => ouvrir(a)} title="Modifier"><MDBIcon fas icon="pen" /></MDBBtn>
            <MDBBtn color="link" size="sm" className="text-danger" onClick={() => supprimer(a)} title="Supprimer">
              <MDBIcon fas icon="trash" />
            </MDBBtn>
          </>
        )}
      />

      <FenetreArticle
        key={fenetre.cle}
        ouvert={fenetre.ouvert}
        article={fenetre.article}
        categories={categories}
        onFermer={fermer}
        onEnregistre={() => { fermer(); charger(); }}
      />
    </>
  );
}