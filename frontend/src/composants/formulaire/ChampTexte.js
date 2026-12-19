import { Controller } from 'react-hook-form';
import { MDBInput } from 'mdb-react-ui-kit';

/*
 * ChampTexte : champ de saisie MDB (texte, email, mot de passe, nombre)
 * relié à react-hook-form, avec validation affichée en direct.
 *
 * Props :
 * - nom     : nom du champ, identique à celui attendu par l'API Laravel
 *             (ex. "mot_de_passe") pour que les erreurs 422 tombent au bon endroit.
 * - control : objet fourni par useForm() dans la page.
 * - label   : texte affiché dans le champ (style Material, il remonte au clic).
 * - ...autres : toute autre prop est transmise à MDBInput (type, step, textarea...).
 */
export default function ChampTexte({ nom, control, label, ...autres }) {
  return (
    <Controller
      name={nom}
      control={control}
      render={({ field, fieldState }) => {
        // On retire "ref" de field : MDBInput gère sa propre référence et React
        // afficherait un avertissement si on la lui passait.
        const { ref, value, ...champ } = field;

        // Rouge si la règle n'est pas respectée ; vert si l'utilisateur a
        // modifié le champ et qu'il est correct ; rien tant qu'il n'y a pas touché.
        let classe = '';
        if (fieldState.invalid) classe = 'is-invalid';
        else if (fieldState.isDirty) classe = 'is-valid';

        return (
          <div className="mb-4">
            <MDBInput
              {...champ}
              // ?? '' : un champ React doit toujours avoir une valeur texte,
              // jamais null/undefined (sinon avertissement "uncontrolled").
              value={value ?? ''}
              label={label}
              className={classe}
              {...autres}
            />
            {/* d-block : force l'affichage du message (Bootstrap le cache sinon). */}
            {fieldState.error && (
              <div className="invalid-feedback d-block">{fieldState.error.message}</div>
            )}
          </div>
        );
      }}
    />
  );
}