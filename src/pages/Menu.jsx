import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../lib/icons.jsx';
import { useStore } from '../state/store.jsx';
import { useUi } from '../state/ui.jsx';
import { Card, Button, Segmented, Sheet, Field, Input, Select, Textarea, EmptyState, IconButton, Stepper, Chip } from '../components/ui.jsx';
import { CATEGORIEEN_RECEPT, EENHEDEN_RECEPT } from '../lib/constants.js';
import { WatKanIkKoken, useKookIdeeen } from '../components/Koken.jsx';
import { serverApi } from '../lib/serverApi.js';
import { useSchermAan, schermAanMogelijk } from '../lib/schermAan.js';
import { KookModus, GekooktSheet, deelRecept } from '../components/Koken15.jsx';
import { ReceptAllergie, AllergenenKiezer } from '../components/Extras.jsx';
import { cx, mondayOf, addDays, dateKey, todayKey, weekdayLabel, emojiFor, formatAantal, isMenuEntry, ingredientMatches, num, round2, byName, smartMatch } from '../lib/utils.js';
import { t as T, locale } from '../lib/i18n.js';

export default function Menu() {
    const { canSee } = useStore();
    const { route, go } = useUi();
    const tabs = [canSee('weekmenu') && { id: 'week', label: T("Weekmenu"), icon: 'Calendar' }, canSee('recepten') && { id: 'recepten', label: T("Recepten"), icon: 'Book' }].filter(Boolean);
    if (!tabs.length) return <Card><EmptyState icon="Lock" title={T("Niet beschikbaar")} text={T("Het weekmenu en de recepten zijn uitgeschakeld voor je account.")} /></Card>;
    const tab = tabs.some(t => t.id === route.sub) ? route.sub : tabs[0].id;
    return (
        <div className="space-y-4">
            {tab === 'week' ? <Week /> : <Recipes />}
        </div>
    );
}

