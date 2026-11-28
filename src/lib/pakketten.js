// Pakketten (abonnementen): welke functies en hoeveel ruimte iemand krijgt.
// Definities staan in settings/pakketten { lijst: [...], standaard: id }; per gebruiker users/{uid}.pakket.
import { RIGHTS } from './constants.js';
import { t as T } from './i18n.js';

export const LIMIETEN = [
    { id: 'locaties', label: T("Locaties"), uitleg: T("vriezers, frigo's en kasten"), icon: 'Snowflake' },
    { id: 'producten', label: T("Producten"), uitleg: T("in de voorraad tegelijk"), icon: 'Box' },
    { id: 'delen', label: T("Mensen om mee te delen"), uitleg: T("samen beheren"), icon: 'Users' },
    { id: 'gezinsleden', label: T("Gezinsleden"), uitleg: T("namen op één account"), icon: 'User' }
];
// Extra's die geen 'recht' zijn maar wel in een pakket kunnen zitten
export const EXTRAS = [
    { id: 'meldingen', label: T("Meldingen op de gsm"), icon: 'Bell' },
    { id: 'mail', label: T("Dagrapport per mail"), icon: 'Message' }
];

// Ingebouwd pakket: alles, zonder limieten (voor wie nog geen pakket heeft, zodat er niets verandert)
export const ONBEPERKT = { id: 'onbeperkt', naam: 'Onbeperkt', kleur: 'teal', prijs: '', beschrijving: 'Alles inbegrepen, zonder limieten.', verborgen: [], limieten: {}, extras: { meldingen: true, mail: true }, ingebouwd: true };

export const VOORBEELDEN = [
    { id: 'gratis', naam: 'Gratis', kleur: 'gray', prijs: 'Gratis', beschrijving: 'Om te proberen: één vriezer of frigo bijhouden.',
        verborgen: ['weekmenu', 'recepten', 'stats', 'logboek', 'delen', 'fotos', 'etiketten', 'export', 'balans'],
        limieten: { locaties: 1, producten: 50, delen: 0, gezinsleden: 0 }, extras: { meldingen: false, mail: false } },
    { id: 'gezin', naam: 'Gezin', kleur: 'blue', prijs: '€ 2 / maand', beschrijving: 'Voor het hele gezin: delen, weekmenu, recepten en meldingen.',
        verborgen: ['etiketten', 'export'],
        limieten: { locaties: 6, producten: 500, delen: 4, gezinsleden: 6 }, extras: { meldingen: true, mail: false } },
    { id: 'plus', naam: 'Plus', kleur: 'purple', prijs: '€ 4 / maand', beschrijving: 'Alles, zonder limieten, met dagrapport per mail.',
        verborgen: [], limieten: {}, extras: { meldingen: true, mail: true } }
];

export const allePakketten = (doc) => [ONBEPERKT, ...((doc && doc.lijst) || [])];
export const standaardId = (doc) => (doc && doc.standaard) || 'onbeperkt';

// Welk pakket heeft deze gebruiker (users-document)? Verlopen = terug naar het standaardpakket.
export function pakketVan(user, doc) {
    const lijst = allePakketten(doc);
    const verlopen = user && user.pakketTot && String(user.pakketTot) < new Date().toISOString().slice(0, 10);
    const id = (user && user.pakket && !verlopen) ? user.pakket : standaardId(doc);
    const p = lijst.find(x => x.id === id) || lijst.find(x => x.id === standaardId(doc)) || ONBEPERKT;
    const basis = p.id === ONBEPERKT.id ? ONBEPERKT : { ...ONBEPERKT, beschrijving: '', prijs: '' };
    return { ...basis, ...p, limieten: { ...(p.limieten || {}) }, extras: { meldingen: true, mail: true, ...(p.extras || {}) }, verlopen: !!verlopen };
}

// Limiet: undefined/'' = onbeperkt
export const limiet = (pakket, id) => {
    const v = pakket && pakket.limieten ? pakket.limieten[id] : undefined;
    return v === undefined || v === null || v === '' ? Infinity : Number(v);
};
export const rechtLabel = (id) => (RIGHTS.find(r => r.id === id) || { label: id }).label;
