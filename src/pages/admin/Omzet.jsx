import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../../lib/icons.jsx';
import { db } from '../../lib/firebase.js';
import { useStore } from '../../state/store.jsx';
import { Card, SectionTitle, Chip } from '../../components/ui.jsx';
import { DOT } from '../../lib/constants.js';
import { allePakketten, pakketVan } from '../../lib/pakketten.js';
import { cx, toDate, formatDate, formatDateTime } from '../../lib/utils.js';

const eur = (n) => '€ ' + (Number(n) || 0).toFixed(2).replace('.', ',');
const nameOf = (u) => (u && (u.displayName || (u.email || '').split('@')[0])) || '?';
const perMaand = (ab) => !ab ? 0 : (Number(ab.bedrag) || 0) / (ab.interval === '12 months' ? 12 : ab.interval === '3 months' ? 3 : 1);
const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

// Beheer → Omzet: betalende klanten, maandelijkse omzet, wie binnenkort afloopt, mislukte betalingen.
export function Omzet() {
    const { usersList, globalSettings } = useStore();
    const doc = globalSettings.pakketten || {};
    const st = (globalSettings.push && globalSettings.push.status) || {};
    const [bet, setBet] = useState(null);
    const [metTest, setMetTest] = useState(false);
    const [tabel, setTabel] = useState(false);
    useEffect(() => db.collection('betalingen').onSnapshot(s => setBet(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => setBet([])), []);
    const lijst = (bet || []).filter(b => metTest || !b.test);
    const betaald = lijst.filter(b => b.status === 'paid');
    const actief = usersList.filter(u => u.abonnement && u.abonnement.status === 'actief');
    const mrr = actief.reduce((s, u) => s + perMaand(u.abonnement), 0);
    const nu = new Date();
    const dezeMaand = betaald.filter(b => { const d = toDate(b.op); return d && d.getMonth() === nu.getMonth() && d.getFullYear() === nu.getFullYear(); }).reduce((s, b) => s + b.bedrag, 0);
    const maanden = useMemo(() => Array.from({ length: 12 }, (_, i) => {
        const d = new Date(nu.getFullYear(), nu.getMonth() - 11 + i, 1);
        const som = betaald.filter(b => { const x = toDate(b.op); return x && x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); }).reduce((s, b) => s + b.bedrag, 0);
        return { label: MAANDEN[d.getMonth()] + (d.getMonth() === 0 ? ' ' + String(d.getFullYear()).slice(2) : ''), voluit: d.toLocaleDateString('nl-BE', { month: 'long', year: 'numeric' }), som };
    }), [bet, metTest]);
    const max = Math.max(1, ...maanden.map(m => m.som));
    const binnen14 = new Date(nu.getTime() + 14 * 864e5).toISOString().slice(0, 10), vandaag = nu.toISOString().slice(0, 10);
    const aflopend = usersList.filter(u => u.pakketTot && u.pakketTot >= vandaag && u.pakketTot <= binnen14 && !(u.abonnement && u.abonnement.status === 'actief'))
        .sort((a, b) => a.pakketTot.localeCompare(b.pakketTot));
    const mislukt = lijst.filter(b => ['failed', 'expired'].includes(b.status) && b.soort === 'herhaling' && toDate(b.op) > new Date(nu - 30 * 864e5));
    const gestopt = usersList.filter(u => u.abonnement && u.abonnement.status === 'gestopt' && toDate(u.abonnement.gestoptOp) > new Date(nu - 30 * 864e5));
    const perPakket = allePakketten(doc).map(p => ({ p, n: usersList.filter(u => pakketVan(u, doc).id === p.id).length, betalend: actief.filter(u => u.abonnement.pakket === p.id).length }));

    return (
        <div className="space-y-6">
            {!st.mollie && <Card className="p-4 text-sm border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800"><b>Betalen staat nog niet aan.</b> Zet op je server de Mollie-sleutel in <code>.env</code> (zie installatiegids, stap 9). Tot dan blijft dit overzicht leeg.</Card>}
            {st.mollieTest && <p className="text-sm text-amber-700 flex items-center gap-1.5"><Icon name="Alert" size={15} />Mollie staat in testmodus: er wordt niets echt betaald.</p>}
            <div className="flex flex-wrap gap-2 items-center">
                <Chip active={metTest} onClick={() => setMetTest(!metTest)}>Testbetalingen meetellen</Chip>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[['Betalende klanten', actief.length, 'Users'], ['Per maand (terugkerend)', eur(mrr), 'Undo'], ['Ontvangen deze maand', eur(dezeMaand), 'Tag'], ['Totaal ontvangen', eur(betaald.reduce((s, b) => s + b.bedrag, 0)), 'Chart']].map(([k, v, ic]) => (
                    <Card key={k} className="p-4"><Icon name={ic} size={18} className="text-stone-400" /><p className="text-2xl font-bold mt-2 tabular-nums">{v}</p><p className="text-xs text-stone-500">{k}</p></Card>
                ))}
            </div>

            <section>
                <SectionTitle action={<button type="button" className="text-sm font-semibold text-teal-700 dark:text-teal-300" onClick={() => setTabel(!tabel)}>{tabel ? 'Grafiek' : 'Tabel'}</button>}>Ontvangen per maand</SectionTitle>
                <Card className="p-4">
                    {tabel ? (
                        <table className="w-full text-sm"><tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                            {maanden.slice().reverse().map(m => <tr key={m.voluit}><td className="py-1.5 capitalize">{m.voluit}</td><td className="py-1.5 text-right tabular-nums">{eur(m.som)}</td></tr>)}
                        </tbody></table>
                    ) : (
                        <div className="flex items-end gap-1.5 h-44" role="img" aria-label="Ontvangen bedragen per maand, laatste 12 maanden">
                            {maanden.map(m => (
                                <div key={m.voluit} className="group relative flex-1 h-full flex flex-col justify-end items-center">
                                    <span className="pointer-events-none absolute -top-1 -translate-y-full whitespace-nowrap rounded-lg bg-stone-900 text-white text-xs px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity z-10 capitalize">{m.voluit}: {eur(m.som)}</span>
                                    <div className="w-full max-w-[28px] rounded-t-[4px] bg-teal-600 dark:bg-teal-500 group-hover:bg-teal-700" style={{ height: m.som ? Math.max(2, m.som / max * 100) + '%' : '1px', opacity: m.som ? 1 : 0.25 }} />
                                    <span className="text-[10px] text-stone-500 mt-1.5">{m.label}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            </section>

            <div className="grid gap-6 lg:grid-cols-2 items-start">
                <section>
                    <SectionTitle>Per pakket</SectionTitle>
                    <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                        {perPakket.map(({ p, n, betalend }) => (
                            <div key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                                <span className={cx('w-2.5 h-2.5 rounded-full', DOT[p.kleur] || DOT.gray)} />
                                <span className="flex-1">{p.naam}</span>
                                <span className="text-stone-500 tabular-nums">{n} gebruikers{betalend ? ` · ${betalend} betalend` : ''}</span>
                            </div>
                        ))}
                    </Card>
                </section>
                <section>
                    <SectionTitle>Loopt binnen 14 dagen af</SectionTitle>
                    <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                        {!aflopend.length && <p className="p-4 text-sm text-stone-500">Niemand.</p>}
                        {aflopend.map(u => (
                            <a key={u.id} href={`#/admin/dashboard/${u.id}/voorraad`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                                <span className="flex-1 truncate">{nameOf(u)} <span className="text-stone-400">· {pakketVan(u, doc).naam}{u.proefTot === u.pakketTot ? ' (proef)' : ''}</span></span>
                                <span className="text-stone-500">{formatDate(u.pakketTot)}</span>
                            </a>
                        ))}
                    </Card>
                </section>
                <section>
                    <SectionTitle>Mislukte betalingen (30 dagen)</SectionTitle>
                    <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                        {!mislukt.length && <p className="p-4 text-sm text-stone-500">Geen.</p>}
                        {mislukt.map(b => <a key={b.id} href={`#/admin/dashboard/${b.userId}/voorraad`} className="flex items-center gap-3 px-4 py-2.5 text-sm"><Icon name="Alert" size={15} className="text-red-600" /><span className="flex-1 truncate">{nameOf(usersList.find(u => u.id === b.userId)) || b.email}</span><span className="text-stone-500">{eur(b.bedrag)} · {formatDate(b.op)}</span></a>)}
                    </Card>
                </section>
                <section>
                    <SectionTitle>Opgezegd (30 dagen)</SectionTitle>
                    <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                        {!gestopt.length && <p className="p-4 text-sm text-stone-500">Niemand.</p>}
                        {gestopt.map(u => <a key={u.id} href={`#/admin/dashboard/${u.id}/voorraad`} className="flex items-center gap-3 px-4 py-2.5 text-sm"><span className="flex-1 truncate">{nameOf(u)}</span><span className="text-stone-500">{formatDate(u.abonnement.gestoptOp)} · loopt tot {u.pakketTot ? formatDate(u.pakketTot) : '?'}</span></a>)}
                    </Card>
                </section>
            </div>

            <section>
                <SectionTitle>Laatste betalingen</SectionTitle>
                <Card className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="text-left text-xs text-stone-500 border-b border-stone-100 dark:border-stone-800"><tr><th className="px-4 py-2 font-semibold">Wanneer</th><th className="px-2 py-2 font-semibold">Wie</th><th className="px-2 py-2 font-semibold">Pakket</th><th className="px-2 py-2 font-semibold">Status</th><th className="px-4 py-2 font-semibold text-right">Bedrag</th></tr></thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                            {lijst.slice().sort((a, b) => (toDate(b.op) || 0) - (toDate(a.op) || 0)).slice(0, 15).map(b => (
                                <tr key={b.id}>
                                    <td className="px-4 py-2 whitespace-nowrap text-stone-500">{formatDateTime(b.op)}</td>
                                    <td className="px-2 py-2 truncate max-w-[10rem]">{nameOf(usersList.find(u => u.id === b.userId)) || b.email}</td>
                                    <td className="px-2 py-2">{b.pakketNaam || b.pakket}{b.soort === 'herhaling' ? ' ↻' : ''}{b.test ? ' (test)' : ''}</td>
                                    <td className="px-2 py-2"><span className={cx('inline-flex items-center gap-1 text-xs font-semibold', b.status === 'paid' ? 'text-emerald-700' : ['failed', 'expired'].includes(b.status) ? 'text-red-600' : 'text-stone-500')}><Icon name={b.status === 'paid' ? 'Check' : ['failed', 'expired'].includes(b.status) ? 'Alert' : 'Clock'} size={12} />{({ paid: 'betaald', failed: 'mislukt', expired: 'verlopen', canceled: 'geannuleerd', open: 'open', pending: 'bezig' })[b.status] || b.status}</span></td>
                                    <td className="px-4 py-2 text-right tabular-nums">{eur(b.bedrag)}</td>
                                </tr>
                            ))}
                            {!lijst.length && <tr><td colSpan={5} className="px-4 py-4 text-stone-500">Nog geen betalingen.</td></tr>}
                        </tbody>
                    </table>
                </Card>
            </section>
        </div>
    );
}
