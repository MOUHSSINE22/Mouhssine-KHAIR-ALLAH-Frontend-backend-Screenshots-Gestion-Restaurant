import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MDBIcon } from 'mdb-react-ui-kit';

/*
 * PhotoSurvol : photo d'article qui s'affiche en GRAND au milieu de l'écran
 * quand on pose la souris dessus, et disparaît quand on retire la souris.
 *
 * Pourquoi un composant ?
 *  - Le même effet sert dans la table admin, les cartes du menu et le panier.
 *  - Le cas "pas de photo" (cadre gris + icône) est géré une seule fois.
 *
 * Props :
 *  - src        : URL de la photo (article.image_url). Vide -> cadre de remplacement.
 *  - alt        : texte alternatif (nom de l'article), pour l'accessibilité.
 *  - className  : taille de la petite photo ("photo-mini" ou "photo-carte").
 *  - legende    : texte affiché sous la grande photo (ex. "Harira — 25,00 DH").
 *  - tailleIcone: taille de l'icône du cadre vide (ex. "2x" pour les cartes).
 *  - delai      : attente en millisecondes avant d'afficher la grande photo.
 *                 Évite un "clignotement" quand la souris traverse
 *                 rapidement plusieurs photos sans s'y arrêter.
 */
export default function PhotoSurvol({
  src, alt, className = '', legende, tailleIcone, delai = 250,
}) {
  // visible : true quand la grande photo est affichée.
  const [visible, setVisible] = useState(false);

  // minuteur : référence du setTimeout en cours. useRef garde la valeur entre
  // deux rendus SANS provoquer de nouveau rendu (contrairement à useState).
  const minuteur = useRef(null);

  // Nettoyage : si le composant disparaît (changement de page du tableau...)
  // pendant l'attente, on annule le minuteur pour ne pas modifier un composant
  // qui n'existe plus.
  useEffect(() => () => clearTimeout(minuteur.current), []);

  // Pas de photo : cadre gris de la même taille, sans effet de survol.
  // (Placé APRÈS les hooks : React exige que les hooks soient toujours appelés
  // dans le même ordre, donc jamais après un "return" conditionnel.)
  if (!src) {
    return (
      <div className={`${className} photo-vide`} title={alt}>
        <MDBIcon fas icon="utensils" size={tailleIcone} />
      </div>
    );
  }

  // Souris sur la photo : on lance l'attente, puis on affiche.
  const entrer = () => {
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => setVisible(true), delai);
  };

  // Souris hors de la photo : on annule l'attente et on cache tout de suite.
  const sortir = () => {
    clearTimeout(minuteur.current);
    setVisible(false);
  };

  return (
    <>
      {/* Petite photo : photo-zoomable ajoute le curseur loupe et un léger agrandissement. */}
      <img
        src={src}
        alt={alt}
        className={`${className} photo-zoomable`}
        loading="lazy"
        onMouseEnter={entrer}
        onMouseLeave={sortir}
      />

      {/*
       * createPortal : affiche la grande photo directement dans <body>, en dehors
       * du tableau ou de la carte. Sans cela, elle serait coupée par les zones
       * "overflow: hidden" (coins arrondis du tableau, carte du menu...).
       *
       * Le fond a "pointer-events: none" (voir index.css) : il ne capte pas la
       * souris, donc la petite photo reste "survolée" et rien ne clignote.
       */}
      {visible && createPortal(
        <div className="apercu-photo-fond">
          <figure className="apercu-photo">
            <img src={src} alt={alt} />
            {legende && <figcaption>{legende}</figcaption>}
          </figure>
        </div>,
        document.body
      )}
    </>
  );
}