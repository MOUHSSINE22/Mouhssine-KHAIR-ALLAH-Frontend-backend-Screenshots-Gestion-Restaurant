import { Controller } from 'react-hook-form';

/*
 * ChampSelect : liste déroulante reliée à react-hook-form.
 * - options : tableau [{ valeur: 'admin', libelle: 'Administrateur' }, ...]
 * - vide    : texte de la première option vide ("Choisir...") ; elle oblige
 *             l'utilisateur à faire un choix conscient.
 */
export default function ChampSelect({ nom, control, label, options, vide = 'Choisir...' }) {
  return (
    <Controller
      name={nom}
      control={control}
      render={({ field, fieldState }) => {
        const { ref, value, ...champ } = field;
        let classe = 'form-select';
        if (fieldState.invalid) classe += ' is-invalid';
        else if (fieldState.isDirty) classe += ' is-valid';

        return (
          <div className="mb-4">
            {/* htmlFor relie le label au select : un clic sur le texte ouvre la liste. */}
            <label className="form-label" htmlFor={nom}>{label}</label>
            <select id={nom} {...champ} value={value ?? ''} className={classe}>
              <option value="">{vide}</option>
              {options.map((o) => (
                // key : React en a besoin pour suivre chaque élément d'une liste.
                <option key={o.valeur} value={o.valeur}>{o.libelle}</option>
              ))}
            </select>
            {fieldState.error && (
              <div className="invalid-feedback d-block">{fieldState.error.message}</div>
            )}
          </div>
        );
      }}
    />
  );
}