// Toevoegen met je stem: herkenning via de browser (Web Speech API) en een eenvoudige ontleding van de zin.
// "drie zakken erwten in lade 2" → { aantal: 3, eenheid: 'zak', naam: 'Erwten', ladeId, vriezerId }
// Werkt in het Nederlands, Frans en Engels.
import { normalize } from './utils.js';

export const spraakMogelijk = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);

// Eén zin opnemen. Geeft een Promise met de herkende tekst.
export function luister(lang) {
    return new Promise((resolve, reject) => {
        const R = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!R) return reject(new Error('geen-spraak'));
        const r = new R();
        r.lang = lang; r.interimResults = false; r.maxAlternatives = 1; r.continuous = false;
        let klaar = false;
        r.onresult = (e) => { klaar = true; resolve((e.results[0] && e.results[0][0] && e.results[0][0].transcript) || ''); };
        r.onerror = (e) => { if (!klaar) { klaar = true; reject(new Error(e.error || 'fout')); } };
        r.onend = () => { if (!klaar) { klaar = true; resolve(''); } };
        r.start();
        luister.stop = () => { try { r.stop(); } catch (e) { } };
    });
}

const GETALLEN = {
    een: 1, 'één': 1, eentje: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12, half: 0.5, halve: 0.5, anderhalf: 1.5, anderhalve: 1.5,
    un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, demi: 0.5, demie: 0.5,
    a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12
};
// Gesproken eenheid → eenheid in de app
const EENHEDEN = [
    [/^(zak|zakken|zakje|zakjes|sachet|sachets|sac|sacs|bag|bags)$/, 'zak'],
    [/^(doos|dozen|doosje|doosjes|boite|boites|box|boxes)$/, 'doos'],
    [/^(pot|potten|potje|potjes|bocal|bocaux|jar|jars)$/, 'pot'],
    [/^(fles|flessen|flesje|flesjes|bouteille|bouteilles|bottle|bottles)$/, 'fles'],
    [/^(blik|blikken|blikje|blikjes|conserve|conserves|canette|canettes|can|cans|tin|tins)$/, 'blik'],
    [/^(pak|pakken|pakje|pakjes|paquet|paquets|pack|packs|packet|packets)$/, 'pak'],
    [/^(portie|porties|portion|portions|serving|servings)$/, 'portie'],
    [/^(bakje|bakjes|barquette|barquettes|tub|tubs)$/, 'bakje'],
    [/^(kilo|kilos|kg|kilogram|kilogramme|kilogrammes|kilograms)$/, 'kilo'],
    [/^(gram|grammen|g|gramme|grammes|grams)$/, 'gram'],
    [/^(liter|liters|l|litre|litres)$/, 'liter'],
    [/^(stuk|stuks|piece|pieces|pièce|pièces)$/, 'stuks']
];
const VULWOORDEN = new Set(['de', 'het', 'van', 'met', 'des', 'du', 'la', 'le', 'les', 'of', 'the', 'some', 'wat', 'nog', 'er', 'erbij', 'zet', 'leg', 'voeg', 'toe', 'mets', 'ajoute', 'put', 'add']);
// Locatiewoorden → type
const TYPE_WOORD = [
    [/(diepvries|vriezer|congelateur|freezer)/, 'vriezer'],
    [/(frigo|koelkast|ijskast|refrigerateur|fridge)/, 'frig'],
    [/(kast|voorraadkast|stock|armoire|placard|pantry|cupboard)/, 'voorraad']
];

const hoofdletter = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

export function ontleed(zin, { lades = [], vriezers = [] } = {}) {
    const tekst = String(zin || '').trim();
    const out = { naam: '', aantal: 1, eenheid: '' };
    if (!tekst) return out;
    // Plaats afsplitsen: "… in lade 2" / "… dans le tiroir 2" / "… in the drawer 2" / "… op de bovenste plank"
    let wat = tekst, waar = '';
    const m = /^(.*)\s(?:in|dans|op|sur|into|on)\s(.+)$/i.exec(tekst); // laatste "in …" telt
    if (m) { wat = m[1]; waar = m[2]; }
    // Woorden van het 'wat'-deel
    let woorden = wat.split(/\s+/).filter(Boolean);
    while (woorden.length && VULWOORDEN.has(normalize(woorden[0]))) woorden.shift();
    // Aantal
    if (woorden.length) {
        const w = normalize(woorden[0]).replace(',', '.');
        if (/^\d+([.]\d+)?$/.test(w)) { out.aantal = parseFloat(w); woorden.shift(); }
        else if (GETALLEN[w] !== undefined && woorden.length > 1) { out.aantal = GETALLEN[w]; woorden.shift(); }
    }
    // Eenheid
    if (woorden.length > 1) {
        const w = normalize(woorden[0]);
        const e = EENHEDEN.find(([re]) => re.test(w));
        if (e) { out.eenheid = e[1]; woorden.shift(); }
    }
    while (woorden.length && VULWOORDEN.has(normalize(woorden[0]))) woorden.shift();
    out.naam = hoofdletter(woorden.join(' ').trim());
    // Plaats zoeken: eerst een lade of plank, dan een locatie, dan een soort.
    if (waar) {
        const nw = normalize(waar).replace(/^(de|het|le|la|les|the)\s+/, '');
        const getal = (/(\d+)/.exec(nw) || [])[1];
        const ladeMatch = lades.find(l => normalize(l.naam) === nw)
            || lades.find(l => getal && new RegExp('(^|\\D)' + getal + '(\\D|$)').test(l.naam) && /(lade|plank|schap|tiroir|etagere|drawer|shelf)/.test(nw))
            || lades.find(l => nw.length > 3 && normalize(l.naam).includes(nw));
        if (ladeMatch) { out.ladeId = ladeMatch.id; out.vriezerId = ladeMatch.vriezerId; }
        const locMatch = !out.vriezerId && (vriezers.find(v => normalize(v.naam) === nw) || vriezers.find(v => nw.length > 3 && (normalize(v.naam).includes(nw) || nw.includes(normalize(v.naam)))));
        if (locMatch) out.vriezerId = locMatch.id;
        if (!out.vriezerId) { const t = TYPE_WOORD.find(([re]) => re.test(nw)); if (t) out.type = t[1]; }
    }
    return out;
}
