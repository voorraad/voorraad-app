// Allergie-waarschuwingen op de server (menu-melding en meteen-melding). Zelfde woordenlijst als src/lib/allergie.js.
const normalize = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const ALLERGEEN_WOORDEN = {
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
const VERVANG = { bloemkool: 'kool', nootmuskaat: 'muskaat', notenmuskaat: 'muskaat', kokosmelk: 'kokos', havermelk: 'haver', rijstmelk: 'rijst', sojamelk: 'soja', amandelmelk: 'amandel', tomatenpasta: 'tomaat', currypasta: 'curry', kokosroom: 'kokos', 'noix de coco': 'coco', coconut: 'coco', 'lait de coco': 'coco' };
const schoon = (tekst) => { let t = ' ' + normalize(tekst).replace(/[^a-z0-9 ]/g, ' ') + ' '; for (const [a, b] of Object.entries(VERVANG)) t = t.split(normalize(a)).join(b); return t; };
const heeftWoord = (tekst, woord) => {
    const t = schoon(tekst), w = normalize(woord);
    return t.includes(' ' + w + ' ') || t.includes(' ' + w + 'en ') || t.includes(' ' + w + 's ') || (w.length > 4 && t.includes(w));
};
export function allergenenVanRecept(recept) {
    const uit = new Set(recept.allergenen || []);
    for (const ing of recept.ingredienten || []) for (const [id, woorden] of Object.entries(ALLERGEEN_WOORDEN)) if (woorden.some(w => heeftWoord(ing.naam || '', w))) uit.add(id);
    return [...uit];
}
// Iedereen die uit de voorraad van owner eet (owner.eters + hun gezinsleden), dubbele namen samen
export function mensenVanOwner(ownerDoc) {
    const per = new Map();
    const voeg = (naam, a, uid) => { if (!a || !a.length) return; const k = normalize(naam); const x = per.get(k) || { naam, allergieen: [], uid }; x.allergieen = [...new Set([...x.allergieen, ...a])]; per.set(k, x); };
    for (const [uid, e] of Object.entries((ownerDoc && ownerDoc.eters) || {})) { if (!e) continue; voeg(e.naam || 'Iemand', e.allergieen, uid); (e.gezin || []).forEach(g => voeg(g.naam, g.allergieen, uid)); }
    return [...per.values()];
}
export const NAMEN = {
    nl: { gluten: 'gluten', milk: 'melk', eggs: 'ei', nuts: 'noten', peanuts: "pinda's", soybeans: 'soja', fish: 'vis', crustaceans: 'schaaldieren', molluscs: 'weekdieren', celery: 'selder', mustard: 'mosterd', 'sesame-seeds': 'sesam', 'sulphur-dioxide-and-sulphites': 'sulfiet', lupin: 'lupine' },
    fr: { gluten: 'gluten', milk: 'lait', eggs: 'œuf', nuts: 'fruits à coque', peanuts: 'arachides', soybeans: 'soja', fish: 'poisson', crustaceans: 'crustacés', molluscs: 'mollusques', celery: 'céleri', mustard: 'moutarde', 'sesame-seeds': 'sésame', 'sulphur-dioxide-and-sulphites': 'sulfites', lupin: 'lupin' },
    en: { gluten: 'gluten', milk: 'milk', eggs: 'egg', nuts: 'nuts', peanuts: 'peanuts', soybeans: 'soy', fish: 'fish', crustaceans: 'crustaceans', molluscs: 'molluscs', celery: 'celery', mustard: 'mustard', 'sesame-seeds': 'sesame', 'sulphur-dioxide-and-sulphites': 'sulphites', lupin: 'lupin' }
};
