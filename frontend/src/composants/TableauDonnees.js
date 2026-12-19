import { useMemo, useState } from 'react';
import { MDBIcon } from 'mdb-react-ui-kit';

/*
 * normaliser() : texte en minuscules SANS accents, pour comparer "Café" et "cafe".
 * normalize('NFD') sépare chaque lettre de son accent (é -> e + accent),
 * puis la regex supprime les accents (caractères Unicode 0300 à 036f).
 */
const normaliser = (v) =>
  String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/* Nombre de lignes "squelette" affichées pendant le chargement. */
const LIGNES_SQUELETTE = 6;

/*
 * TableauDonnees : tableau réutilisable (recherche, filtres, tri, pagination).
 *
 * Les props sont IDENTIQUES à la version précédente : les pages Employés,
 * Catégories, Articles, Tables et Historique fonctionnent sans modification.
 *
 * Props :
 * - donnees    : tableau d'objets à afficher (ex. la liste des employés).
 * - colonnes   : description de chaque colonne :
 *     {
 *       cle:     'email',                     identifiant unique de la colonne
 *       titre:   'Email',                     texte de l'en-tête
 *       valeur:  (ligne) => ligne.email,      valeur utilisée pour chercher, filtrer, trier
 *                                             (par défaut : ligne[cle])
 *       rendu:   (ligne) => <b>...</b>,       affichage personnalisé (badge, image...)
 *       filtre:  'texte' | 'select' | false,  type de filtre de la colonne
 *       options: [{ valeur, libelle }],       choix du filtre select (sinon déduits des données)
 *       triable: false,                       pour désactiver le tri (par défaut : true)
 *       align:   'end',                       'end' = aligné à droite (montants)
 *     }
 * - actions    : (ligne) => JSX, boutons affichés dans une dernière colonne.
 * - chargement : true -> lignes squelette animées.
 * - titre      : titre affiché en haut à gauche.
 * - outils     : JSX ajouté à droite de la barre du haut (bouton "Ajouter"...).
 * - vide       : message quand il n'y a aucune donnée.
 */
