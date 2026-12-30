// Jaaroverzicht en seizoenskalender (versie 15)
import React, { useEffect, useMemo, useState } from 'react';
import { db } from '../../lib/firebase.js';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, SectionTitle, Chip } from '../../components/ui.jsx';
import { cx, euro, num, toDate, ingredientMatches, normalize } from '../../lib/utils.js';
import { SEIZOEN } from '../../lib/seizoen.js';
import { t as T, locale } from '../../lib/i18n.js';

const n = (x) => Math.max(0, Number(x) || 0);
const maandNaam = (m, opts = { month: 'long' }) => new Date(2026, m - 1, 1).toLocaleDateString(locale(), opts);

// ---------- Jaaroverzicht ----------
export function Jaaroverzicht() {
    const { stats, ownerId, owner, canSee, actions } = useStore();
    const maanden = stats.maanden || {};
    const jaren = [...new Set([new Date().getFullYear(), ...Object.keys(maanden).map(k => +k.slice(0, 4))])].sort((a, b) => b - a);
    // In januari tonen we standaard nog het vorige jaar
    const [jaar, setJaar] = useState(() => new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear());
    const [logs, setLogs] = useState(null);
    const [aankopen, setAankopen] = useState(null);
    useEffect(() => {
        if (!ownerId) return;
        // Twee gelijkheidsfilters: geen extra index nodig. Het jaar filteren we hier.
        db.collection('logs').where('targetUserId', '==', ownerId).where('action', '==', 'Toevoegen').get()
            .then(s => setLogs(s.docs.map(d => d.data())), () => setLogs([]));
        db.collection('aankopen').where('userId', '==', ownerId).get().then(s => setAankopen(s.docs.map(d => d.data())), () => setAankopen([]));
    }, [ownerId]);
    const mj = Object.entries(maanden).filter(([k]) => k.startsWith(jaar + '-'));
    const som = (veld) => mj.reduce((s, [, v]) => s + n(v[veld]), 0);
    const op = som('consumed'), weg = som('wasted'), gered = som('gered'), geredWaarde = som('geredValue');
    const beste = mj.slice().sort((a, b) => n(b[1].consumed) - n(a[1].consumed))[0];
    const pct = op + weg ? Math.round(op / (op + weg) * 100) : null;
    const top = useMemo(() => {
        const c = {};
        for (const l of logs || []) { const d = toDate(l.timestamp); if (!d || d.getFullYear() !== jaar || !l.item) continue; const k = normalize(l.item); c[k] = c[k] || { naam: l.item, n: 0 }; c[k].n++; }
        return Object.values(c).sort((a, b) => b.n - a.n).slice(0, 5);
    }, [logs, jaar]);
    const uitgegeven = (aankopen || []).filter(a => (a.datum || '').startsWith(jaar + '')).reduce((s, a) => s + num(a.bedrag), 0);
    const toegevoegd = (logs || []).filter(l => { const d = toDate(l.timestamp); return d && d.getFullYear() === jaar; }).length;
    const deel = async () => {
        const regels = [
            T("Mijn jaar {0} met Voorraad.", jaar),
            T("🍽️ {0} producten opgegeten", op),
            gered ? T("🦸 {0} producten gered van de vuilbak", gered) : '',
            pct !== null ? T("🌱 {0}% opgegeten in plaats van weggegooid", pct) : '',
            top[0] ? T("⭐ Meest gekocht: {0}", top[0].naam) : '',
            beste ? T("📅 Beste maand: {0}", maandNaam(+beste[0].slice(5))) : ''
        ].filter(Boolean).join('\n');
        try { if (navigator.share) { await navigator.share({ title: T("Mijn jaar met Voorraad."), text: regels }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(regels); actions.notify(T("Gekopieerd. Plak het waar je wil.")); } catch (e) { }
    };
    const leeg = !op && !weg && !toegevoegd;
    return (
        <div className="space-y-5 max-w-3xl">
            {jaren.length > 1 && <div className="flex gap-2">{jaren.map(j => <Chip key={j} active={j === jaar} onClick={() => setJaar(j)}>{j}</Chip>)}</div>}
            <Card className="p-6 bg-gradient-to-br from-teal-600 to-emerald-700 text-white border-0">
                <p className="text-sm font-semibold opacity-80">{T("Jouw jaar met Voorraad.")}</p>
                <p className="text-5xl font-extrabold tracking-tight mt-1">{jaar}</p>
                <div className="grid grid-cols-2 gap-3 mt-6">
                    <div><p className="text-3xl font-bold tabular-nums">{op}</p><p className="text-sm opacity-80">{T("producten opgegeten")}</p></div>
                    <div><p className="text-3xl font-bold tabular-nums">{gered}</p><p className="text-sm opacity-80">{T("gered van de vuilbak")}</p></div>
                    <div><p className="text-3xl font-bold tabular-nums">{pct === null ? '–' : pct + '%'}</p><p className="text-sm opacity-80">{T("opgegeten i.p.v. weggegooid")}</p></div>
                    <div><p className="text-3xl font-bold tabular-nums">{logs === null ? '…' : toegevoegd}</p><p className="text-sm opacity-80">{T("keer iets toegevoegd")}</p></div>
                </div>
                <Button variant="secondary" icon="Share" className="mt-6 bg-white/95 text-teal-800" onClick={deel} disabled={leeg}>{T("Deel je jaar")}</Button>
            </Card>
            {leeg && <p className="text-sm text-stone-500">{T("Voor {0} is er nog niet genoeg om te tonen. Het overzicht vult zich vanzelf terwijl je de app gebruikt.", jaar)}</p>}
            <div className="grid sm:grid-cols-2 gap-3">
                {beste && <Card className="p-4"><p className="text-sm text-stone-500">{T("Beste maand")}</p><p className="text-xl font-bold capitalize mt-0.5">{maandNaam(+beste[0].slice(5))}</p><p className="text-sm text-stone-500">{T("{0} producten opgegeten", n(beste[1].consumed))}</p></Card>}
                {geredWaarde > 0 && <Card className="p-4"><p className="text-sm text-stone-500">{T("Aan eten gered")}</p><p className="text-xl font-bold mt-0.5">{euro(geredWaarde)}</p><p className="text-sm text-stone-500">{T("van producten met een prijs")}</p></Card>}
                {canSee('budget') && uitgegeven > 0 && <Card className="p-4"><p className="text-sm text-stone-500">{T("Uitgegeven")}</p><p className="text-xl font-bold mt-0.5">{euro(uitgegeven)}</p><p className="text-sm text-stone-500">{T("aan boodschappen in de app")}</p></Card>}
                {weg > 0 && <Card className="p-4"><p className="text-sm text-stone-500">{T("Weggegooid")}</p><p className="text-xl font-bold mt-0.5">{weg}</p><p className="text-sm text-stone-500">{T("volgend jaar minder?")}</p></Card>}
            </div>
            {top.length > 0 && (
                <section>
                    <SectionTitle>{T("Meest toegevoegd")}</SectionTitle>
                    <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                        {top.map((x, i) => <div key={x.naam} className="flex items-center gap-3 px-4 py-2.5"><span className="w-6 text-center font-bold text-teal-700">{i + 1}</span><span className="flex-1 truncate">{x.naam}</span><span className="text-sm text-stone-500 tabular-nums">{x.n}×</span></div>)}
                    </Card>
                </section>
            )}
            {mj.length > 0 && (
                <section>
                    <SectionTitle>{T("Per maand")}</SectionTitle>
                    <Card className="p-4">
                        <div className="flex items-end gap-1.5 h-32" role="img" aria-label={mj.map(([k, v]) => `${maandNaam(+k.slice(5))}: ${n(v.consumed)}`).join(', ')}>
                            {Array.from({ length: 12 }, (_, i) => { const v = maanden[`${jaar}-${String(i + 1).padStart(2, '0')}`] || {}; const max = Math.max(1, ...mj.map(([, x]) => n(x.consumed))); return (
                                <div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-1" title={`${maandNaam(i + 1)}: ${n(v.consumed)}`}>
                                    <span className="w-full max-w-[28px] rounded-t-md bg-teal-500" style={{ height: (n(v.consumed) / max * 100) + '%' }} />
                                    <span className="text-[10px] text-stone-500 uppercase">{maandNaam(i + 1, { month: 'narrow' })}</span>
                                </div>
                            ); })}
                        </div>
                    </Card>
                </section>
            )}
        </div>
    );
}

// ---------- Seizoenskalender ----------
export function Seizoen() {
    const { recepten, items } = useStore();
    const [m, setM] = useState(new Date().getMonth() + 1);
    const nu = SEIZOEN.filter(s => s.m.includes(m));
    const begint = SEIZOEN.filter(s => s.m.includes(m) && !s.m.includes(m === 1 ? 12 : m - 1));
    const past = (s, naam) => ingredientMatches(naam, s.naam) || (s.zoek && normalize(naam).includes(s.zoek));
    const recVan = (s) => recepten.filter(r => (r.ingredienten || []).some(i => i.naam && past(s, i.naam)));
    const groep = (soort) => nu.filter(s => s.soort === soort);
    const Kaart = ({ s }) => {
        const rec = recVan(s), inHuis = items.some(i => past(s, i.naam));
        return (
            <div className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-3">
                <p className="font-semibold flex items-center gap-2"><span className="text-xl" aria-hidden="true">{s.emoji}</span>{s.naam}{begint.includes(s) && <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">{T("nieuw")}</span>}</p>
                <p className="text-xs text-stone-500 mt-1">{inHuis ? T("in huis") + ' · ' : ''}{rec.length ? (rec.length === 1 ? T("1 recept: {0}", rec[0].naam) : T("{0} recepten", rec.length)) : T("nog geen recept")}</p>
            </div>
        );
    };
    return (
        <div className="space-y-5 max-w-3xl">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4">
                {Array.from({ length: 12 }, (_, i) => i + 1).map(x => <Chip key={x} active={x === m} onClick={() => setM(x)}><span className="capitalize">{maandNaam(x, { month: 'short' })}</span></Chip>)}
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-300">{T("Wat nu bij ons van het land komt: lekkerder, goedkoper en beter voor het milieu.")}</p>
            {[['groente', T("Groenten")], ['fruit', T("Fruit")]].map(([k, titel]) => groep(k).length > 0 && (
                <section key={k}>
                    <SectionTitle>{titel} · <span className="capitalize">{maandNaam(m)}</span></SectionTitle>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{groep(k).map(s => <Kaart key={s.naam} s={s} />)}</div>
                </section>
            ))}
        </div>
    );
}
