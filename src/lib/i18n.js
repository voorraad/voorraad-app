// Meertalig: Nederlands (standaard), Frans en Engels.
// De Nederlandse tekst is zelf de sleutel: t('Opslaan') → 'Enregistrer' in het Frans.
// Ontbreekt een vertaling, dan blijft de Nederlandse tekst staan. {0}, {1}… worden ingevuld met de extra argumenten.
import FR from './i18n/fr.js';
import EN from './i18n/en.js';

export const TALEN = [
    { id: 'nl', naam: 'Nederlands', vlag: '🇧🇪' },
    { id: 'fr', naam: 'Français', vlag: '🇫🇷' },
    { id: 'en', naam: 'English', vlag: '🇬🇧' }
];
const CATALOGUS = { fr: FR, en: EN };
const SLEUTEL = 'voorraad_taal';

function eersteTaal() {
    try { const s = localStorage.getItem(SLEUTEL); if (s && TALEN.some(x => x.id === s)) return s; } catch (e) { }
    // Vanaf de website (?taal=fr): enkel als er op dit toestel nog geen keuze is.
    try { const q = new URLSearchParams(location.search).get('taal'); if (q && TALEN.some(x => x.id === q)) return q; } catch (e) { }
    const n = ((navigator.languages && navigator.languages[0]) || navigator.language || 'nl').slice(0, 2).toLowerCase();
    return n === 'fr' ? 'fr' : n === 'en' ? 'en' : 'nl';
}
export const taal = eersteTaal();
document.documentElement.lang = taal;

export function t(s, ...args) {
    let out = (taal !== 'nl' && CATALOGUS[taal] && CATALOGUS[taal][s]) || s;
    // 'kort:…' = korte versie van een woord (bv. voor tabbladen); zonder vertaling gewoon het woord zelf.
    if (out.startsWith('kort:')) out = t(out.slice(5));
    if (args.length) out = out.replace(/\{(\d+)\}/g, (m, i) => (args[i] === undefined || args[i] === null ? '' : String(args[i])));
    return out;
}

// Datums en getallen in de juiste taal
export const locale = () => ({ nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' })[taal] || 'nl-BE';

// Andere taal kiezen: bewaren en de app opnieuw laden (zo zijn ook alle vaste lijsten meteen vertaald)
export function kiesTaal(id) {
    try { localStorage.setItem(SLEUTEL, id); } catch (e) { }
    location.reload();
}
// Taal uit het profiel (ander toestel) overnemen
export function syncTaal(id) {
    if (!id || id === taal || !TALEN.some(x => x.id === id)) return;
    try { if (localStorage.getItem(SLEUTEL) === id) return; } catch (e) { }
    kiesTaal(id);
}
