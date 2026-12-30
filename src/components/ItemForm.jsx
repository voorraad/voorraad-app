import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../lib/icons.jsx';
import { useStore } from '../state/store.jsx';
import { useUi } from '../state/ui.jsx';
import { Sheet, Button, Field, Input, Select, Stepper, Segmented, Chip, Toggle, Textarea } from './ui.jsx';
import { PhotoInput, prefillFrom } from './media.jsx';
import { TYPES, AVAILABLE_TAGS, EMOJI_CATEGORIES, UNIT_FIELD, DEFAULT_CATS } from '../lib/constants.js';
import { AllergenenKiezer } from './Extras.jsx';
import {
    cx, num, dateKey, todayKey, addDays, categoriesFor, unitsFor, guessProduct, normalize, emojiForCategory,
    sortLocaties, byName, mondayOf, weekdayLabel
} from '../lib/utils.js';
import { t as T } from '../lib/i18n.js';

const LAST_LOC_KEY = 'voorraad_laatste_plaats';
const readLast = () => { try { return JSON.parse(localStorage.getItem(LAST_LOC_KEY) || 'null'); } catch (e) { return null; } };

const THT_SHORTCUTS = [['+3 d', 3], ['+1 w', 7], ['+1 m', 30], ['+3 m', 91], ['+1 j', 365]];

export default function ItemForm() {
    const { form, closeForm } = useUi();
    const { canSee } = useStore();
    if (!form) return null;
    const right = form.item ? 'bewerken' : 'toevoegen';
    if (!canSee(right)) return (
        <Sheet open onClose={closeForm} size="sm" title={form.item ? T("Bewerken niet toegestaan") : T("Toevoegen niet toegestaan")}>
            <p className="text-stone-600 dark:text-stone-300">{T("De beheerder heeft")} {form.item ? T("het bewerken van producten") : T("het toevoegen van producten")} {T("voor jou uitgeschakeld.")}</p>
            <Button block className="mt-4" onClick={closeForm}>{T("Oké")}</Button>
        </Sheet>
    );
    return <ItemFormInner key={(form.item && form.item.id) || 'new' + (form.nonce || '')} form={form} close={closeForm} />;
}

