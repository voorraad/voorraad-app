// Versie 15 – voorraad en boodschappen: geopend op, reserveren, vaste boodschappen, winkelgangen, prijzen vergelijken.
import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../lib/icons.jsx';
import { db } from '../lib/firebase.js';
import { useStore } from '../state/store.jsx';
import { useUi } from '../state/ui.jsx';
import { Sheet, Button, Input, Chip, IconButton } from './ui.jsx';
import { cx, num, round2, euro, todayKey, dateKey, addDays, formatDate, formatAantal, normalize, guessProduct } from '../lib/utils.js';
import { bewaarInfo } from '../lib/bewaargids.js';
import { t as T } from '../lib/i18n.js';

// ---------- Geopend op ----------
// Na openen blijft iets minder lang goed. Voorstel uit de bewaargids (frigo-dagen), anders 3 dagen.
const voorstelDagen = (item) => {
    const g = bewaarInfo(item.naam) || bewaarInfo(item.categorie);
    const m = g && g.frigo && /(\d+)/.exec(String(g.frigo).split('–').pop());
    return m ? Math.max(1, parseInt(m[1])) : 3;
};
export function GeopendKnop({ item, type }) {
    const { actions, canSee } = useStore();
    const [open, setOpen] = useState(false);
    if (!canSee('geopend') || !canSee('bewerken') || type === 'vriezer' || item.altijdGoed) return null;
    const zet = async (dagen) => {
        const nieuw = dateKey(addDays(new Date(), dagen));
        const tht = item.houdbaarheidsDatum && item.houdbaarheidsDatum < nieuw ? item.houdbaarheidsDatum : nieuw;
        await actions.updateItem(item, { geopendOp: todayKey(), houdbaarheidsDatum: tht }, `Geopend, goed tot ${tht}`);
        actions.notify(T("Geopend: nog goed tot {0}", formatDate(tht)));
        setOpen(false);
    };
    const v = voorstelDagen(item);
    return (
        <>
            <Button variant="secondary" block icon="Box" className="mt-3" onClick={() => setOpen(true)}>{item.geopendOp ? T("Geopend op {0} · wijzigen", formatDate(item.geopendOp)) : T("Ik heb dit geopend")}</Button>
            <Sheet open={open} onClose={() => setOpen(false)} size="sm" title={T("Geopend")} subtitle={T("Hoelang blijft het nog goed?")}>
                <div className="flex flex-wrap gap-2">
                    {[...new Set([v, 1, 2, 3, 5, 7, 14, 30])].sort((a, b) => a - b).map(d => (
                        <Chip key={d} active={d === v} onClick={() => zet(d)}>{d === 1 ? T("1 dag") : T("{0} dagen", d)}{d === v ? ' · ' + T("aangeraden") : ''}</Chip>
                    ))}
                </div>
                <p className="text-xs text-stone-500 mt-3">{T("Is de datum op de verpakking vroeger, dan blijft die staan.")}</p>
            </Sheet>
        </>
    );
}

