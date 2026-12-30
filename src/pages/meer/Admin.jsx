import React, { useEffect, useState } from 'react';
import Icon, { ICON_NAMES } from '../../lib/icons.jsx';
import { db } from '../../lib/firebase.js';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, Toggle, Select, Input, Textarea, Field, IconButton, EmptyState, Chip } from '../../components/ui.jsx';
import { TYPES, TOUR_COLORS, TOUR_TONE, DEFAULT_TOUR_STEPS, TOUR_VERSION, RIGHTS, RIGHT_GROUPS, RIGHT_PRESETS } from '../../lib/constants.js';

const TOUR_PAGES = [['', 'Geen'], ['voorraad/vriezer', 'Vriezer'], ['voorraad/frig', 'Frigo'], ['voorraad/voorraad', 'Stock'], ['lijst', 'Boodschappen'], ['menu/week', 'Weekmenu'], ['menu/recepten', 'Recepten'], ['meer', 'Instellingen']];
import { TALEN } from '../../lib/i18n.js';
import { tabAan, tabPatch } from '../../lib/tabs.js';
import { cx, formatDateTime, gezienOp, sortLocaties, byName, emojiFor, formatAantal, smartMatch, tourKey } from '../../lib/utils.js';

export const TAB_OPTIONS = RIGHTS.map(r => [r.id, r.label]);

export function Gebruikers() {
    const { actions } = useStore();
    const { confirm } = useUi();
    return (
        <div className="space-y-3">
            <UserList extra={<Button variant="secondary" onClick={async () => { if (await confirm({ title: 'Rondleiding resetten voor iedereen?', message: 'Alle gebruikers zien de rondleiding opnieuw bij de volgende keer openen.', confirmLabel: 'Resetten', danger: true })) actions.resetTourForEveryone(); }}>Reset tour</Button>} />
        </div>
    );
}

// Lijst van gebruikers met snelle acties: wisselen, dashboard en rechten. Gebruikt op de
// pagina Gebruikers en in de admin-snelknop bovenaan.
export function UserList({ extra, onNavigate, autoFocus, dashPath = 'meer/dashboard' }) {
    const { usersList, ownerId, user, actions } = useStore();
    const { go } = useUi();
    const [open, setOpen] = useState(null);
    const [q, setQ] = useState('');
    const list = usersList.filter(u => smartMatch(u.email || u.displayName || '', q))
        .sort((a, b) => (b.id === ownerId) - (a.id === ownerId) || (b.id === user.uid) - (a.id === user.uid));
    const nav = (path) => { go(path); onNavigate && onNavigate(); };
    const toggleTab = (u, tab) => {
        const hidden = u.hiddenTabs || [];
        actions.setUserField(u.id, { hiddenTabs: hidden.includes(tab) ? hidden.filter(t => t !== tab) : [...hidden, tab] });
    };
    return (
        <>
            <div className="flex gap-2">
                <Input type="search" autoFocus={autoFocus} value={q} onChange={e => setQ(e.target.value)} placeholder={`Zoek in ${usersList.length} gebruikers…`} className="flex-1" />
                {extra}
            </div>
            <Card className="overflow-hidden divide-y divide-stone-100 dark:divide-stone-800 mt-3">
                {list.map(u => {
                    const isOpen = open === u.id;
                    const active = u.id === ownerId;
                    return (
                        <div key={u.id} className={cx(active && 'bg-teal-50/50 dark:bg-teal-950/20')}>
                            <div className="flex items-center gap-1 pl-4 pr-2 py-2">
                                <span className={cx('w-2.5 h-2.5 rounded-full flex-shrink-0 mr-2', u.disabled ? 'bg-red-500' : 'bg-emerald-500')} title={u.disabled ? 'Geblokkeerd' : 'Actief'} />
                                <button type="button" onClick={() => setOpen(isOpen ? null : u.id)} className="flex-1 min-w-0 text-left py-1">
                                    <span className="block font-medium truncate">{u.email || u.displayName || u.id}{u.id === user.uid && <span className="text-xs text-stone-400"> (jij)</span>}</span>
                                    <span className="block text-xs text-stone-400 truncate">{active ? 'je bekijkt deze voorraad · ' : ''}laatst gezien {gezienOp(u) ? formatDateTime(gezienOp(u)) : 'nooit'}</span>
                                </button>
                                {active
                                    ? <span className="h-9 px-3 rounded-xl text-xs font-bold bg-teal-600 text-white flex items-center">Actief</span>
                                    : <Button size="sm" variant="soft" icon="Swap" onClick={() => { actions.switchAccount(u.id); nav('voorraad'); }}>Wissel</Button>}
                                <IconButton icon="Dashboard" label="Dashboard" onClick={() => nav(dashPath + '/' + u.id)} />
                                <IconButton icon={isOpen ? 'ChevronUp' : 'Settings'} label="Rechten bewerken" onClick={() => setOpen(isOpen ? null : u.id)} className={cx(isOpen && 'bg-stone-100 dark:bg-stone-800')} />
                            </div>
                            {isOpen && (
                                <div className="px-4 pb-4 bg-stone-50/70 dark:bg-stone-800/30 border-t border-stone-100 dark:border-stone-800">
                                    <UserRights u={u} />
                                </div>
                            )}
                        </div>
                    );
                })}
                {list.length === 0 && <p className="p-4 text-sm text-stone-500">Geen gebruikers gevonden.</p>}
            </Card>
        </>
    );
}

