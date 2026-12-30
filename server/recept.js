// Recept van een receptensite overnemen: leest het schema.org-recept (JSON-LD) uit de pagina.
// Veiligheid: enkel http(s) op poort 80/443, en nooit naar adressen in je eigen netwerk (geen 192.168.x.x, localhost…),
// zodat niemand via deze server je thuisnetwerk kan bereiken. Dat wordt gecontroleerd bij elke DNS-opzoeking en elke doorverwijzing.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';

const MAX_BYTES = 3 * 1024 * 1024;

function privaat(ip) {
    if (net.isIPv4(ip)) {
        const [a, b] = ip.split('.').map(Number);
        return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
            || (a === 100 && b >= 64 && b <= 127) || a >= 224;
    }
    const x = ip.toLowerCase();
    if (x.startsWith('::ffff:')) return privaat(x.slice(7));
    return x === '::1' || x === '::' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe80');
}
// DNS-opzoeking die privé-adressen weigert (ook bij DNS-rebinding, want de verbinding gebruikt precies dit adres).
// Node 20+ vraagt soms alle adressen tegelijk (opts.all) en verwacht dan een lijst terug.
function veiligeLookup(host, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    if (typeof opts === 'number') opts = { family: opts };
    dns.lookup(host, { ...opts, all: true }, (err, lijst) => {
        if (err) return cb(err);
        const ok = (lijst || []).filter(a => !privaat(a.address));
        if (!ok.length || ok.length !== lijst.length) return cb(new Error('Dit adres is niet toegelaten'));
        if (opts.all) return cb(null, ok);
        cb(null, ok[0].address, ok[0].family);
    });
}

function haal(url, sprongen = 0) {
    return new Promise((resolve, reject) => {
        let u;
        try { u = new URL(url); } catch (e) { return reject(new Error('Ongeldige link')); }
        if (!/^https?:$/.test(u.protocol)) return reject(new Error('Enkel http- of https-links'));
        if (u.port && !['80', '443'].includes(u.port)) return reject(new Error('Deze poort is niet toegelaten'));
        if (net.isIP(u.hostname) && privaat(u.hostname)) return reject(new Error('Dit adres is niet toegelaten'));
        const mod = u.protocol === 'https:' ? https : http;
        const req = mod.get(u, { lookup: veiligeLookup, timeout: 10000, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VoorraadRecept/1.0)', 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'nl,fr;q=0.8,en;q=0.6' } }, (res) => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                res.resume();
                if (sprongen >= 4) return reject(new Error('Te veel doorverwijzingen'));
                return resolve(haal(new URL(res.headers.location, u).href, sprongen + 1));
            }
            if (res.statusCode !== 200) { res.resume(); return reject(new Error('De site gaf fout ' + res.statusCode)); }
            const delen = []; let n = 0;
            res.on('data', d => { n += d.length; if (n > MAX_BYTES) { req.destroy(); reject(new Error('Pagina te groot')); } else delen.push(d); });
            res.on('end', () => resolve(Buffer.concat(delen).toString('utf8')));
            res.on('error', reject);
        });
        req.on('timeout', () => req.destroy(new Error('De site antwoordt niet')));
        req.on('error', reject);
    });
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', agrave: 'à', ccedil: 'ç', ecirc: 'ê', frac12: '½', frac14: '¼', frac34: '¾', deg: '°' };
const schoon = (s) => String(s == null ? '' : s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+\d*);/gi, (m, e) => ENT[e.toLowerCase()] !== undefined ? ENT[e.toLowerCase()] : m)
    .replace(/\s+/g, ' ').trim();

function vindRecept(node) {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const x of node) { const r = vindRecept(x); if (r) return r; } return null; }
    const t = node['@type'];
    if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) return node;
    for (const k of ['@graph', 'mainEntity', 'itemListElement']) { const r = vindRecept(node[k]); if (r) return r; }
    return null;
}

