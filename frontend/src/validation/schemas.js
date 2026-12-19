import * as yup from 'yup';

/*
 * schemas.js : règles de validation (yup) de TOUS les formulaires de l'application.
 * Les limites sont les mêmes que dans les contrôleurs Laravel : un formulaire
 * accepté ici est accepté par l'API. Les messages sont en français et
 * s'affichent sous les champs pendant la frappe (mode 'onChange').
 */

/*
 * versNombre : un champ vide ("") devient undefined au lieu de NaN.
 * Sans ça, un champ nombre vide afficherait "doit être un nombre" au lieu
 * de "obligatoire". Utilisé avec .transform() sur les champs numériques.
 */
const versNombre = (valeur, valeurOriginale) => (valeurOriginale === '' ? undefined : valeur);

// Les 4 rôles possibles : mêmes valeurs que l'enum de la colonne users.role.
const ROLES = ['admin', 'serveur', 'cuisinier', 'caissier'];

// =====================================================================
//                               PARTIE 1
// =====================================================================

// ---------------- Connexion ----------------
export const schemaConnexion = yup.object({
  // trim() : enlève les espaces au début et à la fin (copier-coller).
  email: yup.string().trim().required('L\'email est obligatoire.').email('Email invalide.'),
  mot_de_passe: yup.string().required('Le mot de passe est obligatoire.'),
});

/*
 * ---------------- Employé ----------------
 * Fonction et non objet : à la création le mot de passe est obligatoire,
 * à la modification il est facultatif (vide = on ne le change pas).
 * Utilisation : yupResolver(schemaEmploye(true)) pour créer, (false) pour modifier.
 */
export const schemaEmploye = (creation) =>
  yup.object({
    name: yup.string().trim().required('Le nom est obligatoire.').max(100, '100 caractères maximum.'),
    email: yup.string().trim().required('L\'email est obligatoire.').email('Email invalide.').max(150, '150 caractères maximum.'),
    mot_de_passe: creation
      ? yup.string().required('Le mot de passe est obligatoire.').min(6, '6 caractères minimum.')
      // Modification : vide accepté, sinon 6 caractères minimum.
      // test() : règle personnalisée -> (nom, message, fonction qui renvoie true si valide).
      : yup.string().test('longueur', '6 caractères minimum.', (v) => !v || v.length >= 6),
    // oneOf : la valeur doit être exactement l'un des 4 rôles.
    role: yup.string().required('Choisissez un rôle.').oneOf(ROLES, 'Rôle invalide.'),
    est_actif: yup.boolean(),
  });

// ---------------- Catégorie ----------------
export const schemaCategorie = yup.object({
  nom: yup.string().trim().required('Le nom est obligatoire.').max(100, '100 caractères maximum.'),
  // nullable : champ vide accepté (Laravel met alors 0 par défaut).
  ordre: yup.number().transform(versNombre).typeError('Doit être un nombre.')
    .integer('Nombre entier uniquement.').min(0, 'Minimum 0.').nullable(),
});

// ---------------- Table ----------------
export const schemaTable = yup.object({
  numero: yup.number().transform(versNombre).typeError('Doit être un nombre.')
    .required('Le numéro est obligatoire.').integer('Nombre entier uniquement.').min(1, 'Minimum 1.'),
  // max 50 : même limite que la règle between:1,50 de TableControleur.
  nb_places: yup.number().transform(versNombre).typeError('Doit être un nombre.')
    .required('Le nombre de places est obligatoire.').integer('Nombre entier uniquement.')
    .min(1, 'Minimum 1 place.').max(50, 'Maximum 50 places.'),
});

// ---------------- Article ----------------
const TAILLE_MAX = 10 * 1024 * 1024; // 10 Mo, comme upload_max_filesize et la règle Laravel
const TYPES_IMAGE = ['image/jpeg', 'image/png', 'image/webp'];

export const schemaArticle = yup.object({
  // string : la liste déroulante renvoie l'id en texte ("3").
  categorie_id: yup.string().required('Choisissez une catégorie.'),
  nom: yup.string().trim().required('Le nom est obligatoire.').max(150, '150 caractères maximum.'),
  description: yup.string().max(1000, '1000 caractères maximum.'),
  // max 999999.99 : limite de la colonne decimal(8, 2).
  prix: yup.number().transform(versNombre).typeError('Doit être un nombre (ex. 45.50).')
    .required('Le prix est obligatoire.').min(0, 'Le prix ne peut pas être négatif.')
    .max(999999.99, 'Prix trop élevé.'),
  est_disponible: yup.boolean(),
  // image : un objet File, ou rien (null = on garde la photo actuelle).
  // mixed() : type quelconque, car yup n'a pas de type \"fichier\".
  image: yup.mixed()
    .test('type', 'Formats acceptés : JPG, PNG, WEBP.', (f) => !f || TYPES_IMAGE.includes(f.type))
    .test('taille', 'Photo trop lourde (10 Mo maximum).', (f) => !f || f.size <= TAILLE_MAX),
});

// =====================================================================
//                               PARTIE 2
// =====================================================================

/*
 * ---------------- Panier (prise de commande) ----------------
 * lignes : tableau d'articles choisis. Chaque ligne a sa propre validation,
 * affichée en direct sous la ligne concernée.
 * Mêmes limites que CommandeControleur : quantité 1 à 99, remarque 255 caractères.
 */
export const schemaPanier = yup.object({
  lignes: yup
    .array()
    // of() : règles appliquées à CHAQUE élément du tableau.
    .of(
      yup.object({
        article_id: yup.number().required(),
        quantite: yup.number().transform(versNombre).typeError('Nombre.')
          .required('Quantité obligatoire.').integer('Entier.').min(1, 'Minimum 1.').max(99, 'Maximum 99.'),
        remarque: yup.string().max(255, '255 caractères maximum.'),
      })
    )
    // min(1) : on refuse d'envoyer un panier vide.
    .min(1, 'Ajoutez au moins un article.'),
});

/*
 * ---------------- Paiement (caisse) ----------------
 * mode   : obligatoire, espèces ou carte (mêmes valeurs que l'enum paiements.mode).
 * remise : pourcentage entre 0 et 100, facultatif (vide = 0).
 */
export const schemaPaiement = yup.object({
  mode: yup.string().required('Choisissez le mode de paiement.').oneOf(['especes', 'carte'], 'Mode invalide.'),
  remise: yup.number().transform(versNombre).typeError('Doit être un nombre.')
    .min(0, 'Minimum 0 %.').max(100, 'Maximum 100 %.').nullable(),
});