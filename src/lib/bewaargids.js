import { t as T } from './i18n.js';
// Bewaargids: richtwaarden voor thuis. vriezer = maanden (0 = niet invriezen), frigo = dagen, kast = tekst.
// zoek = extra zoekwoorden (ook in het Frans en Engels), zodat de gids ook producten herkent.
const G = (naam, emoji, zoek, vriezer, frigo, kast, tip) => ({ naam, emoji, zoek, vriezer, frigo, kast, tip });

export const BEWAARGIDS = [
    G(T("Gehakt"), '🥩', 'gehakt hache mince minced', 3, '1–2', null, T("Ontdooi in de frigo, nooit op het aanrecht. Ontdooid gehakt niet opnieuw invriezen.")),
    G(T("Kip"), '🍗', 'kip kippenfilet poulet chicken', 9, '1–2', null, T("Rauwe kip altijd in de frigo ontdooien en goed doorbakken.")),
    G(T("Rundvlees (stuk)"), '🥩', 'rund steak biefstuk boeuf beef', 9, '3–5', null, T("Goed verpakt, zonder lucht, blijft het het langst lekker.")),
    G(T("Varkensvlees"), '🥓', 'varken kotelet porc pork', 6, '3–5', null, null),
    G(T("Worst"), '🌭', 'worst saucisse sausage', 2, '1–2', null, null),
    G(T("Vis"), '🐟', 'vis zalm kabeljauw poisson saumon fish salmon', 3, '1', null, T("Vette vis (zalm) korter invriezen dan magere vis.")),
    G(T("Garnalen"), '🦐', 'garnaal scampi crevette shrimp prawn', 3, '1–2', null, null),
    G(T("Brood"), '🍞', 'brood pistolet pain bread', 3, null, T("2–3 dagen in een broodzak"), T("Invriezen in sneden: dan neem je wat je nodig hebt. Rechtstreeks in de broodrooster.")),
    G(T("Soep"), '🍲', 'soep potage soupe soup', 3, '3–4', null, T("Laat afkoelen voor je ze invriest, en laat wat ruimte in het potje.")),
    G(T("Saus (bv. bolognese)"), '🥫', 'saus bolognese sauce', 3, '3–4', null, null),
    G(T("Restjes (gekookt)"), '🥡', 'restje restjes reste restes leftovers', 3, '2–3', null, T("Binnen 2 uur na het koken in de frigo of vriezer.")),
    G(T("Gekookte rijst"), '🍚', 'rijst riz rice', 1, '1–2', null, T("Snel laten afkoelen en goed opwarmen tot het dampt.")),
    G(T("Gekookte pasta"), '🍝', 'pasta pates spaghetti', 2, '3–4', null, null),
    G(T("Groenten (geblancheerd)"), '🥦', 'groenten broccoli bloemkool erwten boontjes legumes vegetables', 12, '3–7', null, T("Eerst 2 à 3 minuten blancheren, dan houden ze kleur en smaak.")),
    G(T("Sla"), '🥬', 'sla salade lettuce', 0, '3–5', null, T("Niet invriezen: sla wordt slap en waterig.")),
    G(T("Tomaten"), '🍅', 'tomaat tomate tomato', 6, '5–7', T("Liefst buiten de frigo, dan smaken ze beter"), T("Ingevroren enkel nog goed voor saus of soep.")),
    G(T("Aardappelen (rauw)"), '🥔', 'aardappel patat pomme de terre potato', 0, null, T("Weken, koel en donker"), T("Rauw niet invriezen. Friet of puree wel (3 maanden).")),
    G(T("Fruit (bessen)"), '🫐', 'fruit bessen aardbei framboos baies fraise berries strawberry', 12, '2–4', null, T("Los op een plaat invriezen, daarna in een zak: dan plakken ze niet.")),
    G(T("Banaan"), '🍌', 'banaan banane banana', 6, null, T("3–5 dagen"), T("Gepeld invriezen: ideaal voor smoothies of bananenbrood.")),
    G(T("Melk"), '🥛', 'melk lait milk', 3, T("3–4 na openen"), null, T("Na ontdooien even schudden. Halfvolle melk vriest beter dan volle.")),
    G(T("Moedermelk"), '🍼', 'moedermelk lait maternel breast milk', 6, '4', null, T("Ontdooi in de frigo en gebruik binnen 24 uur. Niet opnieuw invriezen.")),
    G(T("Yoghurt"), '🥣', 'yoghurt yaourt yogurt', 2, T("tot de datum"), null, null),
    G(T("Kaas (hard)"), '🧀', 'kaas gouda emmental fromage cheese', 6, '21–28', null, T("Geraspt invriezen werkt het best.")),
    G(T("Kaas (zacht)"), '🧀', 'brie camembert mozzarella', 0, '7', null, T("Zachte kaas wordt kruimelig in de vriezer.")),
    G(T("Boter"), '🧈', 'boter beurre butter', 9, '30', null, null),
    G(T("Eieren"), '🥚', 'ei eieren oeuf oeufs egg eggs', 12, '21–28', null, T("Niet in de schaal invriezen: losgeklopt in een bakje wel.")),
    G(T("Kruiden (vers)"), '🌿', 'kruiden peterselie basilicum herbes herbs', 6, '5–7', null, T("Fijngehakt in een ijsblokjesvorm met wat olie of water.")),
    G(T("Pizza"), '🍕', 'pizza', 3, '3–4', null, null),
    G(T("IJs"), '🍦', 'ijs glace ice cream', 2, null, null, T("Na openen druk je best plasticfolie op het ijs tegen ijskristallen.")),
    G(T("Gebak en cake"), '🍰', 'cake taart gebak gateau', 3, '3–5', null, null),
    G(T("Pasta (droog)"), '🍝', 'pasta droog pates seches dry', 0, null, T("1–2 jaar, droog en afgesloten"), null),
    G(T("Rijst (droog)"), '🍚', 'rijst droog riz sec dry rice', 0, null, T("1–2 jaar, droog en afgesloten"), null),
    G(T("Meel en bloem"), '🌾', 'bloem meel farine flour', 0, null, T("6–12 maanden"), T("Afgesloten bewaren tegen meelmotten.")),
    G(T("Blikken"), '🥫', 'blik conserve can tin', 0, '3–4 ' + T("na openen, niet in het blik"), T("Jaren, tot de datum"), null),
    G(T("Medicijnen"), '💊', 'medicijn medicament medicine', 0, null, T("Droog en koel, niet in de badkamer"), T("Na de vervaldatum binnenbrengen bij de apotheek.")),
    G(T("Wijn (geopend)"), '🍷', 'wijn vin wine', 0, '3–5', T("Ongeopend liggend, koel en donker"), null)
];

// Bewaartip voor een product: gids op naam of zoekwoorden.
import { normalize } from './utils.js';
export function bewaarInfo(naam) {
    const n = normalize(naam);
    if (!n) return null;
    return BEWAARGIDS.find(g => n.includes(normalize(g.naam).split(' (')[0]))
        || BEWAARGIDS.find(g => g.zoek.split(' ').some(w => w.length > 2 && new RegExp('(^|\\s)' + w).test(n)))
        || null;
}