// ---------- Reserveren ----------
export function ReserveerKnop({ item }) {
    const { actions, canSee, gezinslid, user } = useStore();
    const [open, setOpen] = useState(false);
    const [tekst, setTekst] = useState('');
    if (!canSee('reserveren') || !canSee('bewerken')) return null;
    const r = item.gereserveerd;
    const door = (gezinslid && gezinslid.naam) || (user && (user.displayName || user.email || '').split(/[ @]/)[0]) || '';
    const bewaar = async () => { await actions.updateItem(item, { gereserveerd: { tekst: tekst.trim() || T("niet opeten"), door, op: todayKey() } }, 'Gereserveerd'); setOpen(false); };
    const weg = async () => { await actions.updateItem(item, { gereserveerd: null }, 'Reservering weg'); };
    if (r) return (
        <div className="mt-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900 px-3 py-2 text-sm flex items-center gap-2">
            <Icon name="Lock" size={15} className="text-violet-600 flex-shrink-0" />
            <span className="flex-1 min-w-0"><b>{T("Gereserveerd")}</b>: {r.tekst}{r.door ? ' · ' + r.door : ''}</span>
            <button type="button" onClick={weg} className="text-violet-700 dark:text-violet-300 font-semibold text-xs">{T("Vrijgeven")}</button>
        </div>
    );
    return (
        <>
            <Button variant="secondary" block icon="Lock" className="mt-3" onClick={() => { setTekst(''); setOpen(true); }}>{T("Reserveren")}</Button>
            <Sheet open={open} onClose={() => setOpen(false)} size="sm" title={T("Reserveren")} subtitle={T("Zo weet de rest van het gezin dat ze er af moeten blijven")}
                footer={<Button block icon="Lock" onClick={bewaar}>{T("Reserveren")}</Button>}>
                <Input autoFocus value={tekst} onChange={e => setTekst(e.target.value)} placeholder={T("Bv. voor zondag, voor het feestje")} />
                <div className="flex flex-wrap gap-1.5 mt-2">
                    {[T("voor zondag"), T("voor bezoek"), T("voor de lunchbox"), T("niet opeten")].map(x => <Chip key={x} onClick={() => setTekst(x)}>{x}</Chip>)}
                </div>
            </Sheet>
        </>
    );
}

// ---------- Vaste boodschappen ----------
export function VasteBoodschappen({ open: openLijst }) {
    const { owner, shopping, actions, canSee } = useStore();
    const [beheer, setBeheer] = useState(false);
    const [naam, setNaam] = useState('');
    if (!canSee('vasteBoodschappen')) return null;
    const vast = owner.vasteBoodschappen || [];
    const opLijst = (n) => shopping.some(s => !s.checked && normalize(s.naam) === normalize(n));
    const nog = vast.filter(v => !opLijst(v.naam));
    const zetAllesOp = async () => {
        for (const v of nog) await actions.addShopping({ naam: v.naam, aantal: v.aantal || 1, eenheid: v.eenheid || 'stuks', winkel: v.winkel || '' });
        actions.notify(nog.length === 1 ? T("1 vaste boodschap op je lijstje gezet") : T("{0} vaste boodschappen op je lijstje gezet", nog.length));
    };
    const bewaar = (lijst) => actions.setOwnerField({ vasteBoodschappen: lijst });
    const voegToe = (e) => { e && e.preventDefault(); const n = naam.trim(); if (!n || vast.some(v => normalize(v.naam) === normalize(n))) return; bewaar([...vast, { naam: n, aantal: 1, eenheid: 'stuks', winkel: '' }]); setNaam(''); };
    const vanLijst = () => { const extra = (openLijst || []).filter(s => !vast.some(v => normalize(v.naam) === normalize(s.naam))).map(s => ({ naam: s.naam, aantal: num(s.aantal, 1), eenheid: s.eenheid || 'stuks', winkel: s.winkel || '' })); bewaar([...vast, ...extra]); actions.notify(T("{0} toegevoegd aan je vaste boodschappen", extra.length)); };
    return (
        <>
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 px-3 py-2">
                <Icon name="Repeat" size={16} className="text-emerald-600 flex-shrink-0" />
                <span className="flex-1 min-w-0 text-sm"><b>{T("Vaste boodschappen")}</b> · {vast.length ? (nog.length ? T("{0} nog niet op je lijstje", nog.length) : T("alles staat al op je lijstje")) : T("nog leeg")}</span>
                {nog.length > 0 && <Button size="sm" icon="Plus" onClick={zetAllesOp}>{T("Zet op lijstje")}</Button>}
                <IconButton icon="Edit" label={T("Vaste boodschappen beheren")} size={16} className="w-9 h-9" onClick={() => setBeheer(true)} />
            </div>
            <Sheet open={beheer} onClose={() => setBeheer(false)} size="sm" title={T("Vaste boodschappen")} subtitle={T("Wat je (bijna) elke week koopt")}>
                <form onSubmit={voegToe} className="flex gap-2">
                    <Input value={naam} onChange={e => setNaam(e.target.value)} placeholder={T("Bv. Melk, brood, bananen")} className="flex-1 min-w-0" />
                    <Button type="submit" icon="Plus" disabled={!naam.trim()}>{T("Toevoegen")}</Button>
                </form>
                {(openLijst || []).length > 0 && <button type="button" onClick={vanLijst} className="mt-2 text-sm font-semibold text-teal-700 dark:text-teal-300">{T("Alles van mijn huidige lijstje overnemen")}</button>}
                <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
                    {vast.map((v, k) => (
                        <li key={k} className="flex items-center gap-2 py-2">
                            <span className="flex-1 min-w-0 truncate">{v.naam}</span>
                            <input type="number" min="0.25" step="0.25" value={v.aantal || 1} onChange={e => bewaar(vast.map((x, j) => j === k ? { ...x, aantal: num(e.target.value, 1) } : x))} aria-label={T("Aantal")} className="w-16 h-9 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 text-right" />
                            <span className="text-xs text-stone-500 w-12 truncate">{T(v.eenheid || 'stuks')}</span>
                            <IconButton icon="X" label={T("Wissen")} size={15} className="w-8 h-8 text-stone-400" onClick={() => bewaar(vast.filter((_, j) => j !== k))} />
                        </li>
                    ))}
                    {!vast.length && <li className="py-3 text-sm text-stone-500">{T("Nog niets. Voeg hierboven toe wat je vaak koopt.")}</li>}
                </ul>
            </Sheet>
        </>
    );
}

