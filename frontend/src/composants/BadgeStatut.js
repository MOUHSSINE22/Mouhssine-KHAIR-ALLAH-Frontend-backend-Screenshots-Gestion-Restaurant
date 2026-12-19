import { MDBBadge } from 'mdb-react-ui-kit';

/*
 * Correspondance statut -> couleur MDB + texte lisible.
 * Couvre les statuts des commandes et des tables, avec les mêmes valeurs
 * que les enum de la base de données.
 */
const STATUTS = {
  en_attente: { couleur: 'warning', libelle: 'En attente' },
  en_preparation: { couleur: 'info', libelle: 'En préparation' },
  prete: { couleur: 'primary', libelle: 'Prête' },
  servie: { couleur: 'secondary', libelle: 'Servie' },
  payee: { couleur: 'success', libelle: 'Payée' },
  annulee: { couleur: 'dark', libelle: 'Annulée' },
  libre: { couleur: 'success', libelle: 'Libre' },
  occupee: { couleur: 'danger', libelle: 'Occupée' },
  addition: { couleur: 'warning', libelle: 'Addition' },
};

// pill : pastille arrondie. Statut inconnu : gris avec la valeur brute.
export default function BadgeStatut({ statut }) {
  const s = STATUTS[statut] || { couleur: 'light', libelle: statut };
  return <MDBBadge pill color={s.couleur}>{s.libelle}</MDBBadge>;
}