// ---------------- Weekmenu ----------------
// "Wie kookt vanavond?": per dag iemand aanduiden (gezinsleden en wie mee beheert). Bewaard op de voorraad (owner.koks).
function WieKookt({ dag }) {
    const { owner, gezinsleden, outgoingShares, incomingShares, isOwnAccount, user, actions, canSee } = useStore();
    const [open, setOpen] = useState(false);
    if (!canSee('wieKookt')) return null;
    const kok = (owner.koks || {})[dag] || '';
    const ik = (user && (user.displayName || user.email || '').split(/[ @]/)[0]) || T("Ik");
    const mensen = [...new Set([ik, ...gezinsleden.map(g => g.naam), ...(outgoingShares || []).filter(s => s.status === 'accepted').map(s => (s.acceptedName || s.sharedWithEmail || '').split(/[ @]/)[0]),
        ...(!isOwnAccount ? (incomingShares || []).map(s => (s.ownerName || s.ownerEmail || '').split(/[ @]/)[0]) : [])].filter(Boolean))];
    const zet = (n) => { const k = { ...(owner.koks || {}) }; if (n) k[dag] = n; else delete k[dag]; // oude dagen opruimen
        Object.keys(k).forEach(d => { if (d < dateKey(addDays(new Date(), -14))) delete k[d]; }); actions.setOwnerField({ koks: k }); setOpen(false); };
    return (
        <span className="relative print:hidden">
            <button type="button" onClick={() => setOpen(o => !o)} className={cx('h-7 px-2 rounded-full text-xs font-semibold flex items-center gap-1', kok ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200' : 'text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800')}>
                👩‍🍳 {kok || T("Wie kookt?")}
            </button>
            {open && (
                <div className="absolute right-0 top-8 z-20 w-44 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 shadow-lg p-1">
                    {mensen.map(n => <button key={n} type="button" onClick={() => zet(n)} className={cx('w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-stone-100 dark:hover:bg-stone-800', n === kok && 'font-bold')}>{n}</button>)}
                    {kok && <button type="button" onClick={() => zet('')} className="w-full text-left px-3 py-2 rounded-lg text-sm text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800">{T("Niemand")}</button>}
                </div>
            )}
        </span>
    );
}

export function Week() {
    const { items, menuEntries, recepten, actions, canSee } = useStore();
    const { ideeen, dringend } = useKookIdeeen();
    const { openPlan, openItem } = useUi();
    const [offset, setOffset] = useState(0);
    const [recipe, setRecipe] = useState(null);
    const mon = mondayOf(new Date(), offset);
    const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    const planned = [...menuEntries, ...items].filter(i => i.geplandeDatum);
    const label = offset === 0 ? T("Deze week") : offset === 1 ? T("Volgende week") : offset === -1 ? T("Vorige week") : `${weekdayLabel(mon, { day: 'numeric', month: 'short' })} – ${weekdayLabel(days[6], { day: 'numeric', month: 'short' })}`;

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2 print:hidden">
                <IconButton icon="ChevronLeft" label={T("Vorige week")} onClick={() => setOffset(o => o - 1)} variant="outline" className="rounded-xl" />
                <button type="button" onClick={() => setOffset(0)} className="flex-1 h-10 rounded-xl font-semibold text-stone-800 dark:text-stone-100">{label}</button>
                <IconButton icon="ChevronRight" label={T("Volgende week")} onClick={() => setOffset(o => o + 1)} variant="outline" className="rounded-xl" />
                <IconButton icon="Printer" label={T("Afdrukken")} onClick={() => window.print()} variant="outline" className="rounded-xl hidden sm:inline-flex" />
            </div>
            {canSee('opmaakMenu') && offset >= 0 && (() => {
                // Opmaak-weekmenu: lege dagen (vanaf vandaag) vullen met recepten die opmaken wat eerst op moet, daarna met die producten zelf.
                const vrij = days.map(dateKey).filter(k => k >= todayKey() && !planned.some(i => i.geplandeDatum === k));
                const vulAan = async () => {
                    const gepland = new Set(planned.filter(i => days.some(d => dateKey(d) === i.geplandeDatum)).map(i => i.receptId || i.id));
                    const gebruikt = new Set();
                    const plan = [];
                    for (const x of ideeen) {
                        if (plan.length >= vrij.length) break;
                        if (!x.gebruikt.length || gepland.has(x.r.id) || x.gebruikt.every(it => gebruikt.has(it.id))) continue;
                        plan.push({ recept: x.r }); x.gebruikt.forEach(it => gebruikt.add(it.id));
                    }
                    for (const it of dringend) {
                        if (plan.length >= vrij.length) break;
                        if (gebruikt.has(it.id) || it.geplandeDatum || isMenuEntry(it)) continue;
                        plan.push({ item: it }); gebruikt.add(it.id);
                    }
                    if (!plan.length) { actions.notify(T("Er moet niets dringend op. Goed bezig!")); return; }
                    const gedaan = [];
                    for (let i = 0; i < plan.length; i++) {
                        const p = plan[i], k = vrij[i];
                        if (p.recept) { const ref = await actions.addMenuEntry(k, p.recept.naam, { receptId: p.recept.id, emoji: '📖' }); gedaan.push({ menuId: ref && ref.id }); }
                        else { await actions.planItem(p.item, k); gedaan.push({ item: p.item }); }
                    }
                    actions.notify(gedaan.length === 1 ? T("1 dag ingevuld met wat eerst op moet") : T("{0} dagen ingevuld met wat eerst op moet", gedaan.length), 'success', {
                        label: T("Ongedaan"),
                        fn: async () => { for (const g of gedaan) { if (g.item) await actions.planItem(g.item, null); else if (g.menuId) await actions.unplan({ id: g.menuId, vriezerId: 'custom_menu', naam: '' }); } }
                    });
                };
                return vrij.length > 0 && (
                    <button type="button" onClick={vulAan} className="w-full h-11 px-3 rounded-xl bg-pink-50 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-900 text-sm font-semibold text-pink-800 dark:text-pink-200 flex items-center justify-center gap-2 print:hidden">
                        <Icon name="Sparkles" size={16} />{vrij.length === 1 ? T("Vul aan met wat eerst op moet (1 lege dag)") : T("Vul aan met wat eerst op moet ({0} lege dagen)", vrij.length)}
                    </button>
                );
            })()}
            <h2 className="hidden print:block text-xl font-bold">{T("Weekmenu")} {label.toLowerCase()}</h2>
            <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {days.map(d => {
                    const k = dateKey(d);
                    const isToday = k === todayKey();
                    const list = planned.filter(i => i.geplandeDatum === k);
                    return (
                        <Card key={k} className={cx('p-3 print:break-inside-avoid', isToday && 'ring-2 ring-pink-400/70 border-transparent', k < todayKey() && !list.length && 'opacity-60')}>
                            <div className="flex items-center gap-2">
                                <p className={cx('font-bold', isToday ? 'text-pink-600 dark:text-pink-400' : 'text-stone-900 dark:text-white')}>{weekdayLabel(d)}</p>
                                <p className="text-xs text-stone-400 flex-1">{isToday ? T("vandaag · ") : ''}{d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}</p>
                                <WieKookt dag={k} />
                                {list.length === 0 && <span className="text-sm text-stone-300 dark:text-stone-600 print:hidden">{T("niets gepland")}</span>}
                                <IconButton icon="Plus" label={T("Plannen op {0}", weekdayLabel(d))} onClick={() => openPlan({ date: d })} variant="soft" className="w-9 h-9 print:hidden" size={18} />
                            </div>
                            {list.length > 0 && <ul className="space-y-1 mt-2">
                                {list.map(i => {
                                    const rec = i.receptId && recepten.find(r => r.id === i.receptId);
                                    return (
                                        <li key={i.id} className="flex items-center gap-2 rounded-xl bg-stone-50 dark:bg-stone-800/60 pl-2">
                                            <button type="button" onClick={() => rec ? setRecipe(rec) : !isMenuEntry(i) && openItem(i.id)} className="flex-1 min-w-0 flex items-center gap-2 py-2 text-left">
                                                <span className="text-xl w-7 text-center">{emojiFor(i)}</span>
                                                <span className="min-w-0">
                                                    <span className="block font-medium truncate">{i.naam}</span>
                                                    {!isMenuEntry(i) && <span className="block text-xs text-stone-500">{formatAantal(i.aantal)} {T(i.eenheid)} {T("uit voorraad")}</span>}
                                                    {rec && <span className="block text-xs text-stone-500">{T("recept")} <ReceptAllergie recept={rec} klein /></span>}
                                                </span>
                                            </button>
                                            <IconButton icon="X" label={T("Van menu halen")} size={16} className="w-8 h-8 text-stone-400 print:hidden" onClick={() => actions.unplan(i)} />
                                        </li>
                                    );
                                })}
                            </ul>}
                        </Card>
                    );
                })}
            </div>
            <RecipeView recipe={recipe} onClose={() => setRecipe(null)} />
        </div>
    );
}

// ---------------- Recepten ----------------
const emptyRecipe = () => ({ naam: '', fotoUrl: '', personen: 4, categorie: 'Hoofdgerecht', ingredienten: [{ naam: '', aantal: '', eenheid: 'gram' }], stappen: [''] });

export function Recipes() {
    const { recepten, items } = useStore();
    const { receptOpen, clearRecept } = useUi();
    const [view, setView] = useState(null);
    useEffect(() => { if (receptOpen) { const r = recepten.find(x => x.id === receptOpen); if (r) setView(r); clearRecept(); } }, [receptOpen, recepten]);
    const [edit, setEdit] = useState(null); // {data, id}
    const [q, setQ] = useState('');
    const [cat, setCat] = useState(null);

    const withStock = useMemo(() => recepten.map(r => {
        const ing = (r.ingredienten || []).filter(i => i.naam);
        const have = ing.filter(i => items.some(it => ingredientMatches(it.naam, i.naam))).length;
        return { r, have, total: ing.length };
    }), [recepten, items]);
    const cats = [...new Set(recepten.map(r => r.categorie || 'Ander'))];
    const shown = withStock.filter(x => smartMatch(x.r.naam, q) && (!cat || (x.r.categorie || 'Ander') === cat))
        .sort((a, b) => (b.total ? b.have / b.total : 0) - (a.total ? a.have / a.total : 0) || byName(a.r, b.r));

    return (
        <div className="space-y-4">
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Icon name="Search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
                    <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={T("Zoek een recept…")} className="w-full h-11 pl-10 pr-3 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 outline-none focus:border-teal-500 text-[15px]" />
                </div>
                <Button icon="Plus" onClick={() => setEdit({ data: emptyRecipe() })}>{T("Recept")}</Button>
            </div>
            {!q && !cat && <WatKanIkKoken onOpen={setView} />}
            {cats.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4">
                    <Chip active={!cat} onClick={() => setCat(null)}>{T("Alles")}</Chip>
                    {cats.map(c => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{T(c)}</Chip>)}
                </div>
            )}
            {recepten.length === 0 ? (
                <Card><EmptyState icon="Book" title={T("Nog geen recepten")} text={T("Bewaar je favoriete gerechten. De app toont dan welke ingrediënten je al in huis hebt.")} action={<Button icon="Plus" onClick={() => setEdit({ data: emptyRecipe() })}>{T("Eerste recept")}</Button>} /></Card>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {shown.map(({ r, have, total }) => (
                        <button key={r.id} type="button" onClick={() => setView(r)} className="text-left rounded-2xl overflow-hidden bg-white dark:bg-stone-900 border border-stone-200/70 dark:border-stone-800 hover:border-teal-300 dark:hover:border-teal-800 transition-colors">
                            <div className="aspect-[4/3] bg-stone-100 dark:bg-stone-800 bg-cover bg-center flex items-center justify-center text-stone-300 dark:text-stone-600" style={r.fotoUrl ? { backgroundImage: `url("${r.fotoUrl.replace(/"/g, '')}")` } : undefined}>
                                {!r.fotoUrl && <Icon name="Utensils" size={30} />}
                            </div>
                            <div className="p-3">
                                <p className="font-semibold text-sm leading-tight line-clamp-2 text-stone-900 dark:text-white">{r.naam}</p>
                                {total > 0 && <p className={cx('text-xs mt-1 font-medium', have === total ? 'text-emerald-600' : 'text-stone-500')}>{have}/{total} {T("in huis")}</p>}
                                <ReceptAllergie recept={r} klein />
                            </div>
                        </button>
                    ))}
                </div>
            )}
            <RecipeView recipe={view && recepten.find(r => r.id === view.id)} onClose={() => setView(null)} onEdit={(r) => { setView(null); setEdit({ data: JSON.parse(JSON.stringify({ ...emptyRecipe(), ...r, fotoUrl: r.fotoUrl || '', ingredienten: r.ingredienten || [], stappen: r.stappen || [] })), id: r.id }); }} />
            {edit && <RecipeForm initial={edit.data} id={edit.id} onClose={() => setEdit(null)} />}
        </div>
    );
}

