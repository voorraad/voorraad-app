import { t as T } from './i18n.js';
// Welke pushmeldingen wil iemand krijgen? Bewaard in users/{uid}.meldingen.
// Zelfde standaarden als op de server (server/index.js → STANDAARD).
export const MELDING_STANDAARD = { tijd: '', verlopen: true, bijna: true, lang: true, menu: true, lijst: false, lijstDag: 6, week: false, uitnodiging: true, bericht: true, wijziging: false, winkel: true, allergie: true, alleLocaties: false, locaties: [], activiteit: false, activiteitVan: [], mail: false, mailUur: '20:00' };

export const MELDING_SOORTEN = [
    { id: 'verlopen', groep: T("Elke dag"), icon: 'Alert', tone: 'text-red-600', label: T("Verlopen producten"), uitleg: T("Wat over de datum is. Tik op de melding voor de volledige lijst.") },
    { id: 'bijna', groep: T("Elke dag"), icon: 'Clock', tone: 'text-orange-600', label: T("Vervalt binnenkort"), uitleg: T("Wat binnen 3 dagen vervalt.") },
    { id: 'lang', groep: T("Elke dag"), icon: 'Snowflake', tone: 'text-sky-600', label: T("Lang ingevroren"), uitleg: T("Wat al meer dan 6 maanden in de vriezer ligt.") },
    { id: 'menu', groep: T("Elke dag"), icon: 'Utensils', tone: 'text-teal-600', label: T("Weekmenu"), uitleg: T("Wat er vandaag op het menu staat, en wat je moet ontdooien voor morgen.") },
    { id: 'lijst', groep: T("Elke week"), icon: 'Cart', tone: 'text-violet-600', label: T("Boodschappenlijst"), uitleg: T("Wat er op je lijstje staat, op de dag dat je winkelt.") },
    { id: 'week', groep: T("Elke week"), icon: 'Chart', tone: 'text-emerald-600', label: T("Weekoverzicht"), uitleg: T("Elke zondag: hoeveel je toevoegde, opat en weggooide.") },
    { id: 'wijziging', groep: T("Meteen"), icon: 'Edit', tone: 'text-stone-600', label: T("Wijzigingen in een locatie"), uitleg: T("Als iemand anders iets toevoegt, opmaakt, aanpast of verwijdert in alle locaties of in de locaties die je kiest.") },
    { id: 'winkel', groep: T("Meteen"), icon: 'Cart', tone: 'text-violet-600', label: T("Iemand is in de winkel"), uitleg: T("Als wie mee beheert laat weten dat hij of zij aan het winkelen is, zodat je nog iets op het lijstje kan zetten.") },
    { id: 'allergie', groep: T("Meteen"), icon: 'Alert', tone: 'text-red-600', label: T("Allergie-waarschuwing"), uitleg: T("Als iemand iets in de voorraad zet dat niet voor jou of je gezinsleden is, en als het menu van vandaag een allergeen bevat.") },
    { id: 'uitnodiging', groep: T("Meteen"), icon: 'Users', tone: 'text-indigo-600', label: T("Uitnodigingen"), uitleg: T("Als iemand je uitnodigt om samen een voorraad te beheren.") },
    { id: 'bericht', groep: T("Meteen"), icon: 'Message', tone: 'text-amber-600', label: T("Berichten"), uitleg: T("Berichten en belangrijke mededelingen van Voorraad.") },
    { id: 'mail', groep: T("Mail"), icon: 'Message', tone: 'text-sky-600', label: T("Dagrapport per mail"), uitleg: T("Elke avond een mail met wat er in je voorraad gebeurde (ook in gedeelde voorraden) en wat eerst op moet. Op een dag zonder nieuws krijg je niets.") },
    { id: 'activiteit', groep: T("Beheer"), alleenAdmin: true, icon: 'Log', tone: 'text-teal-700', label: T("Alles wat gebruikers doen"), uitleg: T("Elke wijziging: toegevoegd, opgegeten, weggegooid, aangepast, verplaatst, boodschappen, weekmenu, recepten, locaties, delen… Per gebruiker gebundeld per minuut.") },
];

export const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

export function meldingPrefs(me) {
    const p = { ...MELDING_STANDAARD, ...((me && me.meldingen) || {}) };
    // Oude schakelaar 'Dagelijkse melding' uit = de dagelijkse meldingen uit.
    if (me && me.notificationsEnabled === false && !me.meldingen) p.verlopen = p.bijna = p.lang = p.menu = false;
    return p;
}

// Deze meldingen kan enkel een beheerder uitzetten.
export const VERGRENDELD = ['bericht', 'uitnodiging'];

// Soorten testmeldingen (beheerpagina)
export const TEST_SOORTEN = [
    { id: 'test', label: T("Gewone testmelding"), icon: 'Bell' },
    { id: 'voorraad', label: T("Alles van vandaag (echte gegevens)"), icon: 'Zap' },
    ...MELDING_SOORTEN.filter(m => m.id !== 'mail').map(m => ({ id: m.id, label: m.label, icon: m.icon })),
    { id: 'mededeling', label: T("Belangrijke mededeling"), icon: 'Alert' },
    { id: 'dagrapport', label: T("Dagrapport per mail (nu)"), icon: 'Message' }
];
