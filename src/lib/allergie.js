// Allergie-waarschuwingen: wie eet uit deze voorraad, en wat mag die niet?
// Wie: jij, de gezinsleden van de eigenaar, en elke gebruiker met toegang (owner.eters[uid], door die gebruiker zelf bijgehouden).
import { ingredientMatches, normalize } from './utils.js';
import { ALLERGEEN_BY_ID } from './constants.js';
import { t as T } from './i18n.js';

// Woorden in een ingrediënt die op een allergeen wijzen (NL, FR, EN). Dezelfde lijst staat in server/allergie.js.
export const ALLERGEEN_WOORDEN = {
    gluten: ['bloem', 'meel', 'tarwe', 'spelt', 'rogge', 'gerst', 'brood', 'pasta', 'spaghetti', 'macaroni', 'lasagne', 'penne', 'tagliatelle', 'noedel', 'couscous', 'bulgur', 'paneermeel', 'beschuit', 'bladerdeeg', 'pizzadeeg', 'wrap', 'tortilla', 'koek', 'farine', 'blé', 'pain', 'pâte', 'flour', 'wheat', 'bread', 'noodle', 'bier', 'bière', 'beer', 'seitan'],
    milk: ['melk', 'boter', 'room', 'kaas', 'yoghurt', 'mascarpone', 'mozzarella', 'parmezaan', 'ricotta', 'feta', 'kwark', 'platte kaas', 'crème fraîche', 'creme fraiche', 'karnemelk', 'lait', 'beurre', 'crème', 'fromage', 'milk', 'butter', 'cream', 'cheese', 'yogurt', 'ghee'],
    eggs: ['ei', 'eieren', 'eidooier', 'eiwit', 'mayonaise', 'mayo', 'œuf', 'oeuf', 'egg'],
    nuts: ['noot', 'noten', 'hazelnoot', 'walnoot', 'amandel', 'cashew', 'pecan', 'pistache', 'macadamia', 'paranoot', 'praliné', 'marsepein', 'frangipane', 'noisette', 'noix', 'amande', 'nut', 'almond', 'hazelnut'],
    peanuts: ['pinda', 'pindakaas', 'satésaus', 'satesaus', 'arachide', 'cacahuète', 'peanut'],
    soybeans: ['soja', 'sojasaus', 'tofu', 'tempeh', 'edamame', 'miso', 'soy'],
    fish: ['vis', 'zalm', 'tonijn', 'kabeljauw', 'koolvis', 'pangasius', 'tilapia', 'forel', 'makreel', 'haring', 'sardine', 'ansjovis', 'schol', 'tong', 'heek', 'vissaus', 'poisson', 'saumon', 'thon', 'cabillaud', 'fish', 'salmon', 'tuna', 'cod', 'anchovy'],
    crustaceans: ['garnaal', 'garnalen', 'scampi', 'kreeft', 'krab', 'langoustine', 'crevette', 'homard', 'crabe', 'shrimp', 'prawn', 'lobster', 'crab'],
    molluscs: ['mossel', 'oester', 'inktvis', 'calamares', 'sint-jakobsschelp', 'coquille', 'slak', 'moule', 'huître', 'calamar', 'mussel', 'oyster', 'squid', 'scallop'],
    celery: ['selder', 'selderij', 'knolselder', 'bleekselder', 'céleri', 'celery', 'celeriac'],
    mustard: ['mosterd', 'moutarde', 'mustard'],
    'sesame-seeds': ['sesam', 'tahin', 'tahini', 'sésame', 'sesame', 'hummus', 'houmous'],
    'sulphur-dioxide-and-sulphites': ['wijn', 'vin', 'wine', 'azijn', 'vinaigre', 'vinegar', 'rozijn', 'gedroogde abrikoos'],
    lupin: ['lupine', 'lupin']
};
// Woorden die op een allergeen lijken maar het niet zijn (bloemkool is geen bloem, kokosmelk geen melk)
const VERVANG = { bloemkool: 'kool', nootmuskaat: 'muskaat', notenmuskaat: 'muskaat', kokosmelk: 'kokos', havermelk: 'haver', rijstmelk: 'rijst', sojamelk: 'soja', amandelmelk: 'amandel', tomatenpasta: 'tomaat', currypasta: 'curry', kokosroom: 'kokos', 'noix de coco': 'coco', coconut: 'coco', 'lait de coco': 'coco' };
const schoon = (tekst) => { let t = ' ' + normalize(tekst).replace(/[^a-z0-9 ]/g, ' ') + ' '; for (const [a, b] of Object.entries(VERVANG)) t = t.split(normalize(a)).join(b); return t; };
export const heeftWoord = (tekst, woord) => {
    const t = schoon(tekst), w = normalize(woord);
    return t.includes(' ' + w + ' ') || t.includes(' ' + w + 'en ') || t.includes(' ' + w + 's ') || (w.length > 4 && t.includes(w));
};