// Alle rechten/instellingen van één gebruiker.
export function UserRights({ u }) {
    const { user, actions } = useStore();
    const hidden = u.hiddenTabs || [];
    const setHidden = (list) => actions.setUserField(u.id, { hiddenTabs: list });
    const toggle = (id, allowed) => setHidden(allowed ? hidden.filter(t => t !== id) : [...new Set([...hidden, id])]);
    const preset = RIGHT_PRESETS.find(p => p.hidden.length === hidden.length && p.hidden.every(h => hidden.includes(h)));
    return (
        <div className="space-y-4">
            <div className="pt-3">
                <p className="text-xs font-semibold text-stone-500 mb-1.5">Snel instellen</p>
                <div className="grid grid-cols-3 gap-2">
                    {RIGHT_PRESETS.map(p => (
                        <button key={p.id} type="button" onClick={() => setHidden(p.hidden)}
                            className={cx('h-14 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold', preset && preset.id === p.id ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200' : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300')}>
                            <Icon name={p.icon} size={17} />{p.label}
                        </button>
                    ))}
                </div>
            </div>
            {RIGHT_GROUPS.map(g => (
                <div key={g}>
                    <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{g}</p>
                    <div className="divide-y divide-stone-100 dark:divide-stone-800">
                        {RIGHTS.filter(r => r.group === g).map(r => (
                            <div key={r.id} className="flex items-center gap-3">
                                <Icon name={r.icon} size={17} className={hidden.includes(r.id) ? 'text-stone-300' : 'text-teal-600'} />
                                <div className="flex-1 min-w-0"><Toggle checked={!hidden.includes(r.id)} onChange={c => toggle(r.id, c)} label={r.label} description={r.desc} /></div>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
            <div>
                <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Taal</p>
                <div className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                        <p className="text-sm font-medium">Taal van de app</p>
                        <p className="text-xs text-stone-500">Wordt meteen toegepast op al de toestellen van deze gebruiker.</p>
                    </div>
                    <Select className="h-9 w-40 text-sm" value={u.taal || 'nl'} onChange={e => actions.setUserField(u.id, { taal: e.target.value })}>
                        {TALEN.map(x => <option key={x.id} value={x.id}>{x.vlag} {x.naam}</option>)}
                    </Select>
                </div>
                <Toggle checked={!u.taalVast} onChange={c => actions.setUserField(u.id, { taalVast: !c })} label="Mag zelf een taal kiezen" description={u.taalVast ? 'Uit: de keuzelijst bij Instellingen is weg en de app blijft in de taal hierboven.' : 'De gebruiker kan wisselen bij Instellingen → Jouw app.'} />
            </div>
            <div>
                <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Tabbladen onderaan</p>
                <p className="text-xs text-stone-500 mt-1">Welke tabbladen staan in de balk onderaan bij deze gebruiker? Wat uit staat, vindt hij nog in het menu linksboven. Wil je dat iets helemaal weg is, zet dan het recht uit.</p>
                {[...TYPES.map(t => ({ id: t.id, label: t.label, icon: t.icon, extra: t.extra })), { id: 'lijst', label: 'Boodschappen', icon: 'Cart' }].map(t => (
                    <div key={t.id} className="flex items-center gap-3">
                        <Icon name={t.icon} size={18} className="text-stone-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0"><Toggle checked={tabAan(u, t.id)} onChange={c => actions.setUserField(u.id, tabPatch(u, t.id, c))}
                            label={t.label} description={t.extra ? 'Enkel als de gebruiker deze soort aanzette' : undefined} /></div>
                    </div>
                ))}
                <div className="mt-1 rounded-xl bg-purple-50 dark:bg-purple-950/30 px-3">
                    <Toggle checked={!u.tabsVast} onChange={c => actions.setUserField(u.id, { tabsVast: !c })} label="Mag de tabbladen zelf aanpassen"
                        description={u.tabsVast ? 'Uit: de gebruiker ziet bij Instellingen "Ingesteld door de beheerder" en kan niets wijzigen.' : 'De gebruiker kan dit ook zelf wijzigen bij Instellingen → Tabbladen onderaan.'} />
                </div>
            </div>
            <div>
                <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Weergave & account</p>
                <Toggle checked={!!u.showBalans} onChange={c => actions.setUserField(u.id, { showBalans: c })} label="Controle-modus aan" />
                <Toggle checked={!!u.showHelpButton} onChange={c => actions.setUserField(u.id, { showHelpButton: c })} label="Hulpknop tonen" description="Toont een ?-knop bovenaan om de rondleiding te openen" />
                <Toggle checked={!!u.tourDisabled} onChange={c => actions.setUserField(u.id, { tourDisabled: c })} label="Rondleiding uitschakelen" />
                <Toggle checked={u.notificationsEnabled !== false} onChange={c => actions.setUserField(u.id, { notificationsEnabled: c })} label="Meldingen toestaan" />
                <Toggle checked={!!u.darkMode} onChange={c => actions.setUserField(u.id, { darkMode: c })} label="Donker thema" />
                {u.id !== user.uid && <Toggle checked={!!u.disabled} onChange={c => actions.setUserField(u.id, { disabled: c })} label="Account blokkeren" description="De gebruiker kan de app niet meer gebruiken" />}
            </div>
            <div className="flex items-center justify-between gap-2">
                <Button size="sm" variant="ghost" icon="Help" onClick={() => { actions.setUserField(u.id, { hasSeenTutorial: false, tourDisabled: false }); actions.notify('Rondleiding staat klaar'); }}>Toon tour opnieuw</Button>
                <p className="text-[11px] font-mono text-stone-400 truncate">{u.id}</p>
            </div>
        </div>
    );
}

export function Dashboard({ basePath = 'meer/dashboard' }) {
    const { usersList, actions, ownerId } = useStore();
    const { route, go } = useUi();
    const uid = route.extra || '';
    const [data, setData] = useState(null);
    const [openLades, setOpenLades] = useState(new Set());
    useEffect(() => {
        if (!uid) { setData(null); return; }
        let live = true;
        setData('loading'); setOpenLades(new Set());
        const q = (c) => db.collection(c).where('userId', '==', uid).get().then(s => s.docs.map(d => ({ id: d.id, ...d.data() })));
        Promise.all([q('vriezers'), q('lades'), q('items')]).then(([v, l, i]) => live && setData({ v, l, i })).catch(() => live && setData({ v: [], l: [], i: [] }));
        return () => { live = false; };
    }, [uid]);
    return (
        <div className="space-y-4">
            <Select value={uid} onChange={e => go(basePath + '/' + e.target.value)}>
                <option value="">Kies een gebruiker…</option>
                {usersList.map(u => <option key={u.id} value={u.id}>{u.email || u.displayName || u.id}</option>)}
            </Select>
            {data === 'loading' && <div className="h-40 rounded-2xl bg-stone-200/60 dark:bg-stone-800/60 animate-pulse" />}
            {data && data !== 'loading' && (
                data.v.length === 0 ? <Card><EmptyState icon="Box" title="Nog geen locaties" /></Card> : (
                    <>
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-stone-500">{data.i.filter(i => i.vriezerId !== 'custom_menu').length} producten in {data.v.length} locaties</p>
                            {uid !== ownerId && <Button size="sm" variant="soft" icon="Swap" onClick={() => { actions.switchAccount(uid); go('voorraad'); }}>Beheer deze voorraad</Button>}
                        </div>
                        {TYPES.map(t => {
                            const locs = sortLocaties(data.v.filter(v => (v.type || 'vriezer') === t.id));
                            if (!locs.length) return null;
                            return (
                                <section key={t.id}>
                                    <h3 className="text-[13px] font-semibold uppercase tracking-wide text-stone-500 mb-2 flex items-center gap-1.5"><Icon name={t.icon} size={14} />{t.label}</h3>
                                    <div className="space-y-2">
                                        {locs.map(loc => (
                                            <Card key={loc.id} className="overflow-hidden">
                                                <p className="px-4 pt-3 pb-1 font-semibold">{loc.naam}</p>
                                                {data.l.filter(l => l.vriezerId === loc.id).sort(byName).map(l => {
                                                    const li = data.i.filter(i => i.ladeId === l.id).sort(byName);
                                                    const o = openLades.has(l.id);
                                                    return (
                                                        <div key={l.id} className="border-t border-stone-100 dark:border-stone-800">
                                                            <button type="button" onClick={() => setOpenLades(s => { const n = new Set(s); n.has(l.id) ? n.delete(l.id) : n.add(l.id); return n; })} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-left">
                                                                <Icon name={o ? 'ChevronDown' : 'ChevronRight'} size={16} className="text-stone-400" />{l.naam}<span className="text-xs text-stone-400">{li.length}</span>
                                                            </button>
                                                            {o && <ul className="pb-2">{li.map(i => <li key={i.id} className="flex items-center gap-2 px-10 py-1 text-sm"><span>{emojiFor(i)}</span><span className="flex-1 truncate">{i.naam}</span><span className="text-stone-500 tabular-nums">{formatAantal(i.aantal)} {i.eenheid}</span></li>)}</ul>}
                                                        </div>
                                                    );
                                                })}
                                            </Card>
                                        ))}
                                    </div>
                                </section>
                            );
                        })}
                    </>
                )
            )}
        </div>
    );
}

export function TourEditor() {
    const { globalSettings, actions } = useStore();
    const [steps, setSteps] = useState(() => JSON.parse(JSON.stringify(globalSettings.tourSteps || DEFAULT_TOUR_STEPS)));
    const set = (i, patch) => setSteps(s => s.map((x, j) => j === i ? { ...x, ...patch } : x));
    const mv = (i, d) => setSteps(s => { const a = [...s]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; });
    // Elke stap krijgt een vaste sleutel, zodat de app weet wie welke stap al zag (ook na het aanpassen van de titel).
    const save = async (list = steps) => { await actions.setGlobal('tourSteps', { steps: list.map(s => ({ ...s, id: tourKey(s) })), versie: TOUR_VERSION, nieuweTonen: globalSettings.tourNieuweTonen !== false }); actions.notify('Rondleiding opgeslagen'); };
    const outdated = (globalSettings.tourVersie || 0) < TOUR_VERSION && globalSettings.tourSteps !== DEFAULT_TOUR_STEPS;
    return (
        <div className="space-y-3">
            <Card className="px-4 py-1">
                <Toggle checked={globalSettings.tourNieuweTonen !== false} onChange={c => actions.setGlobal('tourSteps', { nieuweTonen: c })}
                    label="Nieuwe stappen automatisch tonen" description="Voeg je een stap toe, dan krijgt wie de rondleiding al zag enkel die nieuwe stap(pen) te zien." />
            </Card>
            {outdated && (
                <Card className="p-4 border-teal-300 bg-teal-50/70 dark:bg-teal-950/30 dark:border-teal-800 flex flex-wrap items-center gap-3">
                    <Icon name="Sparkles" size={20} className="text-teal-700" />
                    <p className="flex-1 text-sm"><b>Er is een nieuwe versie van de rondleiding</b> ({DEFAULT_TOUR_STEPS.length} stappen, met scannen, opmaken, kaart, etiketten, foto's, gezinsleden en meldingen). Je huidige rondleiding heeft {steps.length} stappen.</p>
                    <Button size="sm" icon="Check" onClick={async () => { const d = JSON.parse(JSON.stringify(DEFAULT_TOUR_STEPS)); setSteps(d); await save(d); }}>Nieuwe gebruiken</Button>
                </Card>
            )}
            {steps.map((s, i) => (
                <Card key={i} className="p-4 space-y-3">
                    <div className="flex items-center gap-2">
                        <span className={cx('w-9 h-9 rounded-xl flex items-center justify-center', TOUR_TONE[s.colorName] || TOUR_TONE.blue)}><Icon name={s.icon} size={18} /></span>
                        <p className="font-semibold flex-1">Stap {i + 1}</p>
                        <IconButton icon="ChevronUp" label="Omhoog" onClick={() => mv(i, -1)} disabled={i === 0} />
                        <IconButton icon="ChevronDown" label="Omlaag" onClick={() => mv(i, 1)} disabled={i === steps.length - 1} />
                        <IconButton icon="Trash" label="Verwijder stap" className="text-red-500" onClick={() => setSteps(st => st.filter((_, j) => j !== i))} />
                    </div>
                    <Field label="Titel"><Input value={s.title} onChange={e => set(i, { title: e.target.value })} /></Field>
                    <Field label="Tekst"><Textarea rows={3} value={s.content} onChange={e => set(i, { content: e.target.value })} /></Field>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Icoon"><Select value={s.icon} onChange={e => set(i, { icon: e.target.value })}>{!ICON_NAMES.includes(s.icon) && <option>{s.icon}</option>}{ICON_NAMES.map(n => <option key={n}>{n}</option>)}</Select></Field>
                        <Field label="Kleur"><Select value={s.colorName} onChange={e => set(i, { colorName: e.target.value })}>{TOUR_COLORS.map(c => <option key={c}>{c}</option>)}</Select></Field>
                        <Field label="Opent pagina"><Select value={s.ga || ''} onChange={e => set(i, { ga: e.target.value })}>{TOUR_PAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
                        <Field label="Enkel tonen met recht"><Select value={s.recht || ''} onChange={e => set(i, { recht: e.target.value })}><option value="">Altijd tonen</option>{RIGHTS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</Select></Field>
                    </div>
                </Card>
            ))}
            <div className="flex gap-2">
                <Button variant="secondary" icon="Plus" onClick={() => setSteps(s => [...s, { title: 'Nieuwe stap', content: '', icon: 'Info', colorName: 'blue' }])}>Stap</Button>
                <Button variant="ghost" onClick={() => setSteps(JSON.parse(JSON.stringify(DEFAULT_TOUR_STEPS)))}>Standaard</Button>
                <Button className="flex-1" icon="Check" onClick={() => save()}>Opslaan</Button>
            </div>
        </div>
    );
}
