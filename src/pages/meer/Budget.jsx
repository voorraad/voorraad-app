// Budget: uitgaven per maand, per winkel en per categorie (collectie 'aankopen').
// Aankopen komen vanzelf binnen als je een product met een prijs toevoegt; je kan er ook zelf een ingeven (bv. een heel kassaticket).
import React, { useEffect, useMemo, useState } from 'react';
import { db } from '../../lib/firebase.js';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, Input, Field, SectionTitle, IconButton, EmptyState, StorePicker } from '../../components/ui.jsx';
import { cx, euro, num, todayKey } from '../../lib/utils.js';
import { t as T, locale } from '../../lib/i18n.js';

const maandKey = (d) => d.toISOString().slice(0, 7);
const plusMaand = (key, n) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + n, 15); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const maandNaam = (key, opts = { month: 'long', year: 'numeric' }) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(locale(), opts); };

function Balken({ rijen, totaal }) {
    if (!rijen.length) return <p className="text-sm text-stone-500 px-4 py-3">{T("Nog niets")}</p>;
    const max = Math.max(...rijen.map(r => r[1]));
    return (
        <ul className="px-4 py-2 space-y-2">
            {rijen.map(([k, v]) => (
                <li key={k}>
                    <div className="flex justify-between text-sm"><span className="truncate">{k}</span><span className="tabular-nums font-medium">{euro(v)} <span className="text-stone-400 font-normal">· {Math.round(v / totaal * 100)}%</span></span></div>
                    <div className="h-2 mt-1 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden"><div className="h-full rounded-full bg-teal-600" style={{ width: (v / max * 100) + '%' }} /></div>
                </li>
            ))}
        </ul>
    );
}

