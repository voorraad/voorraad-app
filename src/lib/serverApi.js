import { auth } from './firebase.js';
import { t as T } from './i18n.js';

// Aanroepen naar de eigen server (publiek adres = settings/push.fotoUrl), met het Firebase-token.
export async function serverApi(server, pad, method = 'GET', body) {
    if (!server) throw new Error(T("De server is niet bereikbaar vanaf het internet."));
    const token = await auth.currentUser.getIdToken();
    const res = await fetch(server.replace(/\/$/, '') + pad, {
        method, headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined
    });
    const j = await res.json().catch(() => ({}));
    if (res.status === 404) throw new Error(T("Werk eerst de server bij naar de nieuwste versie."));
    if (!res.ok) throw new Error(j.fout || T("Server gaf fout ") + res.status);
    return j;
}

// Betalingsbewijs als afdrukbare pagina (gegevens van de onderneming uit settings/bedrijf)
export function betalingsbewijs(b, bedrijf = {}, klant = {}) {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const op = b.op && b.op.toDate ? b.op.toDate() : new Date(b.op);
    const btw = Number(bedrijf.btw) || 0;
    const incl = Number(b.bedrag) || 0, excl = btw ? incl / (1 + btw / 100) : incl;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Betalingsbewijs ${esc(b.nummer || '')}</title>
    <style>body{font-family:system-ui,sans-serif;color:#1c1917;max-width:640px;margin:40px auto;padding:0 20px}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{padding:8px;border-bottom:1px solid #e7e5e4;text-align:left}th:last-child,td:last-child{text-align:right}.k{color:#78716c;font-size:13px}.r{display:flex;justify-content:space-between;gap:24px;margin-top:24px}@media print{button{display:none}}</style></head><body>
    <h1>Voorraad<span style="color:#0d9488">.</span></h1>
    <div class="r"><div class="k">${esc(bedrijf.naam || '')}<br>${esc(bedrijf.adres || '').replace(/\n/g, '<br>')}${bedrijf.ondernemingsnummer ? '<br>Ondernemingsnummer ' + esc(bedrijf.ondernemingsnummer) : ''}${bedrijf.email ? '<br>' + esc(bedrijf.email) : ''}</div>
    <div class="k" style="text-align:right"><b style="color:#1c1917">${bedrijf.factuur ? 'Factuur' : 'Betalingsbewijs'} ${esc(b.nummer || '')}</b><br>Datum ${op.toLocaleDateString('nl-BE')}<br><br>${esc(klant.displayName || '')}<br>${esc(klant.email || b.email || '')}</div></div>
    <table><tr><th>Omschrijving</th><th>Bedrag</th></tr>
    <tr><td>Abonnement ${esc(b.pakketNaam || b.pakket)}${b.soort === 'herhaling' ? ' (verlenging)' : ''}</td><td>€ ${excl.toFixed(2).replace('.', ',')}</td></tr>
    ${btw ? `<tr><td>Btw ${btw}%</td><td>€ ${(incl - excl).toFixed(2).replace('.', ',')}</td></tr>` : ''}
    <tr><td><b>Totaal betaald</b></td><td><b>€ ${incl.toFixed(2).replace('.', ',')}</b></td></tr></table>
    <p class="k">${btw ? '' : esc(bedrijf.btwVermelding || 'Bijzondere vrijstellingsregeling kleine ondernemingen')}</p>
    <p class="k">Betaald via ${esc(b.methode || 'Mollie')} · referentie ${esc(b.mollieId)}</p>
    <button onclick="print()" style="margin-top:16px;padding:10px 16px;border-radius:10px;border:0;background:#0d9488;color:#fff;font-weight:600">Afdrukken / bewaren als PDF</button>
    </body></html>`);
    w.document.close();
}
