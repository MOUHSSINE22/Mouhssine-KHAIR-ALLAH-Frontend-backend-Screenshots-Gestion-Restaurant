import { Controller } from 'react-hook-form';
import { MDBSwitch } from 'mdb-react-ui-kit';

/*
 * ChampInterrupteur : bouton oui/non (ex. "Compte actif", "Disponible").
 * La valeur dans le formulaire est un vrai booléen true/false.
 */
export default function ChampInterrupteur({ nom, control, label }) {
  return (
    <Controller
      name={nom}
      control={control}
      render={({ field }) => (
        <div className="mb-4">
          <MDBSwitch
            id={nom}
            label={label}
            // !! : transforme undefined en false.
            checked={!!field.value}
            // Pour un interrupteur, la valeur est dans e.target.checked
            // (et non e.target.value comme un champ texte).
            onChange={(e) => field.onChange(e.target.checked)}
          />
        </div>
      )}
    />
  );
}