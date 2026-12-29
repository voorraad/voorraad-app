// Welke tabbladen staan onderaan? Per tabblad apart (me.verborgenTabs). Oude instelling extraInTabs=false betekent: alle extra soorten verborgen.
import { EXTRA_TYPES } from './constants.js';
const EXTRA_IDS = EXTRA_TYPES.map(t => t.id);

export function tabAan(me, id) {
    if (EXTRA_IDS.includes(id) && me.extraInTabs === false) return false;
    return !(me.verborgenTabs || []).includes(id);
}
// Patch om één tabblad aan of uit te zetten. Zet je een extra soort aan terwijl de oude "alles uit"-instelling nog geldt,
// dan blijven de andere extra soorten verborgen.
export function tabPatch(me, id, aan) {
    let v = [...(me.verborgenTabs || [])];
    const patch = {};
    if (me.extraInTabs === false) { patch.extraInTabs = true; v = [...new Set([...v, ...EXTRA_IDS])]; }
    v = aan ? v.filter(x => x !== id) : [...new Set([...v, id])];
    patch.verborgenTabs = v;
    return patch;
}