export function Budget() {
    const { ownerId, me, actions } = useStore();
    const { confirm } = useUi();
    const [lijst, setLijst] = useState(null);
    const [maand, setMaand] = useState(todayKey().slice(0, 7));
    const [nieuw, setNieuw] = useState(null);
    useEffect(() => {
        if (!ownerId) return;
        return db.collection('aankopen').where('userId', '==', ownerId).onSnapshot(s => setLijst(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => setLijst([]));
    }, [ownerId]);
    const vanMaand = useMemo(() => (lijst || []).filter(a => (a.datum || '').startsWith(maand)).sort((a, b) => (b.datum || '').localeCompare(a.datum || '')), [lijst, maand]);
    const totaal = vanMaand.reduce((s, a) => s + num(a.bedrag), 0);
    const groep = (veld, leeg) => Object.entries(vanMaand.reduce((m, a) => { const k = a[veld] ? T(a[veld]) : leeg; m[k] = (m[k] || 0) + num(a.bedrag); return m; }, {})).sort((a, b) => b[1] - a[1]);
    const zesMaanden = Array.from({ length: 6 }, (_, i) => plusMaand(maand, i - 5)).map(k => [k, (lijst || []).filter(a => (a.datum || '').startsWith(k)).reduce((s, a) => s + num(a.bedrag), 0)]);
    const maxM = Math.max(1, ...zesMaanden.map(x => x[1]));
    const doel = num(me.budgetMaand);
    const bewaar = async (e) => {
        e.preventDefault();
        if (!(num(nieuw.bedrag) > 0)) return;
        await actions.bewaarAankoop({ naam: nieuw.naam.trim() || T("Boodschappen"), bedrag: num(nieuw.bedrag), winkel: nieuw.winkel, datum: nieuw.datum });
        actions.notify(T("Uitgave bewaard"));
        setNieuw(null);
    };
    const wis = async (a) => { if (await confirm({ title: T("Deze uitgave wissen?"), message: `${a.naam} · ${euro(a.bedrag)}`, confirmLabel: T("Wissen"), danger: true })) db.collection('aankopen').doc(a.id).delete(); };
    if (lijst === null) return <p className="text-sm text-stone-500">{T("Laden…")}</p>;
    return (
        <div className="space-y-5 max-w-3xl">
            <div className="flex items-center gap-2">
                <IconButton icon="ChevronLeft" label={T("Vorige maand")} onClick={() => setMaand(m => plusMaand(m, -1))} variant="outline" className="rounded-xl" />
                <p className="flex-1 text-center font-semibold capitalize">{maandNaam(maand)}</p>
                <IconButton icon="ChevronRight" label={T("Volgende maand")} onClick={() => setMaand(m => plusMaand(m, 1))} variant="outline" className="rounded-xl" />
            </div>
            <Card className="p-5">
                <p className="text-sm text-stone-500">{T("Uitgegeven")}</p>
                <p className="text-4xl font-extrabold tracking-tight tabular-nums">{euro(totaal)}</p>
                {doel > 0 && (
                    <>
                        <div className="mt-3 h-2.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden"><div className={cx('h-full rounded-full', totaal > doel ? 'bg-red-500' : totaal > doel * 0.85 ? 'bg-amber-500' : 'bg-teal-600')} style={{ width: Math.min(100, totaal / doel * 100) + '%' }} /></div>
                        <p className={cx('text-sm mt-1.5', totaal > doel ? 'text-red-600 font-semibold' : 'text-stone-500')}>{totaal > doel ? T("{0} boven je budget van {1}", euro(totaal - doel), euro(doel)) : T("Nog {0} over van je budget van {1}", euro(doel - totaal), euro(doel))}</p>
                    </>
                )}
                <div className="flex flex-wrap items-center gap-2 mt-4">
                    <Button size="sm" icon="Plus" onClick={() => setNieuw({ naam: '', bedrag: '', winkel: '', datum: maand === todayKey().slice(0, 7) ? todayKey() : maand + '-01' })}>{T("Uitgave toevoegen")}</Button>
                    <label className="flex items-center gap-2 text-sm text-stone-500 ml-auto">{T("Budget per maand")} €
                        <input type="number" min="0" step="10" inputMode="decimal" defaultValue={doel || ''} placeholder="—" onBlur={e => actions.setMine({ budgetMaand: num(e.target.value) || null })}
                            className="w-20 h-9 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 text-right" />
                    </label>
                </div>
            </Card>

            {nieuw && (
                <Card className="p-4">
                    <form onSubmit={bewaar} className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label={T("Wat?")}><Input autoFocus value={nieuw.naam} onChange={e => setNieuw({ ...nieuw, naam: e.target.value })} placeholder={T("Bv. Weekboodschappen")} /></Field>
                            <Field label={T("Bedrag (€)")}><Input inputMode="decimal" value={nieuw.bedrag} onChange={e => setNieuw({ ...nieuw, bedrag: e.target.value.replace(',', '.') })} placeholder="0,00" /></Field>
                        </div>
                        <Field label={T("Datum")}><Input type="date" value={nieuw.datum} onChange={e => setNieuw({ ...nieuw, datum: e.target.value })} /></Field>
                        <StorePicker value={nieuw.winkel} onChange={w => setNieuw({ ...nieuw, winkel: w })} />
                        <div className="flex gap-2"><Button variant="secondary" type="button" onClick={() => setNieuw(null)}>{T("Annuleren")}</Button><Button type="submit" icon="Check" disabled={!(num(nieuw.bedrag) > 0)} className="flex-1">{T("Bewaren")}</Button></div>
                    </form>
                </Card>
            )}

            <section>
                <SectionTitle>{T("Laatste 6 maanden")}</SectionTitle>
                <Card className="p-4">
                    <div className="flex items-end gap-2 h-36" role="img" aria-label={zesMaanden.map(([k, v]) => `${maandNaam(k, { month: 'long' })} ${euro(v)}`).join(', ')}>
                        {zesMaanden.map(([k, v]) => (
                            <button key={k} type="button" onClick={() => setMaand(k)} className="flex-1 h-full flex flex-col justify-end items-center gap-1 group" title={`${maandNaam(k)}: ${euro(v)}`}>
                                <span className="text-[11px] tabular-nums text-stone-500">{v ? Math.round(v) : ''}</span>
                                <span className={cx('w-full max-w-[44px] rounded-t-md', k === maand ? 'bg-teal-600' : 'bg-teal-200 dark:bg-teal-900 group-hover:bg-teal-300')} style={{ height: Math.max(v ? 4 : 0, v / maxM * 100) + '%' }} />
                                <span className={cx('text-xs capitalize', k === maand ? 'font-bold' : 'text-stone-500')}>{maandNaam(k, { month: 'short' })}</span>
                            </button>
                        ))}
                    </div>
                </Card>
            </section>

            {vanMaand.length === 0 ? (
                <Card><EmptyState icon="Wallet" title={T("Nog geen uitgaven deze maand")} text={T("Zet een prijs bij een product dat je toevoegt, of voeg hier zelf een uitgave toe.")} /></Card>
            ) : (
                <>
                    <div className="grid md:grid-cols-2 gap-4">
                        <section><SectionTitle>{T("Per winkel")}</SectionTitle><Card><Balken rijen={groep('winkel', T("Zonder winkel"))} totaal={totaal} /></Card></section>
                        <section><SectionTitle>{T("Per categorie")}</SectionTitle><Card><Balken rijen={groep('categorie', T("Overig"))} totaal={totaal} /></Card></section>
                    </div>
                    <section>
                        <SectionTitle>{T("Uitgaven")}</SectionTitle>
                        <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                            {vanMaand.map(a => (
                                <div key={a.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium truncate">{a.naam}</p>
                                        <p className="text-xs text-stone-500 truncate">{[new Date(a.datum).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }), a.winkel, a.doorNaam].filter(Boolean).join(' · ')}</p>
                                    </div>
                                    <span className="tabular-nums font-semibold">{euro(a.bedrag)}</span>
                                    <IconButton icon="X" label={T("Wissen")} size={15} className="w-8 h-8 text-stone-400" onClick={() => wis(a)} />
                                </div>
                            ))}
                        </Card>
                    </section>
                </>
            )}
        </div>
    );
}
