import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import {
  MDBBtn, MDBCard, MDBCardBody, MDBCol, MDBIcon, MDBRow, MDBSpinner,
} from 'mdb-react-ui-kit';
import toast from 'react-hot-toast';

import api, { appliquerErreursServeur, messageErreur } from '../../api/api';
import { schemaPanier } from '../../validation/schemas';
import PhotoSurvol from '../../composants/PhotoSurvol';

// Formate un nombre en dirhams : 45 -> "45,00 DH".
const formatDH = (v) => `${Number(v).toFixed(2).replace('.', ',')} DH`;

export default function PriseCommande() {
  const navigate = useNavigate();
  // useParams : paramètres de l'URL déclarés dans App.js (:id). Présent = mode ajout.
  const { id: idCommande } = useParams();
  // useSearchParams : paramètres après le "?" (?table=4).
  const [parametres] = useSearchParams();
  const idTable = parametres.get('table');
  // useLocation().state : données transmises par navigate(..., { state }).
  const { state } = useLocation();

  const modeAjout = Boolean(idCommande);
  const [categories, setCategories] = useState([]);
  const [articles, setArticles] = useState([]);
  // categorieActive : catégorie affichée à gauche (null = toutes).
  const [categorieActive, setCategorieActive] = useState(null);
  const [chargement, setChargement] = useState(true);

  const { control, register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: yupResolver(schemaPanier),
    mode: 'onChange',
    defaultValues: { lignes: [] },
  });
  // fields : lignes du panier ; chaque élément a un "id" interne pour key.
  const { fields, append, remove, update } = useFieldArray({ control, name: 'lignes' });
  // lignes : valeurs ACTUELLES (quantités modifiées), pour calculer le total en direct.
  const lignes = useWatch({ control, name: 'lignes' });

  // Chargement du menu : catégories + articles DISPONIBLES seulement.
  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/articles', { params: { disponibles: 1 } })])
      .then(([repCat, repArt]) => {
        setCategories(repCat.data);
        setArticles(repArt.data);
      })
      .catch((erreur) => toast.error(messageErreur(erreur)))
      .finally(() => setChargement(false));
  }, []);

  /*
   * articlesParId : { 4: {article 4}, 9: {article 9} } pour retrouver vite le nom
   * et le prix d'une ligne du panier. useMemo : recalculé seulement quand
   * "articles" change, pas à chaque frappe.
   */
  const articlesParId = useMemo(
    () => Object.fromEntries(articles.map((a) => [a.id, a])),
    [articles]
  );

  const articlesAffiches = categorieActive
    ? articles.filter((a) => a.categorie_id === categorieActive)
    : articles;

  /*
   * ajouterAuPanier() : clic sur un article du menu.
   * Déjà dans le panier -> quantité + 1 (au lieu d'une 2e ligne identique).
   * Sinon -> nouvelle ligne avec quantité 1.
   */
  const ajouterAuPanier = (article) => {
    const index = lignes.findIndex((l) => l.article_id === article.id);
    if (index >= 0) {
      const ligne = lignes[index];
      update(index, { ...ligne, quantite: Math.min(Number(ligne.quantite) + 1, 99) });
    } else {
      append({ article_id: article.id, quantite: 1, remarque: '' });
    }
  };

  // Total en direct : somme quantité × prix actuel de l'article.
  const total = lignes.reduce(
    (somme, l) => somme + (Number(l.quantite) || 0) * Number(articlesParId[l.article_id]?.prix || 0),
    0
  );

  const onSubmit = async (donnees) => {
    try {
      if (modeAjout) {
        await api.post(`/commandes/${idCommande}/articles`, { lignes: donnees.lignes });
        toast.success('Articles ajoutés.');
        navigate(`/serveur/commande/${idCommande}`);
      } else {
        const { data } = await api.post('/commandes', {
          type: idTable ? 'sur_place' : 'a_emporter',
          table_restaurant_id: idTable ? Number(idTable) : null,
          lignes: donnees.lignes,
        });
        toast.success(`Commande n° ${data.id} envoyée en cuisine.`);
        navigate(`/serveur/commande/${data.id}`);
      }
    } catch (erreur) {
      // 422 : ex. "lignes.0.article_id" (article devenu épuisé) -> sous la ligne.
      if (!appliquerErreursServeur(erreur, setError)) toast.error(messageErreur(erreur));
    }
  };

  // Titre selon le cas.
  let titre = 'Commande à emporter';
  if (modeAjout) titre = `Ajouter des articles — commande n° ${idCommande}`;
  else if (idTable) titre = `Nouvelle commande — Table ${state?.numero ?? ''}`;

  if (chargement) {
    return <div className="text-center py-5"><MDBSpinner role="status" /></div>;
  }

  return (
    <>
      <h3 className="fw-bold mb-4">{titre}</h3>

      <MDBRow className="g-4">
        {/* ===================== MENU (gauche) ===================== */}
        <MDBCol lg="7">
          {/* Boutons de catégorie. outline : bouton creux pour ceux non sélectionnés. */}
          <div className="d-flex flex-wrap gap-2 mb-3">
            <MDBBtn size="sm" rounded outline={categorieActive !== null} onClick={() => setCategorieActive(null)}>
              Tout
            </MDBBtn>
            {categories.map((c) => (
              <MDBBtn key={c.id} size="sm" rounded outline={categorieActive !== c.id} onClick={() => setCategorieActive(c.id)}>
                {c.nom}
              </MDBBtn>
            ))}
          </div>

          <MDBRow className="g-3">
            {articlesAffiches.map((a) => (
              <MDBCol size="6" md="4" key={a.id}>
                {/* carte-article : coins arrondis + overflow hidden (la photo suit l'arrondi)
                    + léger soulèvement au survol. Le clic sur la carte (photo comprise)
                    ajoute l'article au panier : l'aperçu en grand ne bloque pas le clic. */}
                <MDBCard className="h-100 shadow-1 carte-article" role="button" onClick={() => ajouterAuPanier(a)}>
                  {/* photo-carte : largeur de la carte, hauteur en 4/3, object-fit: cover.
                      Au survol : grande photo au centre de l'écran.
                      Sans photo : cadre gris de même taille, cartes toujours alignées. */}
                  <PhotoSurvol
                    src={a.image_url}
                    alt={a.nom}
                    className="photo-carte"
                    tailleIcone="2x"
                    legende={`${a.nom} — ${formatDH(a.prix)}`}
                    delai={400} // un peu plus long : la souris traverse souvent la grille
                  />
                  <MDBCardBody className="p-2 text-center">
                    <p className="fw-semibold small mb-1">{a.nom}</p>
                    <p className="text-primary small fw-bold mb-0">{formatDH(a.prix)}</p>
                  </MDBCardBody>
                </MDBCard>
              </MDBCol>
            ))}
          </MDBRow>
        </MDBCol>

        {/* ===================== PANIER (droite) ===================== */}
        <MDBCol lg="5">
          <MDBCard>
            <MDBCardBody>
              <h6 className="fw-bold mb-3"><MDBIcon fas icon="shopping-cart" className="me-2" />Panier</h6>

              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                {fields.length === 0 && <p className="text-muted small">Cliquez sur un article pour l'ajouter.</p>}

                {fields.map((champ, i) => {
                  // Erreurs de CETTE ligne (?. : undefined si pas d'erreur).
                  const err = errors.lignes?.[i];
                  const article = articlesParId[champ.article_id];
                  return (
                    // key={champ.id} : id interne de useFieldArray, stable même si
                    // on supprime une ligne au milieu (ne jamais utiliser i comme key ici).
                    <div key={champ.id} className="border-bottom py-2">
                      <div className="d-flex align-items-start gap-2">
                        {/* Petite photo de l'article, agrandie au survol. */}
                        <PhotoSurvol
                          src={article?.image_url}
                          alt={article?.nom}
                          className="photo-mini"
                          legende={article ? `${article.nom} — ${formatDH(article.prix)}` : undefined}
                        />
                        <div className="flex-grow-1">
                          <p className="fw-semibold mb-1">{article?.nom ?? `Article ${champ.article_id}`}</p>
                          <p className="small text-muted mb-1">{formatDH(article?.prix ?? 0)} / unité</p>
                        </div>
                        {/* register : relie un <input> HTML simple au formulaire.
                            Le nom "lignes.0.quantite" désigne la quantité de la 1re ligne. */}
                        <input
                          type="number"
                          min="1"
                          max="99"
                          className={`form-control form-control-sm ${err?.quantite ? 'is-invalid' : ''}`}
                          style={{ width: 70 }}
                          {...register(`lignes.${i}.quantite`)}
                        />
                        <MDBBtn color="link" size="sm" className="text-danger px-2" type="button" onClick={() => remove(i)}>
                          <MDBIcon fas icon="times" />
                        </MDBBtn>
                      </div>
                      <input
                        type="text"
                        placeholder="Remarque (ex. sans oignon)"
                        className={`form-control form-control-sm mt-1 ${err?.remarque ? 'is-invalid' : ''}`}
                        {...register(`lignes.${i}.remarque`)}
                      />
                      {/* Messages de validation de la ligne, en direct. */}
                      {['quantite', 'remarque', 'article_id'].map((c) =>
                        err?.[c] ? <div key={c} className="invalid-feedback d-block">{err[c].message}</div> : null
                      )}
                    </div>
                  );
                })}

                {/* Erreur sur le tableau entier (panier vide). */}
                {(errors.lignes?.message || errors.lignes?.root?.message) && (
                  <div className="invalid-feedback d-block mt-2">{errors.lignes.message || errors.lignes.root.message}</div>
                )}

                <div className="d-flex justify-content-between align-items-center mt-3">
                  <span className="fw-bold fs-5">Total : {formatDH(total)}</span>
                  <MDBBtn type="submit" disabled={isSubmitting}>
                    {isSubmitting && <MDBSpinner size="sm" role="status" tag="span" className="me-2" />}
                    {modeAjout ? 'Ajouter' : 'Envoyer en cuisine'}
                  </MDBBtn>
                </div>
              </form>
            </MDBCardBody>
          </MDBCard>

          <MDBBtn color="light" className="mt-3" onClick={() => navigate(-1)}>
            <MDBIcon fas icon="arrow-left" className="me-2" /> Retour
          </MDBBtn>
        </MDBCol>
      </MDBRow>
    </>
  );
}