export default function TableauDonnees({
  donnees, colonnes, actions, chargement = false, titre, outils, vide = 'Aucune donnée.',
}) {
  const [recherche, setRecherche] = useState('');
  // filtres : { cle_colonne: valeur_du_filtre }
  const [filtres, setFiltres] = useState({});
  // tri : { cle: 'nom', sens: 'asc' | 'desc' } ou null
  const [tri, setTri] = useState(null);
  const [page, setPage] = useState(1);
  const [parPage, setParPage] = useState(10);
  // La ligne des filtres est cachée par défaut : le tableau reste épuré.
  // Le bouton "Filtres" l'affiche ou la cache.
  const [filtresVisibles, setFiltresVisibles] = useState(false);

  // valeurDe() : valeur "brute" d'une cellule (pour chercher, filtrer, trier).
  const valeurDe = (col, ligne) => (col.valeur ? col.valeur(ligne) : ligne[col.cle]);

  // Le bouton "Filtres" n'apparaît que si au moins une colonne a un filtre.
  const aDesFiltres = colonnes.some((c) => c.filtre === 'texte' || c.filtre === 'select');

  /*
   * Options des filtres select : si la colonne n'en fournit pas, on prend les
   * valeurs distinctes présentes dans les données (new Set supprime les doublons).
   * useMemo : recalculé seulement quand les données changent.
   */
  const optionsFiltres = useMemo(() => {
    const resultat = {};
    colonnes.filter((c) => c.filtre === 'select').forEach((col) => {
      resultat[col.cle] = col.options
        ?? [...new Set(donnees.map((l) => valeurDe(col, l)).filter((v) => v !== null && v !== undefined && v !== ''))]
          .sort((a, b) => String(a).localeCompare(String(b), 'fr', { numeric: true }))
          .map((v) => ({ valeur: v, libelle: v }));
    });
    return resultat;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donnees, colonnes]);

  /*
   * ÉTAPE 1 - Recherche + filtres.
   * - recherche globale : au moins UNE colonne contient le texte tapé ;
   * - filtre texte      : la colonne CONTIENT le texte ;
   * - filtre select     : la colonne est ÉGALE à la valeur choisie.
   */
  const filtrees = useMemo(() => {
    const texte = normaliser(recherche);
    return donnees.filter((ligne) => {
      if (texte && !colonnes.some((col) => normaliser(valeurDe(col, ligne)).includes(texte))) {
        return false;
      }
      return colonnes.every((col) => {
        const filtre = filtres[col.cle];
        if (filtre === undefined || filtre === '') return true;
        const v = valeurDe(col, ligne);
        return col.filtre === 'select'
          ? String(v) === String(filtre)
          : normaliser(v).includes(normaliser(filtre));
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donnees, colonnes, recherche, filtres]);

  /*
   * ÉTAPE 2 - Tri. [...filtrees] : copie, car sort() modifie le tableau d'origine.
   * Nombres comparés comme des nombres (9 < 10), textes avec localeCompare('fr').
   * numeric: true : "Table 9" avant "Table 10".
   */
  const triees = useMemo(() => {
    if (!tri) return filtrees;
    const col = colonnes.find((c) => c.cle === tri.cle);
    const facteur = tri.sens === 'asc' ? 1 : -1;
    return [...filtrees].sort((a, b) => {
      const va = valeurDe(col, a);
      const vb = valeurDe(col, b);
      const na = Number(va);
      const nb = Number(vb);
      const sontNombres = va !== '' && vb !== '' && !Number.isNaN(na) && !Number.isNaN(nb);
      const comparaison = sontNombres
        ? na - nb
        : String(va ?? '').localeCompare(String(vb ?? ''), 'fr', { numeric: true });
      return comparaison * facteur;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtrees, tri, colonnes]);

  // ÉTAPE 3 - Pagination.
  const totalPages = Math.max(1, Math.ceil(triees.length / parPage));
  // Si la page courante n'existe plus (après un filtre), on revient à la dernière.
  const pageActuelle = Math.min(page, totalPages);
  const debut = (pageActuelle - 1) * parPage;
  const fin = Math.min(debut + parPage, triees.length);
  const lignesPage = triees.slice(debut, fin);

  // 5 numéros de pages autour de la page courante (pas 300 boutons pour 3000 commandes).
  const pagesVisibles = [];
  const premiere = Math.max(1, pageActuelle - 2);
  const derniere = Math.min(totalPages, premiere + 4);
  for (let p = Math.max(1, derniere - 4); p <= derniere; p += 1) pagesVisibles.push(p);

  // Nombre de filtres de colonnes remplis (affiché dans le bouton "Filtres").
  const nbFiltresActifs = Object.values(filtres).filter((v) => v !== '' && v !== undefined).length;
  const quelqueChoseActif = recherche !== '' || nbFiltresActifs > 0 || tri !== null;

  // Changer la recherche ou un filtre remet à la page 1.
  const changerRecherche = (v) => { setRecherche(v); setPage(1); };
  const changerFiltre = (cle, v) => { setFiltres((f) => ({ ...f, [cle]: v })); setPage(1); };
  const reinitialiser = () => { setRecherche(''); setFiltres({}); setTri(null); setPage(1); };

  // Clic sur un en-tête : aucun tri -> croissant -> décroissant -> aucun tri.
  const changerTri = (col) => {
    if (col.triable === false) return;
    setTri((t) => {
      if (!t || t.cle !== col.cle) return { cle: col.cle, sens: 'asc' };
      if (t.sens === 'asc') return { cle: col.cle, sens: 'desc' };
      return null;
    });
  };

  // Icône de tri à côté du titre de la colonne.
  const iconeTri = (col) => {
    if (col.triable === false) return null;
    if (!tri || tri.cle !== col.cle) return <MDBIcon fas icon="sort" className="ms-1 opacity-25" />;
    return <MDBIcon fas icon={tri.sens === 'asc' ? 'sort-up' : 'sort-down'} className="ms-1" />;
  };

  // Nombre total de colonnes (utile pour colSpan des lignes vides).
  const nbColonnes = colonnes.length + (actions ? 1 : 0);

  return (
    <div className="tableau-pro">
      {/* ===================== Barre du haut ===================== */}
      <div className="tp-entete">
        <div className="tp-titre">
          {titre && <h6>{titre}</h6>}
          {/* Nombre de lignes après recherche et filtres. */}
          <span className="tp-compteur">{chargement ? '…' : triees.length}</span>
        </div>

        <div className="tp-outils">
          {/* Recherche globale : onChange à chaque lettre = recherche en direct. */}
          <div className="tp-recherche">
            <MDBIcon fas icon="search" className="tp-recherche-icone" />
            <input
              type="text"
              placeholder="Rechercher..."
              value={recherche}
              onChange={(e) => changerRecherche(e.target.value)}
            />
            {recherche && (
              <button type="button" className="tp-effacer" onClick={() => changerRecherche('')} title="Effacer">
                <MDBIcon fas icon="times" />
              </button>
            )}
          </div>

          {/* Affiche / cache la ligne des filtres de colonnes. */}
          {aDesFiltres && (
            <button
              type="button"
              className={`tp-bouton ${filtresVisibles ? 'actif' : ''}`}
              onClick={() => setFiltresVisibles((v) => !v)}
            >
              <MDBIcon fas icon="filter" /> Filtres
              {nbFiltresActifs > 0 && <span className="tp-pastille">{nbFiltresActifs}</span>}
            </button>
          )}

          {/* Visible seulement quand une recherche, un filtre ou un tri est actif. */}
          {quelqueChoseActif && (
            <button type="button" className="tp-bouton tp-bouton-danger" onClick={reinitialiser}>
              <MDBIcon fas icon="undo" /> Réinitialiser
            </button>
          )}

          {outils}
        </div>
      </div>

      {/* ===================== Tableau ===================== */}
      <div className="tp-defilement">
        <table className="tp-table">
          <thead>
            {/* Ligne 1 : titres cliquables pour trier. */}
            <tr>
              {colonnes.map((col) => (
                <th
                  key={col.cle}
                  onClick={() => changerTri(col)}
                  className={[
                    col.align === 'end' ? 'text-end' : '',
                    col.triable === false ? '' : 'triable',
                    tri?.cle === col.cle ? 'trie' : '',
                  ].join(' ')}
                >
                  {col.titre}{iconeTri(col)}
                </th>
              ))}
              {actions && <th className="text-end">Actions</th>}
            </tr>

            {/* Ligne 2 : un filtre sous chaque colonne qui en a un (si affichée). */}
            {filtresVisibles && (
              <tr className="tp-ligne-filtres">
                {colonnes.map((col) => (
                  <th key={col.cle}>
                    {col.filtre === 'texte' && (
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Filtrer..."
                        value={filtres[col.cle] ?? ''}
                        onChange={(e) => changerFiltre(col.cle, e.target.value)}
                      />
                    )}
                    {col.filtre === 'select' && (
                      <select
                        className="form-select form-select-sm"
                        value={filtres[col.cle] ?? ''}
                        onChange={(e) => changerFiltre(col.cle, e.target.value)}
                      >
                        <option value="">Tous</option>
                        {(optionsFiltres[col.cle] || []).map((o) => (
                          <option key={String(o.valeur)} value={o.valeur}>{o.libelle}</option>
                        ))}
                      </select>
                    )}
                  </th>
                ))}
                {actions && <th />}
              </tr>
            )}
          </thead>

          <tbody>
            {chargement ? (
              // Squelette : des barres grises animées à la place des vraies lignes.
              // Array.from({ length: 6 }) crée un tableau de 6 cases à parcourir.
              Array.from({ length: LIGNES_SQUELETTE }).map((_, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <tr key={i}>
                  {Array.from({ length: nbColonnes }).map((__, j) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <td key={j}><span className="tp-squelette" style={{ width: `${50 + ((i + j) % 4) * 12}%` }} /></td>
                  ))}
                </tr>
              ))
            ) : lignesPage.length === 0 ? (
              <tr>
                {/* colSpan : la cellule s'étend sur toutes les colonnes. */}
                <td colSpan={nbColonnes} className="tp-vide">
                  <MDBIcon fas icon={donnees.length === 0 ? 'inbox' : 'search'} size="2x" className="d-block mb-2 opacity-50" />
                  {donnees.length === 0 ? vide : 'Aucun résultat pour cette recherche.'}
                </td>
              </tr>
            ) : (
              lignesPage.map((ligne) => (
                <tr key={ligne.id}>
                  {colonnes.map((col) => (
                    <td key={col.cle} className={col.align === 'end' ? 'text-end' : ''}>
                      {col.rendu ? col.rendu(ligne) : valeurDe(col, ligne)}
                    </td>
                  ))}
                  {actions && <td className="text-end text-nowrap">{actions(ligne)}</td>}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ===================== Pied : lignes par page + pagination ===================== */}
      {!chargement && (
        <div className="tp-pied">
          <div className="d-flex align-items-center gap-2">
            <span>Afficher</span>
            <select value={parPage} onChange={(e) => { setParPage(Number(e.target.value)); setPage(1); }}>
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span>lignes</span>
            <span className="ms-2 fw-semibold text-dark">
              {triees.length === 0 ? '0 résultat' : `${debut + 1}–${fin} sur ${triees.length}`}
            </span>
          </div>

          <nav className="tp-pagination" aria-label="Pagination">
            <button type="button" onClick={() => setPage(1)} disabled={pageActuelle === 1} title="Première page">
              <MDBIcon fas icon="angle-double-left" />
            </button>
            <button type="button" onClick={() => setPage(pageActuelle - 1)} disabled={pageActuelle === 1} title="Précédente">
              <MDBIcon fas icon="angle-left" />
            </button>
            {pagesVisibles.map((p) => (
              <button key={p} type="button" className={p === pageActuelle ? 'actif' : ''} onClick={() => setPage(p)}>
                {p}
              </button>
            ))}
            <button type="button" onClick={() => setPage(pageActuelle + 1)} disabled={pageActuelle === totalPages} title="Suivante">
              <MDBIcon fas icon="angle-right" />
            </button>
            <button type="button" onClick={() => setPage(totalPages)} disabled={pageActuelle === totalPages} title="Dernière page">
              <MDBIcon fas icon="angle-double-right" />
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}