// ---------- Sorteren per winkelgang ----------
// Standaardvolgorde van afdelingen (zoals in de meeste supermarkten); per winkel aan te passen.
export const STANDAARD_GANG = ['Groenten', 'Fruit', 'Brood', 'Beleg', 'Kaas', 'Zuivel', 'Vlees', 'Vis', 'Pasta', 'Rijst', 'Conserven', 'Sauzen', 'Kruiden', 'Bakken', 'Ontbijt', 'Snacks', 'Drank', 'Diepvries', 'IJs', 'Huishoud', 'Verzorging', 'Ander'];
export function afdelingVan(s) {
    const g = guessProduct(s.naam || '');
    const c = s.categorie || (g && g.cat) || 'Ander';
    const map = { Frieten: 'Diepvries', Friet: 'Diepvries', Pizza: 'Diepvries', Soep: 'Conserven', Saus: 'Sauzen', Restjes: 'Ander', Groente: 'Groenten', Huishouden: 'Huishoud', Poetsmiddelen: 'Huishoud', Drinken: 'Drank', Dranken: 'Drank' };
    return map[c] || c;
}
export function gangVolgorde(owner, winkel) {
    const eigen = (owner.winkelGangen || {})[winkel || '_'];
    return eigen && eigen.length ? [...eigen, ...STANDAARD_GANG.filter(x => !eigen.includes(x))] : STANDAARD_GANG;
}
export function sorteerOpGang(lijst, owner, winkel) {
    const v = gangVolgorde(owner, winkel);
    const pos = (s) => { const i = v.indexOf(afdelingVan(s)); return i < 0 ? v.length : i; };
    return [...lijst].sort((a, b) => pos(a) - pos(b) || String(a.naam).localeCompare(String(b.naam)));
}
export function WinkelgangKnop({ winkel, label }) {
    const { owner, actions, canSee } = useStore();
    const [open, setOpen] = useState(false);
    if (!canSee('winkelgang')) return null;
    const lijst = gangVolgorde(owner, winkel);
    const bewaar = (l) => actions.setOwnerField({ winkelGangen: { ...(owner.winkelGangen || {}), [winkel || '_']: l } });
    const schuif = (i, d) => { const l = [...lijst]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; bewaar(l); };
    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1"><Icon name="List" size={13} />{T("Volgorde")}</button>
            <Sheet open={open} onClose={() => setOpen(false)} size="sm" title={T("Volgorde van de afdelingen")} subtitle={label || T("Zonder winkel")}>
                <p className="text-sm text-stone-500 mb-3">{T("Zet de afdelingen in de volgorde waarin je door de winkel stapt. Je lijstje volgt die volgorde.")}</p>
                <ol className="divide-y divide-stone-100 dark:divide-stone-800">
                    {lijst.map((a, i) => (
                        <li key={a} className="flex items-center gap-2 py-1.5">
                            <span className="w-6 text-xs text-stone-400 tabular-nums">{i + 1}</span>
                            <span className="flex-1">{T(a)}</span>
                            <IconButton icon="ChevronUp" label={T("Hoger")} size={16} className="w-8 h-8" disabled={i === 0} onClick={() => schuif(i, -1)} />
                            <IconButton icon="ChevronDown" label={T("Lager")} size={16} className="w-8 h-8" disabled={i === lijst.length - 1} onClick={() => schuif(i, 1)} />
                        </li>
                    ))}
                </ol>
                <button type="button" onClick={() => { const g = { ...(owner.winkelGangen || {}) }; delete g[winkel || '_']; actions.setOwnerField({ winkelGangen: g }); }} className="mt-3 text-sm text-stone-500">{T("Standaardvolgorde terugzetten")}</button>
            </Sheet>
        </>
    );
}

