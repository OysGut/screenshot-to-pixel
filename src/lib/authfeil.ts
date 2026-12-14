/** Oversetter feil fra innloggingstjenesten til norsk tekst brukeren kan handle på. */
export function norskAuthFeil(feil: { code?: string | undefined; message?: string }): string {
  switch (feil.code) {
    case "invalid_credentials":
      return "Feil e-postadresse eller passord.";
    case "email_not_confirmed":
      return "E-postadressen er ikke bekreftet ennå. Åpne lenken i e-posten du fikk ved registrering.";
    case "user_already_exists":
    case "email_exists":
      return "Det finnes allerede en bruker med denne e-postadressen. Velg «Logg inn».";
    case "weak_password":
      return "Passordet er for svakt. Bruk minst seks tegn.";
    case "email_address_invalid":
    case "validation_failed":
      return "E-postadressen er ikke gyldig.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "For mange forsøk på kort tid. Vent litt og prøv igjen.";
    case "signup_disabled":
      return "Registrering av nye brukere er slått av.";
    default:
      return "Noe gikk galt. Kontroller nettforbindelsen og prøv igjen.";
  }
}