// Welke allergenen zitten (waarschijnlijk) in dit recept? Zelf aangeduid + woorden + producten uit je voorraad.
export function allergenenVanRecept(recept, items = []) {
    const uit = new Set(recept.allergenen || []);
    for (const ing of recept.ingredienten || []) {
        const naam = ing.naam || '';
        if (!naam.trim()) continue;
        for (const [id, woorden] of Object.entries(ALLERGEEN_WOORDEN)) if (woorden.some(w => heeftWoord(naam, w))) uit.add(id);
        for (const it of items) if ((it.allergenen || []).length && ingredientMatches(it.naam, naam)) it.allergenen.forEach(a => uit.add(a));
    }
    return [...uit];
}

// Iedereen die uit deze voorraad eet: jij en je gezinsleden, en elke gebruiker met toegang met zijn gezinsleden.
// Dezelfde naam (bv. "Lies" bij twee ouders) telt één keer, met alle allergieën samen.
export function mensenVan({ me, uid, owner, gezinsleden = [] }) {
    const lijst = [{ id: uid, naam: T("Jij"), allergieen: (me && me.allergieen) || [], jij: true }];
    gezinsleden.forEach(g => lijst.push({ id: g.id, naam: g.naam, allergieen: g.allergieen || [], gezinslid: true }));
    const eters = (owner && owner.eters) || {};
    for (const [id, e] of Object.entries(eters)) {
        if (id === uid || !e) continue;
        lijst.push({ id, uid: id, naam: e.naam || T("Iemand"), allergieen: e.allergieen || [] });
        (e.gezin || []).forEach((g, i) => lijst.push({ id: id + '_' + i, naam: g.naam, allergieen: g.allergieen || [], gezinslid: true, via: id }));
    }
    const per = new Map();
    for (const m of lijst) {
        const k = m.jij ? '_jij' : normalize(m.naam);
        if (per.has(k)) { const x = per.get(k); x.allergieen = [...new Set([...x.allergieen, ...m.allergieen])]; if (m.uid) x.uid = m.uid; }
        else per.set(k, { ...m });
    }
    return [...per.values()].filter(m => m.allergieen.length);
}

// Wat deze gebruiker deelt met de voorraden waar hij bij kan (owner.eters[uid])
export function eterVan(me, user) {
    return {
        naam: (me.displayName || (user && user.displayName) || (user && user.email) || '').split(/[ @]/)[0],
        allergieen: me.allergieen || [],
        gezin: (me.gezinsleden || []).filter(g => (g.allergieen || []).length).map(g => ({ naam: g.naam, allergieen: g.allergieen }))
    };
}

// [{ naam, wat: ['nuts'] }] voor wie dit niet mag
export function conflictenVan(allergenen, mensen) {
    if (!allergenen || !allergenen.length) return [];
    return mensen.map(m => ({ ...m, wat: m.allergieen.filter(a => allergenen.includes(a)) })).filter(m => m.wat.length);
}

export const allergeenNaam = (a) => (ALLERGEEN_BY_ID[a] || { label: a }).label.toLowerCase();
export const conflictTekst = (c) => c.map(m => T("Niet voor {0} ({1})", m.naam, m.wat.map(allergeenNaam).join(', '))).join(' · ');