function RecipeView({ recipe, onClose, onEdit }) {
    const { items, shopping, actions, canSee } = useStore();
    const { confirm } = useUi();
    const [persons, setPersons] = useState(null);
    const [planning, setPlanning] = useState(false);
    const [schermAan, setSchermAan] = useSchermAan();
    const [kook, setKook] = useState(false);
    const [gekookt, setGekookt] = useState(false);
    useEffect(() => { if (!recipe) setSchermAan(false); }, [recipe]);
    if (!recipe) return null;
    const p = persons || recipe.personen || 4;
    const ratio = p / (recipe.personen || 4);
    const ing = (recipe.ingredienten || []).filter(i => i.naam).map(i => ({ ...i, inHuis: items.find(it => ingredientMatches(it.naam, i.naam)) }));
    const missing = ing.filter(i => !i.inHuis && !shopping.some(s => !s.checked && ingredientMatches(s.naam, i.naam)));
    const close = () => { setPersons(null); setPlanning(false); setSchermAan(false); onClose(); };
    const addMissing = async () => {
        for (const i of missing) await actions.addShopping({ naam: i.naam, aantal: i.aantal ? round2(num(i.aantal) * ratio) || 1 : 1, eenheid: i.eenheid === 'naar smaak' ? 'stuks' : i.eenheid });
        actions.notify(T("{0} ingrediënten op je lijstje gezet", missing.length));
    };
    return (
        <Sheet open onClose={close} size="lg" title={recipe.naam} subtitle={T(recipe.categorie)}>
            {recipe.fotoUrl && <div className="-mx-5 -mt-1 mb-4 h-48 sm:h-60 bg-cover bg-center" style={{ backgroundImage: `url("${recipe.fotoUrl.replace(/"/g, '')}")` }} />}
            <ReceptAllergie recept={recipe} />
            {canSee('kookmodus') && (recipe.stappen || []).some(Boolean) && (
                <button type="button" onClick={() => setKook(true)} className="w-full mb-2 h-12 px-4 rounded-2xl flex items-center gap-3 text-left font-semibold bg-teal-600 hover:bg-teal-700 text-white">
                    <Icon name="Pot" size={20} /><span className="flex-1">{T("Start kookmodus")}</span><span className="text-xs font-medium opacity-80">{T("stap voor stap, met timers")}</span>
                </button>
            )}
            <button type="button" aria-pressed={schermAan}
                onClick={() => schermAanMogelijk() ? setSchermAan(v => !v) : actions.notify(T("Je toestel of browser kan het scherm niet aan houden. Op iPhone werkt het vanaf iOS 16.4; zet eventueel de automatische vergrendeling even langer."), 'error')}
                className={cx('w-full mb-3 h-12 px-4 rounded-2xl flex items-center gap-3 text-left font-semibold transition-colors',
                    schermAan ? 'bg-amber-400 text-stone-900 shadow-sm' : 'bg-amber-50 text-amber-900 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-100')}>
                <Icon name="Sun" size={20} />
                <span className="flex-1">{schermAan ? T("Scherm blijft aan") : T("Scherm aan laten tijdens het koken")}</span>
                <span className={cx('text-xs font-bold px-2 py-0.5 rounded-full', schermAan ? 'bg-stone-900/15' : 'bg-amber-200/70 dark:bg-amber-900/60')}>{schermAan ? T("AAN") : T("UIT")}</span>
            </button>
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60">
                <span className="font-semibold">{T("Personen")}</span>
                <Stepper value={p} onChange={v => setPersons(Math.max(1, Math.round(num(v, 1))))} min={1} step={1} size="sm" className="w-32" />
            </div>
            <h3 className="font-semibold mt-5 mb-2">{T("Ingrediënten")}</h3>
            <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {ing.map((i, idx) => (
                    <li key={idx} className="flex items-center gap-3 py-2">
                        <span className={cx('w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0', i.inHuis ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-stone-100 dark:bg-stone-800')}>{i.inHuis && <Icon name="Check" size={12} strokeWidth={3} />}</span>
                        <span className="flex-1">{i.naam}{i.inHuis && <span className="text-xs text-stone-400 ml-1.5">{T("in huis")}</span>}</span>
                        <span className="text-sm font-semibold text-stone-600 dark:text-stone-300 tabular-nums">{i.aantal !== '' && i.aantal != null ? formatAantal(round2(num(i.aantal) * ratio)) + ' ' : ''}{T(i.eenheid)}</span>
                    </li>
                ))}
            </ul>
            <div className="flex flex-wrap gap-2 mt-3">
                {missing.length > 0 && <Button size="sm" variant="soft" icon="Cart" onClick={addMissing}>{missing.length} {T("ontbrekende op lijstje")}</Button>}
                {canSee('weekmenu') && <Button size="sm" variant="secondary" icon="Calendar" onClick={() => setPlanning(v => !v)}>{T("Inplannen")}</Button>}
                {canSee('gekookt') && ing.some(i => i.inHuis) && <Button size="sm" variant="secondary" icon="Check" onClick={() => setGekookt(true)}>{T("Ik heb dit gekookt")}</Button>}
                {canSee('receptDelen') && <Button size="sm" variant="secondary" icon="Share" onClick={() => deelRecept(recipe, actions.notify)}>{T("Delen")}</Button>}
            </div>
            {kook && <KookModus recipe={recipe} persons={p} onClose={() => setKook(false)} />}
            {gekookt && <GekooktSheet recipe={recipe} persons={p} onClose={() => setGekookt(false)} />}
            {planning && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-3">
                    {Array.from({ length: 8 }, (_, n) => addDays(new Date(), n)).map(d => (
                        <button key={dateKey(d)} type="button" onClick={async () => { await actions.addMenuEntry(dateKey(d), recipe.naam, { receptId: recipe.id, emoji: '📖' }); actions.notify(T("Ingepland op {0}", weekdayLabel(d).toLowerCase())); setPlanning(false); }}
                            className="h-10 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-pink-50 dark:hover:bg-pink-950/40 text-sm font-medium">{dateKey(d) === todayKey() ? T("Vandaag") : weekdayLabel(d, { weekday: 'short', day: 'numeric' })}</button>
                    ))}
                </div>
            )}
            {(recipe.stappen || []).length > 0 && (
                <>
                    <h3 className="font-semibold mt-6 mb-2">{T("Bereiding")}</h3>
                    <ol className="space-y-3">
                        {recipe.stappen.map((s, i) => (
                            <li key={i} className="flex gap-3"><span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span><p className="text-stone-700 dark:text-stone-300 leading-relaxed whitespace-pre-line">{s}</p></li>
                        ))}
                    </ol>
                </>
            )}
            {onEdit && (
                <div className="flex gap-2 mt-6">
                    <Button variant="danger-soft" icon="Trash" onClick={async () => { if (await confirm({ title: T("Recept verwijderen?"), message: recipe.naam, confirmLabel: T("Verwijderen"), danger: true })) { await actions.deleteRecipe(recipe); close(); } }}>{T("Verwijder")}</Button>
                    <Button variant="secondary" icon="Edit" className="flex-1" onClick={() => onEdit(recipe)}>{T("Bewerken")}</Button>
                </div>
            )}
        </Sheet>
    );
}

function RecipeForm({ initial, id, onClose }) {
    const { actions, canSee, globalSettings } = useStore();
    const [link, setLink] = useState('');
    const [laden, setLaden] = useState(false);
    const server = globalSettings.push && globalSettings.push.fotoUrl;
    // Recept van een receptensite overnemen (de server leest de pagina, want de browser mag dat niet)
    const importeer = async () => {
        if (!/^https?:\/\//i.test(link.trim())) { actions.notify(T("Plak een volledige link, die begint met https://"), 'error'); return; }
        setLaden(true);
        try {
            const j = await serverApi(server, '/recept?url=' + encodeURIComponent(link.trim()));
            setR(x => ({ ...x, naam: j.naam || x.naam, fotoUrl: j.fotoUrl || x.fotoUrl, personen: j.personen || x.personen,
                ingredienten: (j.ingredienten || []).length ? j.ingredienten.map(i => ({ naam: i.naam || '', aantal: i.aantal || '', eenheid: EENHEDEN_RECEPT.includes(i.eenheid) ? i.eenheid : (i.eenheid || 'stuks') })) : x.ingredienten,
                stappen: (j.stappen || []).length ? j.stappen : x.stappen, bron: link.trim() }));
            actions.notify(T("Recept overgenomen. Kijk het even na en bewaar."));
            setLink('');
        } catch (e) { actions.notify(T("Importeren lukte niet: ") + e.message, 'error'); }
        setLaden(false);
    };
    const [r, setR] = useState(initial);
    const [saving, setSaving] = useState(false);
    const set = (patch) => setR(x => ({ ...x, ...patch }));
    const setIng = (idx, patch) => set({ ingredienten: r.ingredienten.map((i, j) => j === idx ? { ...i, ...patch } : i) });
    const setStep = (idx, val) => set({ stappen: r.stappen.map((s, j) => j === idx ? val : s) });
    const save = async () => {
        if (!r.naam.trim()) return;
        setSaving(true);
        try { await actions.saveRecipe(r, id); onClose(); } catch (e) { actions.notify(T("Opslaan mislukt"), 'error'); } finally { setSaving(false); }
    };
    return (
        <Sheet open onClose={onClose} size="lg" title={id ? T("Recept bewerken") : T("Nieuw recept")} footer={
            <div className="flex gap-2"><Button variant="secondary" onClick={onClose}>{T("Annuleren")}</Button><Button className="flex-1" icon="Check" onClick={save} disabled={saving || !r.naam.trim()}>{T("Opslaan")}</Button></div>
        }>
            <div className="space-y-4">
                {!id && canSee('receptImport') && (
                    <div className="rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900 p-3">
                        <p className="text-sm font-semibold flex items-center gap-2"><Icon name="Link" size={15} className="text-teal-600" />{T("Importeren via een link")}</p>
                        {server ? (
                            <div className="flex gap-2 mt-2">
                                <Input value={link} onChange={e => setLink(e.target.value)} placeholder={T("Plak de link van een receptensite")} inputMode="url" className="flex-1 min-w-0" />
                                <Button onClick={importeer} disabled={laden || !link.trim()} icon={laden ? undefined : 'Download'}>{laden ? T("Bezig…") : T("Haal op")}</Button>
                            </div>
                        ) : <p className="text-xs text-stone-500 mt-1">{T("Dit werkt via de server van Voorraad., die nog niet bereikbaar is. Vraag de beheerder.")}</p>}
                    </div>
                )}
                <Field label={T("Naam")}><Input value={r.naam} onChange={e => set({ naam: e.target.value })} placeholder={T("Bv. Spaghetti bolognese")} autoFocus={!id && !canSee('receptImport')} /></Field>
                <div className="grid grid-cols-2 gap-3">
                    <Field label={T("Categorie")}><Select value={r.categorie} onChange={e => set({ categorie: e.target.value })}>{CATEGORIEEN_RECEPT.map(c => <option key={c} value={c}>{T(c)}</option>)}</Select></Field>
                    <Field group label={T("Personen")}><Stepper value={r.personen} onChange={v => set({ personen: v })} min={1} step={1} /></Field>
                </div>
                <Field label={T("Foto (link, optioneel)")}><Input value={r.fotoUrl} onChange={e => set({ fotoUrl: e.target.value })} placeholder={T("https://…")} inputMode="url" /></Field>
                <div>
                    <p className="text-xs font-semibold text-stone-500 mb-1.5">{T("Ingrediënten")}</p>
                    <div className="space-y-2">
                        {r.ingredienten.map((i, idx) => (
                            <div key={idx} className="flex gap-1.5">
                                <Input value={i.naam} onChange={e => setIng(idx, { naam: e.target.value })} placeholder={T("Ingrediënt")} className="flex-1 min-w-0" />
                                <div className="w-16 flex-none"><Input value={i.aantal} onChange={e => setIng(idx, { aantal: e.target.value.replace(',', '.') })} placeholder="#" inputMode="decimal" className="text-center px-1" /></div>
                                <div className="w-28 flex-none"><Select value={i.eenheid} onChange={e => setIng(idx, { eenheid: e.target.value })} className="px-2">{EENHEDEN_RECEPT.map(u => <option key={u} value={u}>{T(u)}</option>)}{!EENHEDEN_RECEPT.includes(i.eenheid) && <option>{i.eenheid}</option>}</Select></div>
                                <IconButton icon="X" label={T("Verwijder ingrediënt")} size={16} onClick={() => set({ ingredienten: r.ingredienten.filter((_, j) => j !== idx) })} className="w-11 h-11 text-stone-400" />
                            </div>
                        ))}
                    </div>
                    <Button size="sm" variant="ghost" icon="Plus" className="mt-1" onClick={() => set({ ingredienten: [...r.ingredienten, { naam: '', aantal: '', eenheid: 'gram' }] })}>{T("Ingrediënt")}</Button>
                </div>
                {canSee('allergenen') && <div>
                    <p className="text-xs font-semibold text-stone-500 mb-1">{T("Allergenen")}</p>
                    <p className="text-xs text-stone-400 mb-1.5">{T("De app herkent de meeste vanzelf uit de ingrediënten. Duid hier aan wat er nog in zit.")}</p>
                    <AllergenenKiezer value={r.allergenen || []} onChange={a => set({ allergenen: a })} />
                </div>}
                <div>
                    <p className="text-xs font-semibold text-stone-500 mb-1.5">{T("Bereiding")}</p>
                    <div className="space-y-2">
                        {r.stappen.map((s, idx) => (
                            <div key={idx} className="flex gap-1.5 items-start">
                                <span className="w-6 h-6 mt-2.5 rounded-full bg-stone-100 dark:bg-stone-800 text-xs font-bold flex items-center justify-center flex-shrink-0">{idx + 1}</span>
                                <Textarea rows={2} value={s} onChange={e => setStep(idx, e.target.value)} placeholder={T("Beschrijf de stap…")} className="flex-1 min-h-[64px]" />
                                <IconButton icon="X" label={T("Verwijder stap")} size={16} onClick={() => set({ stappen: r.stappen.filter((_, j) => j !== idx) })} className="w-11 h-11 text-stone-400" />
                            </div>
                        ))}
                    </div>
                    <Button size="sm" variant="ghost" icon="Plus" className="mt-1" onClick={() => set({ stappen: [...r.stappen, ''] })}>{T("Stap")}</Button>
                </div>
            </div>
        </Sheet>
    );
}
