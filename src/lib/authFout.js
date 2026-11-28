// Foutmeldingen van Firebase-inloggen in gewone taal
const FOUTEN = {
    'auth/invalid-credential': 'E-mailadres of wachtwoord klopt niet.',
    'auth/wrong-password': 'E-mailadres of wachtwoord klopt niet.',
    'auth/user-not-found': 'Er bestaat geen account met dit e-mailadres.',
    'auth/invalid-email': 'Dit is geen geldig e-mailadres.',
    'auth/email-already-in-use': 'Er bestaat al een account met dit e-mailadres. Log in, of kies "Wachtwoord vergeten".',
    'auth/weak-password': 'Kies een wachtwoord van minstens 8 tekens.',
    'auth/too-many-requests': 'Te veel pogingen. Wacht even en probeer opnieuw.',
    'auth/network-request-failed': 'Geen verbinding. Controleer je internet.',
    'auth/account-exists-with-different-credential': 'Dit e-mailadres hoort bij een account met een andere inlogmethode (bv. Google). Log daarmee in.',
    'auth/operation-not-allowed': 'Deze manier van inloggen staat nog niet aan. Vraag het aan de beheerder.',
    'auth/requires-recent-login': 'Log voor de veiligheid opnieuw in en probeer het dan nog eens.',
    'auth/popup-blocked': 'Het inlogvenster werd geblokkeerd. Sta pop-ups toe voor deze site.'
};
export const authFout = (e) => FOUTEN[e && e.code] || ('Er ging iets mis: ' + ((e && (e.message || e.code)) || e));
