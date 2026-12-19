import { useCallback, useEffect, useState } from 'react';
import {
  MDBBtn, MDBBtnGroup, MDBCard, MDBCardBody, MDBCol, MDBIcon, MDBRow, MDBSpinner,
} from 'mdb-react-ui-kit';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import api, { messageErreur } from '../../api/api';

// Palette commune à tous les graphiques (couleurs MDB).
const COULEURS = ['#3b71ca', '#14a44d', '#e4a11b', '#dc4c64', '#54b4d3', '#9fa6b2', '#6f42c1', '#fd7e14', '#20c997'];

// 1250.5 -> "1 250,50 DH"
const formatDH = (v) =>
  `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v) || 0)} DH`;
// 1250.5 -> "1 251" (sans décimales, pour les axes des graphiques)
const formatCourt = (v) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(v) || 0);

// Date JavaScript -> "AAAA-MM-JJ" (heure locale, pas UTC).
const versISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/*
 * periodeRapide() : calcule début et fin d'un bouton rapide.
 * new Date(annee, mois, 0) = DERNIER jour du mois précédent (jour 0 = la veille du 1er).
 */
function periodeRapide(cle) {
  const auj = new Date();
  const a = auj.getFullYear();
  const m = auj.getMonth();
  switch (cle) {
    case '7j': return { debut: versISO(new Date(a, m, auj.getDate() - 6)), fin: versISO(auj) };
    case '30j': return { debut: versISO(new Date(a, m, auj.getDate() - 29)), fin: versISO(auj) };
    case 'mois': return { debut: versISO(new Date(a, m, 1)), fin: versISO(auj) };
    case 'mois_dernier': return { debut: versISO(new Date(a, m - 1, 1)), fin: versISO(new Date(a, m, 0)) };
    case 'annee': return { debut: `${a}-01-01`, fin: versISO(auj) };
    case 'annee_derniere': return { debut: `${a - 1}-01-01`, fin: `${a - 1}-12-31` };
    case 'tout': return { debut: '2024-01-01', fin: versISO(auj) };
    default: return null;
  }
}

const BOUTONS = [
  ['7j', '7 jours'], ['30j', '30 jours'], ['mois', 'Ce mois'], ['mois_dernier', 'Mois dernier'],
  ['annee', 'Cette année'], ['annee_derniere', 'Année dernière'], ['tout', 'Tout'],
];

/*
 * libellePeriode() : "2026-03-15" -> "15/03" (par jour) ; "2026-03" -> "03/2026" (par mois).
 */
const libellePeriode = (p, regroupement) => {
  const morceaux = p.split('-');
  return regroupement === 'mois' ? `${morceaux[1]}/${morceaux[0]}` : `${morceaux[2]}/${morceaux[1]}`;
};

// Carte de chiffre en haut de page.
function CarteChiffre({ titre, valeur, icone, couleur, detail }) {
  return (
    <MDBCard className="h-100 shadow-1">
      <MDBCardBody className="d-flex align-items-center">
        <div className={`rounded-circle bg-${couleur} bg-opacity-10 p-3 me-3`}>
          <MDBIcon fas icon={icone} size="lg" className={`text-${couleur}`} />
        </div>
        <div>
          <p className="text-muted mb-1 small">{titre}</p>
          <h5 className="fw-bold mb-0">{valeur}</h5>
          {detail && <small className="text-muted">{detail}</small>}
        </div>
      </MDBCardBody>
    </MDBCard>
  );
}

// Cadre commun d'un graphique : carte + titre + hauteur fixe (obligatoire pour recharts).
function CarteGraphique({ titre, hauteur = 300, children }) {
  return (
    <MDBCard className="h-100 shadow-1">
      <MDBCardBody>
        <h6 className="fw-bold mb-3">{titre}</h6>
        <ResponsiveContainer width="100%" height={hauteur}>{children}</ResponsiveContainer>
      </MDBCardBody>
    </MDBCard>
  );
}