// ---------- Prijzen vergelijken ----------
// Uit de aankopen: laatste prijs per eenheid per winkel, per product.
let cache = null, luisteraars = new Set(), stop = null, cacheVan = null;
export function usePrijzen() {
    const { ownerId, canSee } = useStore();
    const [, rerender] = useState(0);
    useEffect(() => {
        if (!ownerId || !canSee('prijzen')) return;
        const f = () => rerender(x => x + 1);
        luisteraars.add(f);
        if (cacheVan !== ownerId) {
            if (stop) stop();
            cacheVan = ownerId; cache = null;
            stop = db.collection('aankopen').where('userId', '==', ownerId).onSnapshot(s => { cache = s.docs.map(d => d.data()); luisteraars.forEach(l => l()); }, () => { cache = []; });
        }
        return () => { luisteraars.delete(f); };
    }, [ownerId]);
    return useMemo(() => {
        const per = {};
        for (const a of cache || []) {
            if (!a.winkel || !(num(a.bedrag) > 0)) continue;
            const k = normalize(a.naam);
            const st = num(a.aantal) > 0 ? num(a.bedrag) / num(a.aantal) : num(a.bedrag);
            per[k] = per[k] || {};
            const oud = per[k][a.winkel];
            if (!oud || (a.datum || '') >= oud.datum) per[k][a.winkel] = { prijs: round2(st), datum: a.datum || '', eenheid: a.eenheid || '' };
        }
        return per;
    }, [cache]);
}
export function PrijsHint({ naam, winkel, className }) {
    const { canSee } = useStore();
    const per = usePrijzen();
    if (!canSee('prijzen')) return null;
    const p = per[normalize(naam)];
    if (!p) return null;
    const lijst = Object.entries(p).sort((a, b) => a[1].prijs - b[1].prijs);
    if (lijst.length < 2 && !(lijst.length === 1 && winkel && lijst[0][0] !== winkel)) return lijst.length === 1 ? <span className={cx('text-xs text-stone-500', className)}>{euro(lijst[0][1].prijs)} {T("bij {0}", lijst[0][0])}</span> : null;
    const [best, info] = lijst[0];
    const hier = winkel && p[winkel];
    const verschil = hier && hier.prijs > info.prijs ? round2(hier.prijs - info.prijs) : 0;
    return (
        <span className={cx('text-xs', best === winkel ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300', className)}>
            {best === winkel ? T("Hier het goedkoopst ({0})", euro(info.prijs)) : T("Goedkoopst bij {0} ({1})", best, euro(info.prijs)) + (verschil ? ' · ' + T("{0} goedkoper", euro(verschil)) : '')}
        </span>
    );
}