const EENHEID = [
    [/^(g|gr|gram|grammes?|grams?)$/i, 'gram'], [/^(kg|kilo|kilos|kilogram|kilogrammes?)$/i, 'kilo'],
    [/^(ml|millilit(er|re)s?)$/i, 'ml'], [/^(cl|centilit(er|re)s?)$/i, 'cl'], [/^(dl|decilit(er|re)s?)$/i, 'dl'], [/^(l|lit(er|re)s?)$/i, 'liter'],
    [/^(el|eetlepels?|eetl\.?|tbsp|tablespoons?|cs|c\.?\s?à\s?s\.?|cuill[eè]res?\s?à\s?soupe)$/i, 'el'],
    [/^(tl|theelepels?|theel\.?|tsp|teaspoons?|cc|c\.?\s?à\s?c\.?|cuill[eè]res?\s?à\s?caf[eé])$/i, 'tl'],
    [/^(teentjes?|tenen|gousses?|cloves?)$/i, 'teentje(s)'], [/^(blik|blikken|blikjes?|bo[iî]tes?|cans?|tins?)$/i, 'blikje'],
    [/^(pak|pakken|pakjes?|paquets?|packs?)$/i, 'pakje'], [/^(snufjes?|snuf|pinc[eé]es?|pinch(es)?)$/i, 'snufje'],
    [/^(takjes?|takken|brins?|sprigs?)$/i, 'takje(s)'], [/^(stuks?|stukken|pi[eè]ces?|pieces?)$/i, 'stuks']
];
const BREUK = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 0.33, '⅔': 0.67 };
export function ontleedIngredient(regel) {
    let s = schoon(regel);
    let aantal = '';
    const m = /^(\d+(?:[.,]\d+)?)?\s*([½¼¾⅓⅔]|\d+\/\d+)?\s*(?:-\s*\d+(?:[.,]\d+)?\s*)?/.exec(s);
    if (m && (m[1] || m[2])) {
        let n = m[1] ? parseFloat(m[1].replace(',', '.')) : 0;
        if (m[2]) n += BREUK[m[2]] !== undefined ? BREUK[m[2]] : (([a, b]) => a / b)(m[2].split('/').map(Number));
        aantal = Math.round(n * 100) / 100;
        s = s.slice(m[0].length).trim();
    }
    let eenheid = 'stuks';
    // eenheid kan uit twee woorden bestaan (bv. "c. à s.", "cuillère à soupe")
    for (const lengte of [3, 2, 1]) {
        const woorden = s.split(/\s+/);
        if (woorden.length <= lengte) continue;
        const kand = woorden.slice(0, lengte).join(' ').replace(/[.,]$/, '');
        const e = EENHEID.find(([re]) => re.test(kand));
        if (e) {
            eenheid = e[1]; s = woorden.slice(lengte).join(' ');
            if (eenheid === 'cl' && aantal !== '') { aantal = aantal * 10; eenheid = 'ml'; } else if (eenheid === 'cl') eenheid = 'ml';
            if (eenheid === 'dl' && aantal !== '') { aantal = aantal * 100; eenheid = 'ml'; } else if (eenheid === 'dl') eenheid = 'ml';
            break;
        }
    }
    if (aantal === '' && /naar smaak|au go[uû]t|to taste/i.test(s)) { eenheid = 'naar smaak'; s = s.replace(/\s*(naar smaak|au go[uû]t|to taste)\s*/i, ' ').trim(); }
    s = s.replace(/^(van|de|d'|of)\s+/i, '').replace(/^d'/i, '');
    return { naam: s.charAt(0).toUpperCase() + s.slice(1), aantal, eenheid };
}

function stappenVan(x) {
    if (!x) return [];
    if (typeof x === 'string') return schoon(x).split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/).filter(Boolean);
    if (Array.isArray(x)) return x.flatMap(stappenVan);
    // Groep van stappen (HowToSection, of eender wat met itemListElement): de naam van de groep komt voor de eerste stap
    if (x.itemListElement) {
        const binnen = stappenVan(x.itemListElement);
        const kop = schoon(x.name || '');
        if (kop && binnen.length) binnen[0] = kop.replace(/[:.]?$/, ': ') + binnen[0];
        return binnen;
    }
    if (x.text) return [schoon(x.text)];
    if (x.name) return [schoon(x.name)];
    return [];
}

// Reserve: de genummerde stappen zoals ze op de pagina zelf staan (<ol><li>…</li></ol>).
// Sommige sites zetten in hun receptgegevens maar een voorproefje van de stappen.
function stappenUitPagina(html) {
    const zonder = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/gi, ' ');
    const lijsten = [...zonder.matchAll(/<ol[^>]*>([\s\S]*?)<\/ol>/gi)].map(m => [...m[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map(x => schoon(x[1])).filter(t => t.length >= 25));
    // Alle lange lijst-items, in volgorde, zonder dubbels (een voorproefje of herhaling op de pagina telt niet dubbel)
    const gezien = new Set(), uit = [];
    for (const l of lijsten) for (const t of l) { const k = t.toLowerCase(); if (!gezien.has(k)) { gezien.add(k); uit.push(t); } }
    return uit;
}
const beeld = (x) => !x ? '' : typeof x === 'string' ? x : Array.isArray(x) ? beeld(x[0]) : (x.url || x.contentUrl || '');

export async function haalRecept(url) {
    const html = await haal(url);
    const blokken = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
    let r = null;
    for (const b of blokken) {
        try { r = vindRecept(JSON.parse(b.trim())); } catch (e) { r = null; }
        if (r) break;
    }
    if (!r) throw new Error('Geen recept gevonden op deze pagina. Werkt enkel bij sites die hun recept netjes beschrijven (de meeste grote receptensites).');
    let stappen = stappenVan(r.recipeInstructions);
    const opPagina = stappenUitPagina(html);
    if (opPagina.length > stappen.length) stappen = opPagina;
    const opbrengst = Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield;
    const personen = parseInt(String(opbrengst || '').replace(/\D+/g, ' ').trim().split(' ')[0]) || 4;
    return {
        naam: schoon(r.name).slice(0, 120),
        fotoUrl: beeld(r.image).slice(0, 500),
        personen: Math.min(50, Math.max(1, personen)),
        ingredienten: (r.recipeIngredient || r.ingredients || []).slice(0, 60).map(ontleedIngredient).filter(i => i.naam),
        stappen: stappen.slice(0, 40).map(s => s.slice(0, 1000))
    };
}