export default function TableauDeBord() {
  // choix : bouton rapide sélectionné, ou 'perso'.
  const [choix, setChoix] = useState('30j');
  // periode : dates envoyées à l'API.
  const [periode, setPeriode] = useState(periodeRapide('30j'));
  // perso : dates en cours de saisie (appliquées seulement au clic sur "Appliquer").
  const [perso, setPerso] = useState(periodeRapide('30j'));
  const [stats, setStats] = useState(null);
  const [chargement, setChargement] = useState(true);

  // Validation en direct de la période personnalisée.
  let erreurPerso = '';
  if (!perso.debut || !perso.fin) erreurPerso = 'Choisissez les deux dates.';
  else if (perso.debut > perso.fin) erreurPerso = 'La date de début doit être avant la date de fin.';
  // Comparaison de chaînes "AAAA-MM-JJ" : l'ordre alphabétique = l'ordre des dates.

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const { data } = await api.get('/statistiques/tableau-de-bord', { params: periode });
      setStats(data);
    } catch (erreur) {
      toast.error(messageErreur(erreur));
    } finally {
      setChargement(false);
    }
  }, [periode]);

  // Recharge à chaque changement de période.
  useEffect(() => { charger(); }, [charger]);

  const choisirRapide = (cle) => {
    const p = periodeRapide(cle);
    setChoix(cle);
    setPeriode(p);
    setPerso(p);
  };

  const appliquerPerso = () => {
    if (erreurPerso) return;
    setChoix('perso');
    setPeriode({ ...perso });
  };

  /*
   * Préparation des données pour recharts : nombres (Laravel renvoie parfois
   * des textes comme "2520.00") et libellés lisibles.
   */
  const evolution = (stats?.evolution ?? []).map((e) => ({
    periode: libellePeriode(e.periode, stats.periode.regroupement),
    chiffre: Number(e.chiffre),
    commandes: Number(e.commandes),
  }));
  const parCategorie = (stats?.par_categorie ?? []).map((c) => ({ nom: c.nom, valeur: Number(c.chiffre) }));
  const parMode = (stats?.par_mode ?? []).map((m) => ({
    nom: m.mode === 'especes' ? 'Espèces' : 'Carte', valeur: Number(m.chiffre),
  }));
  const parType = (stats?.par_type ?? []).map((t) => ({
    nom: t.type === 'sur_place' ? 'Sur place' : 'À emporter', valeur: Number(t.nombre),
  }));
  const parHeure = (stats?.par_heure ?? []).map((h) => ({ heure: `${h.heure}h`, nombre: Number(h.nombre) }));
  const topArticles = (stats?.top_articles ?? []).map((a) => ({ nom: a.nom, quantite: Number(a.quantite_vendue) }));
  const parServeur = (stats?.par_serveur ?? []).map((s) => ({
    serveur: s.serveur, chiffre: Number(s.chiffre), commandes: Number(s.nombre),
  }));

  // Pourcentage affiché sur les parts des camemberts ("34 %").
  const etiquettePourcent = ({ percent }) => `${Math.round(percent * 100)} %`;

  return (
    <>
      {/* ================= En-tête + sélecteur de période ================= */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h3 className="fw-bold mb-0">Tableau de bord</h3>
        <MDBBtn color="light" onClick={charger} disabled={chargement}>
          <MDBIcon fas icon="sync" spin={chargement} className="me-2" /> Actualiser
        </MDBBtn>
      </div>

      <MDBCard className="mb-4 shadow-1">
        <MDBCardBody className="d-flex flex-wrap align-items-end gap-3">
          {/* MDBBtnGroup : boutons collés ; celui choisi est plein, les autres creux (outline). */}
          <MDBBtnGroup className="flex-wrap">
            {BOUTONS.map(([cle, libelle]) => (
              <MDBBtn key={cle} size="sm" color="primary" outline={choix !== cle} onClick={() => choisirRapide(cle)}>
                {libelle}
              </MDBBtn>
            ))}
          </MDBBtnGroup>

          {/* Période personnalisée. */}
          <div className="d-flex flex-wrap align-items-end gap-2 ms-lg-auto">
            <div>
              <label className="form-label small mb-1" htmlFor="debut">Du</label>
              <input id="debut" type="date" className={`form-control form-control-sm ${erreurPerso ? 'is-invalid' : ''}`}
                value={perso.debut} onChange={(e) => setPerso({ ...perso, debut: e.target.value })} />
            </div>
            <div>
              <label className="form-label small mb-1" htmlFor="fin">Au</label>
              <input id="fin" type="date" className={`form-control form-control-sm ${erreurPerso ? 'is-invalid' : ''}`}
                value={perso.fin} onChange={(e) => setPerso({ ...perso, fin: e.target.value })} />
            </div>
            <MDBBtn size="sm" color={choix === 'perso' ? 'primary' : 'secondary'} onClick={appliquerPerso} disabled={!!erreurPerso}>
              Appliquer
            </MDBBtn>
          </div>
          {erreurPerso && <div className="invalid-feedback d-block w-100 text-lg-end">{erreurPerso}</div>}
        </MDBCardBody>
      </MDBCard>

      {!stats ? (
        <div className="text-center py-5"><MDBSpinner role="status" /></div>
      ) : (
        // opacity pendant le rechargement : on garde l'ancien affichage grisé.
        <div style={{ opacity: chargement ? 0.5 : 1, transition: 'opacity .2s' }}>
          <p className="text-muted small mb-3">
            Période du {stats.periode.debut.split('-').reverse().join('/')} au {stats.periode.fin.split('-').reverse().join('/')}
            {' · '}regroupement par {stats.periode.regroupement}
          </p>

          {/* ================= Cartes de chiffres ================= */}
          <MDBRow className="g-3 mb-4">
            <MDBCol md="6" xl="3">
              <CarteChiffre titre="Chiffre d'affaires" valeur={formatDH(stats.resume.chiffre_affaires)} icone="coins" couleur="success"
                detail={`Remises : ${formatDH(stats.resume.remises)}`} />
            </MDBCol>
            <MDBCol md="6" xl="3">
              <CarteChiffre titre="Commandes payées" valeur={formatCourt(stats.resume.commandes_payees)} icone="receipt" couleur="primary"
                detail={`${stats.resume.commandes_annulees} annulée(s)`} />
            </MDBCol>
            <MDBCol md="6" xl="3">
              <CarteChiffre titre="Panier moyen" valeur={formatDH(stats.resume.panier_moyen)} icone="shopping-basket" couleur="info" />
            </MDBCol>
            <MDBCol md="6" xl="3">
              <CarteChiffre titre="Tables occupées (maintenant)" valeur={`${stats.tables.occupees} / ${stats.tables.total}`}
                icone="chair" couleur="warning" detail={`${stats.tables.taux_occupation} % d'occupation`} />
            </MDBCol>
          </MDBRow>

          <MDBRow className="g-4">
            {/* ================= 1. Évolution : barres + courbe ================= */}
            <MDBCol xl="8">
              <CarteGraphique titre="Évolution du chiffre d'affaires et des commandes" hauteur={320}>
                <ComposedChart data={evolution}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="periode" tick={{ fontSize: 12 }} />
                  {/* Deux axes Y : à gauche les DH, à droite le nombre de commandes,
                      car les deux grandeurs n'ont pas la même échelle. */}
                  <YAxis yAxisId="dh" tickFormatter={formatCourt} tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="nb" orientation="right" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v, nom) => (nom === 'Chiffre (DH)' ? formatDH(v) : v)} />
                  <Legend />
                  <Bar yAxisId="nb" dataKey="commandes" name="Commandes" fill="#54b4d3" radius={[3, 3, 0, 0]} />
                  <Line yAxisId="dh" type="monotone" dataKey="chiffre" name="Chiffre (DH)" stroke="#14a44d" strokeWidth={2} dot={false} />
                </ComposedChart>
              </CarteGraphique>
            </MDBCol>

            {/* ================= 2. CA par catégorie : anneau ================= */}
            <MDBCol md="6" xl="4">
              <CarteGraphique titre="Chiffre d'affaires par catégorie" hauteur={320}>
                <PieChart>
                  {/* innerRadius > 0 : un anneau (donut) au lieu d'un disque plein. */}
                  <Pie data={parCategorie} dataKey="valeur" nameKey="nom" innerRadius="50%" outerRadius="80%" paddingAngle={2}>
                    {/* Cell : une couleur par part. */}
                    {parCategorie.map((c, i) => <Cell key={c.nom} fill={COULEURS[i % COULEURS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => formatDH(v)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </CarteGraphique>
            </MDBCol>

            {/* ================= 3. Modes de paiement ================= */}
            <MDBCol md="6" xl="4">
              <CarteGraphique titre="Modes de paiement" hauteur={260}>
                <PieChart>
                  <Pie data={parMode} dataKey="valeur" nameKey="nom" outerRadius="80%" label={etiquettePourcent}>
                    {parMode.map((m, i) => <Cell key={m.nom} fill={['#14a44d', '#3b71ca'][i % 2]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => formatDH(v)} />
                  <Legend />
                </PieChart>
              </CarteGraphique>
            </MDBCol>

            {/* ================= 4. Sur place / à emporter ================= */}
            <MDBCol md="6" xl="4">
              <CarteGraphique titre="Sur place / à emporter" hauteur={260}>
                <PieChart>
                  <Pie data={parType} dataKey="valeur" nameKey="nom" innerRadius="45%" outerRadius="80%" label={etiquettePourcent}>
                    {parType.map((t, i) => <Cell key={t.nom} fill={['#e4a11b', '#6f42c1'][i % 2]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => [`${v} commandes`, '']} />
                  <Legend />
                </PieChart>
              </CarteGraphique>
            </MDBCol>

            {/* ================= 5. Affluence par heure : aire ================= */}
            <MDBCol md="12" xl="4">
              <CarteGraphique titre="Affluence par heure" hauteur={260}>
                <AreaChart data={parHeure}>
                  {/* defs + linearGradient : remplissage dégradé sous la courbe. */}
                  <defs>
                    <linearGradient id="degradeHeure" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#dc4c64" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#dc4c64" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="heure" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => [v, 'Commandes']} />
                  <Area type="monotone" dataKey="nombre" stroke="#dc4c64" fill="url(#degradeHeure)" strokeWidth={2} />
                </AreaChart>
              </CarteGraphique>
            </MDBCol>

            {/* ================= 6. Top 10 articles : barres horizontales ================= */}
            <MDBCol xl="6">
              <CarteGraphique titre="Top 10 des articles vendus" hauteur={360}>
                {/* layout="vertical" : barres horizontales, pratique pour des noms longs. */}
                <BarChart data={topArticles} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="nom" width={170} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => [v, 'Quantité vendue']} />
                  <Bar dataKey="quantite" radius={[0, 4, 4, 0]}>
                    {topArticles.map((a, i) => <Cell key={a.nom} fill={COULEURS[i % COULEURS.length]} />)}
                  </Bar>
                </BarChart>
              </CarteGraphique>
            </MDBCol>

            {/* ================= 7. Performance des serveurs ================= */}
            <MDBCol xl="6">
              <CarteGraphique titre="Chiffre d'affaires par serveur" hauteur={360}>
                <BarChart data={parServeur}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="serveur" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={formatCourt} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v, nom) => (nom === 'Chiffre (DH)' ? formatDH(v) : v)} />
                  <Legend />
                  <Bar dataKey="chiffre" name="Chiffre (DH)" fill="#3b71ca" radius={[4, 4, 0, 0]} />
                </BarChart>
              </CarteGraphique>
            </MDBCol>
          </MDBRow>
        </div>
      )}
    </>
  );
}