function ItemFormInner({ form, close }) {
    const { vriezers, lades, items, shopping, owner, typeOf, canSee, actions } = useStore();
    const { openScan, openPhoto } = useUi();
    const editing = form.item || null;
    const source = editing || form.duplicateOf || null;

    const initialType = source ? typeOf(source) : (form.type || (form.prefill && form.prefill.type) || 'vriezer');
    const last = readLast();
    const [remember, setRemember] = useState(!!last);

    const firstLocOf = (t) => {
        const locs = sortLocaties(vriezers.filter(v => v.type === t));
        if (!source && last && last.type === t && locs.some(l => l.id === last.vriezerId)) return last.vriezerId;
        return locs.length ? locs[0].id : '__new';
    };

    const [v, setV] = useState(() => {
        const p = form.prefill || {};
        const base = source ? {
            naam: form.duplicateOf ? source.naam : source.naam, emoji: source.emoji || '', aantal: num(source.aantal, 1), eenheid: source.eenheid || 'stuks',
            vriezerId: source.vriezerId, ladeId: source.ladeId || '', categorie: source.categorie || 'Ander',
            ingevrorenOp: dateKey(source.ingevrorenOp || new Date()), houdbaarheidsDatum: source.houdbaarheidsDatum ? dateKey(source.houdbaarheidsDatum) : '',
            minimumVoorraad: source.minimumVoorraad ?? '', prijs: source.prijs ?? '', notitie: source.notitie || '', tags: source.tags || [],
            altijdGoed: !!source.altijdGoed, geplandeDatum: editing ? (source.geplandeDatum || '') : '',
            foto: source.foto || '', barcode: source.barcode || '',
            allergenen: source.allergenen || [], nutriscore: source.nutriscore || ''
        } : {
            naam: p.naam || '', emoji: p.emoji || '', aantal: p.aantal || 1, eenheid: p.eenheid || 'stuks', foto: p.foto || '', barcode: p.barcode || '',
            vriezerId: p.vriezerId || firstLocOf(initialType), ladeId: p.ladeId ?? (last && last.type === initialType && !p.vriezerId ? (last.ladeId || '') : ''),
            categorie: p.categorie || ((DEFAULT_CATS[initialType] || DEFAULT_CATS.vriezer)[0].name),
            allergenen: p.allergenen || [], nutriscore: p.nutriscore || '', winkel: p.winkel || '',
            ingevrorenOp: todayKey(), houdbaarheidsDatum: initialType !== 'vriezer' && p.houdbaarheidsDatum ? p.houdbaarheidsDatum : '', minimumVoorraad: '', prijs: '', notitie: '', tags: [], altijdGoed: false, geplandeDatum: ''
        };
        if (form.duplicateOf) base.ingevrorenOp = todayKey();
        return { type: initialType, times: 1, newLoc: '', newLade: '', ...base };
    });
    const [touched, setTouched] = useState(source ? { categorie: true, emoji: true, tht: true, eenheid: true } : { ...(form.prefill && form.prefill.emoji ? { emoji: true } : {}), ...(form.prefill && form.prefill.categorie ? { categorie: true } : {}) });
    const [showMore, setShowMore] = useState(!!editing && !!(editing.minimumVoorraad || editing.prijs || editing.notitie || (editing.tags || []).length || editing.altijdGoed || editing.geplandeDatum));
    const [showEmoji, setShowEmoji] = useState(false);
    const [saving, setSaving] = useState(false);
    const set = (patch) => setV(s => ({ ...s, ...patch }));

    // Als het product door snelle invoer of door de shopping-lijst geopend wordt: kies zinnige defaults.
    useEffect(() => { if (!source && v.naam) applyNameHints(v.naam); }, []);

    const locs = useMemo(() => sortLocaties(vriezers.filter(l => l.type === v.type)), [vriezers, v.type]);
    const groups = new Set(vriezers.map(l => l.locatieGroep || 'Thuis'));
    const locLades = useMemo(() => lades.filter(l => l.vriezerId === v.vriezerId).sort(byName), [lades, v.vriezerId]);
    const cats = categoriesFor(owner.customCategories, v.type);
    const units = unitsFor(owner[UNIT_FIELD[v.type]] || (v.type === 'vriezer' ? owner.customUnits : null), v.type);
    const unitOptions = units.includes(v.eenheid) ? units : [v.eenheid, ...units];
    const catOptions = cats.some(c => c.name === v.categorie) ? cats : [{ name: v.categorie, color: 'gray' }, ...cats];

    // Bekende productnamen (voor suggesties + overnemen van categorie/eenheid)
    const known = useMemo(() => {
        const m = new Map();
        items.forEach(i => { const k = normalize(i.naam); if (k && !m.has(k)) m.set(k, i); });
        return m;
    }, [items]);
    const nameList = useMemo(() => [...new Set([...items.map(i => i.naam), ...shopping.map(s => s.naam)])].sort().slice(0, 300), [items, shopping]);

    function applyNameHints(naam) {
        const hit = known.get(normalize(naam));
        if (hit) {
            setV(s => ({
                ...s,
                categorie: touched.categorie ? s.categorie : (hit.categorie || s.categorie),
                emoji: touched.emoji ? s.emoji : (hit.emoji || ''),
                eenheid: touched.eenheid ? s.eenheid : (hit.eenheid || s.eenheid),
                minimumVoorraad: s.minimumVoorraad === '' && hit.minimumVoorraad ? hit.minimumVoorraad : s.minimumVoorraad
            }));
            return;
        }
        const g = guessProduct(naam);
        if (!g) return;
        setV(s => ({
            ...s,
            categorie: touched.categorie ? s.categorie : g.cat,
            emoji: touched.emoji ? s.emoji : g.emoji,
            houdbaarheidsDatum: !touched.tht && s.type !== 'vriezer' && g.days ? dateKey(addDays(new Date(), g.days)) : s.houdbaarheidsDatum
        }));
    }

    // Resultaat van de scanner in het formulier overnemen
    function onScanned(code, info) {
        const p = prefillFrom(code, info);
        setV(s => ({
            ...s, barcode: code,
            naam: p.naam || s.naam,
            emoji: p.emoji && !touched.emoji ? p.emoji : s.emoji,
            categorie: p.categorie && !touched.categorie ? p.categorie : s.categorie,
            eenheid: p.eenheid && !touched.eenheid ? p.eenheid : s.eenheid,
            foto: s.foto || p.foto || '',
            houdbaarheidsDatum: p.houdbaarheidsDatum && !touched.tht && s.type !== 'vriezer' ? p.houdbaarheidsDatum : s.houdbaarheidsDatum
        }));
        if (!info) actions.notify(T("Onbekende barcode: vul de naam zelf in. Volgende keer herkent de app hem."));
        else if (!p.naam) applyNameHints(p.naam);
    }

    const changeType = (t) => {
        setV(s => ({ ...s, type: t, vriezerId: firstLocOf(t), ladeId: '', categorie: touched.categorie ? s.categorie : ((DEFAULT_CATS[t] || DEFAULT_CATS.vriezer)[0].name) }));
    };

    const submit = async (e) => {
        e && e.preventDefault();
        if (!v.naam.trim()) return;
        setSaving(true);
        try {
            let vriezerId = v.vriezerId, ladeId = v.ladeId, _locNaam, _ladeNaam;
            if (vriezerId === '__new') {
                _locNaam = v.newLoc.trim() || (v.type === 'vriezer' ? 'Vriezer' : v.type === 'frig' ? 'Frigo' : 'Kast');
                vriezerId = await actions.addLocatie({ naam: _locNaam, type: v.type });
                if (!vriezerId) return; // pakket laat geen extra locatie toe
                if (ladeId !== '__new') ladeId = '';
            }
            if (ladeId === '__new') {
                _ladeNaam = v.newLade.trim();
                ladeId = _ladeNaam ? await actions.addLade(vriezerId, _ladeNaam) : '';
            }
            if (remember) localStorage.setItem(LAST_LOC_KEY, JSON.stringify({ type: v.type, vriezerId, ladeId }));
            else localStorage.removeItem(LAST_LOC_KEY);
            const values = {
                ...v, vriezerId, ladeId, _locNaam, _ladeNaam,
                ingevrorenOp: v.ingevrorenOp ? addDays(v.ingevrorenOp, 0) : new Date(),
                houdbaarheidsDatum: v.houdbaarheidsDatum && !v.altijdGoed ? addDays(v.houdbaarheidsDatum, 0) : null,
                emoji: v.emoji || emojiForCategory(v.categorie),
                viaBalans: form.viaBalans
            };
            const ok = await actions.saveItem(values, { editing, times: editing ? 1 : v.times, fromShoppingId: form.fromShoppingId });
            if (ok === false) return; // buiten de limiet van het pakket: venster blijft open
            if (form.keepOpen) { set({ naam: '', emoji: '', aantal: 1, notitie: '', houdbaarheidsDatum: '' }); setTouched({}); }
            else close();
        } catch (err) {
            actions.notify(T("Opslaan mislukt: ") + (err.message || err), 'error');
        } finally { setSaving(false); }
    };

    const weekOptions = useMemo(() => {
        const out = [];
        for (let w = 0; w < 2; w++) {
            const mon = mondayOf(new Date(), w);
            for (let i = 0; i < 7; i++) { const d = addDays(mon, i); out.push({ key: dateKey(d), label: weekdayLabel(d, { weekday: 'long', day: 'numeric', month: 'short' }), w }); }
        }
        return out;
    }, []);

    const zichtbaar = useStore().types;
    const visibleTypes = TYPES.filter(t => zichtbaar.some(z => z.id === t.id) || t.id === v.type);
    const title = editing ? 'Product bewerken' : form.duplicateOf ? 'Kopie toevoegen' : 'Product toevoegen';

    return (
        <Sheet open onClose={close} title={title} footer={
            <div className="flex gap-2">
                <Button variant="secondary" onClick={close} className="flex-1 sm:flex-none">{T("Annuleren")}</Button>
                <Button onClick={submit} disabled={saving || !v.naam.trim()} className="flex-1" icon="Check">{editing ? T("Opslaan") : (num(v.times) > 1 ? T("{0}× toevoegen", v.times) : T("Toevoegen"))}</Button>
            </div>
        }>
            <form onSubmit={submit} className="space-y-4" autoComplete="off">
                {visibleTypes.length > 1 && (
                    visibleTypes.length > 4
                        ? <Select value={v.type} onChange={e => changeType(e.target.value)}>{visibleTypes.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</Select>
                        : <Segmented value={v.type} onChange={changeType} options={visibleTypes.map(t => ({ id: t.id, label: t.label, icon: t.icon }))} />
                )}

                <div className="flex gap-2">
                    <button type="button" onClick={() => setShowEmoji(s => !s)} aria-label={T("Kies emoji")}
                        className={cx('w-11 h-11 rounded-xl border flex items-center justify-center text-2xl flex-shrink-0', showEmoji ? 'border-teal-500 ring-4 ring-teal-500/15' : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800')}>
                        {v.emoji || emojiForCategory(v.categorie)}
                    </button>
                    <Input autoFocus={!editing} list="known-names" placeholder={T("Naam van het product")} value={v.naam} required
                        onChange={e => set({ naam: e.target.value })} onBlur={e => !editing && applyNameHints(e.target.value)}
                        className="font-semibold" />
                    <datalist id="known-names">{nameList.map(n => <option key={n} value={n} />)}</datalist>
                    {canSee('scan') && <button type="button" onClick={() => openScan({ onCode: onScanned })} aria-label={T("Barcode scannen")} title={T("Barcode scannen")}
                        className="w-11 h-11 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 flex items-center justify-center flex-shrink-0 text-stone-600 dark:text-stone-300 hover:border-teal-500">
                        <Icon name="Scan" size={20} />
                    </button>}
                </div>
                {(canSee('fotos') || v.foto || v.barcode) && <div className="flex items-center gap-3">
                    {v.foto
                        ? <button type="button" onClick={() => openPhoto({ src: v.foto, title: v.naam, onDelete: canSee('fotos') ? () => set({ foto: '' }) : null })} className="flex-shrink-0" aria-label={T("Foto groot bekijken")}><img src={v.foto} alt="" className="w-14 h-14 rounded-xl object-cover bg-stone-100" /></button>
                        : <span className="w-14 h-14 rounded-xl border-2 border-dashed border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-300 flex-shrink-0"><Icon name="Image" size={22} /></span>}
                    <div className="flex flex-wrap gap-2 flex-1">
                        {canSee('fotos') && <><PhotoInput onPhoto={foto => set({ foto })} label={T("Foto nemen of kiezen")} className="h-9 px-3 rounded-xl text-sm font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 flex items-center gap-1.5">
                            <Icon name="Camera" size={16} />{v.foto ? T("Andere foto") : T("Foto")}
                        </PhotoInput>
                        {v.foto && <button type="button" onClick={() => set({ foto: '' })} className="h-9 px-3 rounded-xl text-sm font-semibold text-stone-500 hover:text-red-600 flex items-center gap-1.5"><Icon name="Trash" size={15} />{T("Verwijder foto")}</button>}</>}
                    </div>
                    {v.barcode && <span className="text-[11px] text-stone-400 font-mono flex items-center gap-1" title={T("Barcode")}><Icon name="Scan" size={13} />{v.barcode}</span>}
                </div>}
                {showEmoji && (
                    <div className="rounded-2xl border border-stone-200 dark:border-stone-700 p-2 max-h-56 overflow-y-auto">
                        {Object.entries(EMOJI_CATEGORIES).map(([group, list]) => (
                            <div key={group} className="mb-1">
                                <p className="text-[11px] font-semibold text-stone-400 px-1 pt-1">{group}</p>
                                <div className="grid grid-cols-8 sm:grid-cols-10">
                                    {list.map(em => <button type="button" key={group + em} onClick={() => { set({ emoji: em }); setTouched(t => ({ ...t, emoji: true })); setShowEmoji(false); }} className="text-2xl h-10 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800">{em}</button>)}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                    <Field group label={T("Aantal")}><Stepper value={v.aantal} onChange={a => set({ aantal: a })} min={0.25} /></Field>
                    <Field label={T("Eenheid")}>
                        <Select value={v.eenheid} onChange={e => { set({ eenheid: e.target.value }); setTouched(t => ({ ...t, eenheid: true })); }}>
                            {unitOptions.map(u => <option key={u} value={u}>{T(u)}</option>)}
                        </Select>
                    </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <Field label={T("Locatie")}>
                        <Select value={v.vriezerId} onChange={e => set({ vriezerId: e.target.value, ladeId: '' })}>
                            {locs.map(l => <option key={l.id} value={l.id}>{groups.size > 1 ? `${l.locatieGroep || 'Thuis'} · ` : ''}{l.naam}</option>)}
                            {canSee('locaties') && <option value="__new">{T("＋ Nieuwe locatie…")}</option>}
                        </Select>
                    </Field>
                    <Field label={T("Lade / plank")}>
                        <Select value={v.ladeId} onChange={e => set({ ladeId: e.target.value })} disabled={v.vriezerId === '__new' && false}>
                            <option value="">{T("Geen lade")}</option>
                            {v.vriezerId !== '__new' && locLades.map(l => <option key={l.id} value={l.id}>{l.naam}</option>)}
                            {canSee('locaties') && <option value="__new">{T("＋ Nieuwe lade…")}</option>}
                        </Select>
                    </Field>
                </div>
                {(v.vriezerId === '__new' || v.ladeId === '__new') && (
                    <div className="grid grid-cols-2 gap-3 -mt-1">
                        {v.vriezerId === '__new' ? <Input placeholder={T("Naam locatie (bv. Diepvries garage)")} value={v.newLoc} onChange={e => set({ newLoc: e.target.value })} /> : <span />}
                        {v.ladeId === '__new' ? <Input placeholder={T("Naam lade (bv. Lade 1)")} value={v.newLade} onChange={e => set({ newLade: e.target.value })} /> : <span />}
                    </div>
                )}

                {!v.altijdGoed && (
                    v.type === 'vriezer' ? (
                        <div className="grid grid-cols-2 gap-3">
                            <Field label={T("Ingevroren op")}><Input type="date" value={v.ingevrorenOp} max={todayKey()} onChange={e => set({ ingevrorenOp: e.target.value })} /></Field>
                            <Field label={T("Houdbaar tot (optioneel)")}><Input type="date" value={v.houdbaarheidsDatum} onChange={e => { set({ houdbaarheidsDatum: e.target.value }); setTouched(t => ({ ...t, tht: true })); }} /></Field>
                        </div>
                    ) : (
                        <Field group label={T("Houdbaar tot (THT)")}>
                            <Input type="date" value={v.houdbaarheidsDatum} onChange={e => { set({ houdbaarheidsDatum: e.target.value }); setTouched(t => ({ ...t, tht: true })); }} />
                            <div className="flex gap-1.5 mt-2 overflow-x-auto no-scrollbar">
                                {THT_SHORTCUTS.map(([lbl, d]) => (
                                    <button type="button" key={lbl} onClick={() => { set({ houdbaarheidsDatum: dateKey(addDays(new Date(), d)) }); setTouched(t => ({ ...t, tht: true })); }}
                                        className="h-8 px-3 rounded-full text-xs font-semibold bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 flex-shrink-0">{lbl}</button>
                                ))}
                                {v.houdbaarheidsDatum && <button type="button" onClick={() => set({ houdbaarheidsDatum: '' })} className="h-8 px-3 rounded-full text-xs font-semibold text-stone-400 hover:text-stone-600 flex-shrink-0">{T("Wissen")}</button>}
                            </div>
                        </Field>
                    )
                )}

                <Field group label={T("Categorie")}>
                    <div className="flex flex-wrap gap-1.5">
                        {catOptions.map(c => (
                            <Chip key={c.name} color={c.color} active={v.categorie === c.name} onClick={() => { set({ categorie: c.name }); setTouched(t => ({ ...t, categorie: true })); }}>{T(c.name)}</Chip>
                        ))}
                    </div>
                </Field>

                {!editing && (
                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-sm font-medium">{T("Als aparte producten opslaan")}</p>
                            <p className="text-xs text-stone-500">{T("Bv. 4 porties soep die je los wil kunnen gebruiken")}</p>
                        </div>
                        <Stepper value={v.times} onChange={t => set({ times: t })} min={1} max={50} step={1} className="w-36 flex-shrink-0" />
                    </div>
                )}

                <button type="button" onClick={() => setShowMore(s => !s)} className="w-full flex items-center justify-between py-2 text-sm font-semibold text-teal-700 dark:text-teal-300">
                    {T("Meer opties")} <Icon name={showMore ? 'ChevronUp' : 'ChevronDown'} size={18} />
                </button>
                {showMore && (
                    <div className="space-y-4 anim-fade">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label={T("Minimum voorraad")} hint={T("Komt vanzelf op je lijstje als het eronder zakt")}>
                                <Input inputMode="decimal" placeholder="—" value={v.minimumVoorraad} onChange={e => set({ minimumVoorraad: e.target.value.replace(',', '.') })} />
                            </Field>
                            <Field label={T("Prijs (€)")}>
                                <Input inputMode="decimal" placeholder="—" value={v.prijs} onChange={e => set({ prijs: e.target.value.replace(',', '.') })} />
                            </Field>
                        </div>
                        <Field label={T("Notitie")}><Textarea rows={2} placeholder={T("Bv. voor de BBQ")} value={v.notitie} onChange={e => set({ notitie: e.target.value })} /></Field>
                        <Field group label={T("Labels")}>
                            <div className="flex flex-wrap gap-1.5">
                                {AVAILABLE_TAGS.map(t => {
                                    const on = (v.tags || []).includes(t);
                                    return <Chip key={t} active={on} onClick={() => set({ tags: on ? v.tags.filter(x => x !== t) : [...(v.tags || []), t] })}>{T(t)}</Chip>;
                                })}
                            </div>
                        </Field>
                        {canSee('allergenen') && (
                            <Field group label={T("Allergenen")} hint={v.nutriscore ? 'Nutri-Score ' + v.nutriscore.toUpperCase() : T("Bij gescande producten vult de app dit zelf in")}>
                                <AllergenenKiezer value={v.allergenen || []} onChange={a => set({ allergenen: a })} />
                            </Field>
                        )}
                        <Toggle checked={v.altijdGoed} onChange={c => set({ altijdGoed: c })} label={T("Altijd goed")} description={T("Negeer datums voor dit product (bv. zout, suiker)")} />
                        {canSee('weekmenu') && (
                            <Field label={T("Inplannen in weekmenu")}>
                                <Select value={v.geplandeDatum} onChange={e => set({ geplandeDatum: e.target.value })}>
                                    <option value="">{T("Niet ingepland")}</option>
                                    {v.geplandeDatum && !weekOptions.some(o => o.key === v.geplandeDatum) && <option value={v.geplandeDatum}>{v.geplandeDatum}</option>}
                                    <optgroup label={T("Deze week")}>{weekOptions.filter(o => o.w === 0).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}</optgroup>
                                    <optgroup label={T("Volgende week")}>{weekOptions.filter(o => o.w === 1).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}</optgroup>
                                </Select>
                            </Field>
                        )}
                    </div>
                )}
                {!editing && (
                    <label className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300 pt-1">
                        <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="w-4 h-4 accent-teal-600" />
                        {T("Onthoud locatie en lade voor de volgende keer")}
                    </label>
                )}
                <button type="submit" className="hidden" />
            </form>
        </Sheet>
    );
}
