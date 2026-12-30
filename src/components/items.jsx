import React, { useEffect, useState } from 'react';
import Icon from '../lib/icons.jsx';
import { useStore } from '../state/store.jsx';
import { useUi } from '../state/ui.jsx';
import { Sheet, Button, Stepper, Badge, IconButton } from './ui.jsx';
import { TYPE_BY_ID } from '../lib/constants.js';
import { Thumb } from './media.jsx';
import {
    cx, num, emojiFor, formatAantal, formatDate, itemStatus, statusText, STATUS_TONE, STATUS_BAR,
    daysSince, formatAge, euro, weekdayLabel, parseDateKey, categoriesFor, sortLocaties
} from '../lib/utils.js';
import { t as T } from '../lib/i18n.js';
import { AllergenenBlok, BewaarTip, useAllergieConflict } from './Extras.jsx';
import { GeopendKnop, ReserveerKnop, PrijsHint } from './Voorraad15.jsx';

// Eén product in een lijst.
export function ItemRow({ item, type, showWhere, selectable, selected, onToggle, compact }) {
    const { locById, ladeById, owner, actions, canSee } = useStore();
    const { openItem, openConsume, openForm } = useUi();
    const st = itemStatus(item, type);
    const cat = categoriesFor(owner.customCategories, type).find(c => c.name === item.categorie);
    const loc = locById[item.vriezerId];
    const lade = ladeById[item.ladeId];
    const sText = statusText(st);
    const meta = [];
    if (showWhere) meta.push(`${loc ? loc.naam : '?'}${lade ? ' › ' + lade.naam : ''}`);
    else if (type === 'vriezer' && st.kind !== 'age' && item.ingevrorenOp) meta.push(T('ingevroren {0}', formatDate(item.ingevrorenOp)));

    const quickUse = (e) => { e.stopPropagation(); openConsume(item); };
    const conflict = useAllergieConflict();
    const nietVoor = canSee('allergenen') ? conflict(item) : [];

    return (
        <li className={cx('relative flex items-center gap-3 pl-4 pr-2 py-2.5 cursor-pointer select-none transition-colors',
            selected ? 'bg-teal-50 dark:bg-teal-950/40' : 'hover:bg-stone-50 dark:hover:bg-stone-800/50 active:bg-stone-100 dark:active:bg-stone-800')}
            onClick={() => selectable ? onToggle(item.id) : openItem(item.id)}>
            <span className={cx('absolute left-0 inset-y-0 w-1', STATUS_BAR[st.level])} aria-hidden="true" />
            {selectable && (
                <span className={cx('w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0', selected ? 'bg-teal-600 border-teal-600 text-white' : 'border-stone-300 dark:border-stone-600')}>
                    {selected && <Icon name="Check" size={13} strokeWidth={3} />}
                </span>
            )}
            <Thumb item={item} size="w-9 h-9 -ml-0.5" />
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                    <p className="font-semibold text-[15px] text-stone-900 dark:text-stone-50 truncate">{item.naam}</p>
                    {!compact && item.geplandeDatum && <Icon name="Calendar" size={13} className="text-pink-500 flex-shrink-0" />}
                    {item.gereserveerd && <span title={T("Gereserveerd") + ': ' + item.gereserveerd.tekst} className="flex-shrink-0"><Icon name="Lock" size={13} className="text-violet-500" /></span>}
                    {nietVoor.length > 0 && <span title={T("Niet voor {0}", nietVoor.map(m => m.naam).join(', '))} className="flex-shrink-0"><Icon name="Shield" size={13} className="text-red-500" /></span>}
                </div>
                <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[13px] text-stone-500 dark:text-stone-400 leading-snug">
                    <span><span className="font-semibold text-stone-700 dark:text-stone-200 tabular-nums">{formatAantal(item.aantal)}</span> {T(item.eenheid)}</span>
                    {sText && <span className={cx('font-medium', STATUS_TONE[st.level])}>{sText}</span>}
                    {!sText && item.houdbaarheidsDatum && !item.altijdGoed && <span>{T("THT")} {formatDate(item.houdbaarheidsDatum)}</span>}
                    {meta.map(m => <span key={m} className="truncate">{m}</span>)}
                    {!compact && cat && item.categorie !== 'Geen' && <Badge color={cat.color}>{T(item.categorie)}</Badge>}
                </div>
                {!compact && item.notitie && <p className="text-xs text-stone-400 dark:text-stone-500 truncate italic mt-0.5">{item.notitie}</p>}
            </div>
            {!selectable && canSee('bewerken') && (
                <button type="button" onClick={(e) => { e.stopPropagation(); openForm({ item }); }} aria-label={T("{0} bewerken", item.naam)} title={T("Bewerken")}
                    className="w-10 h-10 rounded-full flex items-center justify-center text-stone-500 bg-stone-100 hover:bg-stone-200 hover:text-stone-800 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700 active:scale-90 transition flex-shrink-0 print:hidden">
                    <Icon name="Edit" size={17} />
                </button>
            )}
            {!selectable && canSee('opmaken') && (
                <button type="button" onClick={quickUse} aria-label={T("{0} opeten of gebruiken", item.naam)} title={T("Opeten / gebruiken")}
                    className="w-10 h-10 rounded-full flex items-center justify-center bg-orange-500 text-white shadow-sm shadow-orange-500/30 hover:bg-orange-600 active:scale-90 transition flex-shrink-0 print:hidden">
                    <Icon name="Utensils" size={18} strokeWidth={2.2} />
                </button>
            )}
        </li>
    );
}

// Detailweergave + acties van één product.
export function ItemSheet() {
    const { items, vriezers, locById, ladeById, typeOf, owner, actions, canSee } = useStore();
    const { itemId, closeItem, openForm, openRemove, openMove, openPlan, openLabels, openPhoto } = useUi();
    const item = items.find(i => i.id === itemId);
    const [amount, setAmount] = useState(1);
    const [busy, setBusy] = useState(false);
    useEffect(() => { if (item) setAmount(Math.min(1, num(item.aantal, 1))); }, [itemId]);
    useEffect(() => { if (itemId && !item) closeItem(); }, [itemId, item]);
    if (!item) return null;

    const type = typeOf(item);
    const loc = locById[item.vriezerId];
    const lade = ladeById[item.ladeId];
    const st = itemStatus(item, type);
    const cat = categoriesFor(owner.customCategories, type).find(c => c.name === item.categorie);
    const all = num(amount) >= num(item.aantal, 1);

    const use = async () => {
        setBusy(true);
        try {
            const finished = await actions.consume(item, amount);
            closeItem();
            if (finished) openRemove({ item, reason: 'consumed' });
        } finally { setBusy(false); }
    };

    const tiles = [
        canSee('bewerken') && { icon: 'Edit', label: T("Bewerk"), onClick: () => { closeItem(); openForm({ item }); } },
        canSee('toevoegen') && { icon: 'Copy', label: T("Kopie"), onClick: () => { closeItem(); openForm({ duplicateOf: item }); } },
        canSee('bewerken') && { icon: 'Move', label: T("Verplaats"), onClick: () => { closeItem(); openMove([item.id]); } },
        canSee('etiketten') && { icon: 'Printer', label: T("Etiket"), onClick: () => { closeItem(); openLabels([item.id]); } },
        canSee('weekmenu') ? { icon: 'Calendar', label: T("Plan in"), onClick: () => { closeItem(); openPlan({ item }); } }
            : canSee('lijst') && { icon: 'Cart', label: T("Op lijst"), onClick: async () => { await actions.addShopping({ naam: item.naam, aantal: 1, eenheid: item.eenheid }); actions.notify(T("Op je boodschappenlijst gezet")); } }
    ].filter(Boolean);
    const facts = [
        [T('Plaats'), `${loc ? loc.naam : T('Onbekend')}${lade ? ' › ' + lade.naam : ''}`],
        type === 'vriezer' && item.ingevrorenOp ? [T('Ingevroren'), `${formatDate(item.ingevrorenOp)} · ${formatAge(daysSince(item.ingevrorenOp))}`] : null,
        type !== 'vriezer' && item.ingevrorenOp ? [T('Toegevoegd'), formatDate(item.ingevrorenOp)] : null,
        item.houdbaarheidsDatum && !item.altijdGoed ? [T('Houdbaar tot'), formatDate(item.houdbaarheidsDatum)] : null,
        item.geopendOp ? [T('Geopend op'), formatDate(item.geopendOp)] : null,
        item.altijdGoed ? [T('Houdbaarheid'), T('Altijd goed')] : null,
        num(item.minimumVoorraad) > 0 ? [T('Minimum'), `${formatAantal(item.minimumVoorraad)} ${T(item.eenheid)}`] : null,
        num(item.prijs) > 0 ? [T('Waarde'), euro(item.prijs)] : null,
        item.toegevoegdDoor ? [T('Toegevoegd door'), item.toegevoegdDoor] : null,
        item.geplandeDatum ? [T('Op het menu'), weekdayLabel(parseDateKey(item.geplandeDatum), { weekday: 'long', day: 'numeric', month: 'long' })] : null
    ].filter(Boolean);
    // Moedermelk uit de vriezer: ontdooien in de frigo
    const frigo = item.categorie === 'Moedermelk' && type === 'vriezer' ? sortLocaties(vriezers.filter(v => v.type === 'frig'))[0] : null;

    return (
        <Sheet open onClose={closeItem} title={null}>
            <div className="flex items-start gap-4">
                {item.foto
                    ? <button type="button" onClick={() => openPhoto({ src: item.foto, title: item.naam, onDelete: canSee('fotos') && canSee('bewerken') ? () => actions.updateItem(item, { foto: '' }, 'foto verwijderd').then(() => actions.notify(T("Foto verwijderd"))) : null })} className="flex-shrink-0" aria-label={T("Foto groot bekijken")}><img src={item.foto} alt="" className="w-20 h-20 rounded-2xl object-cover bg-stone-100" /></button>
                    : <span className="text-5xl leading-none mt-1" aria-hidden="true">{emojiFor(item)}</span>}
                <div className="min-w-0 flex-1">
                    <h2 className="text-xl font-bold text-stone-900 dark:text-white leading-tight break-words">{item.naam}</h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <span className="text-stone-700 dark:text-stone-200"><span className="font-bold text-lg tabular-nums">{formatAantal(item.aantal)}</span> {T(item.eenheid)}</span>
                        {cat && <Badge color={cat.color}>{T(item.categorie)}</Badge>}
                        <Badge color="gray">{TYPE_BY_ID[type].label}</Badge>
                    </div>
                    {statusText(st) && <p className={cx('text-sm font-semibold mt-1', STATUS_TONE[st.level])}>{statusText(st)}</p>}
                </div>
            </div>

            {canSee('opmaken') && <div className="mt-5 p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60 flex items-center gap-2">
                <Stepper value={amount} onChange={setAmount} min={0.25} max={num(item.aantal, 1)} step={0.25} className="w-36 flex-shrink-0" />
                <span className="text-sm text-stone-500 truncate flex-1">{T(item.eenheid)}</span>
                <Button onClick={use} disabled={busy} icon={all ? 'Check' : 'Minus'}>{all ? T("Alles op") : T("Gebruik")}</Button>
            </div>}

            <dl className="mt-4 divide-y divide-stone-100 dark:divide-stone-800">
                {facts.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-2 text-sm">
                        <dt className="text-stone-500 dark:text-stone-400">{k}</dt>
                        <dd className="text-stone-800 dark:text-stone-100 font-medium text-right">{v}</dd>
                    </div>
                ))}
            </dl>
            {item.notitie && <p className="mt-3 text-sm text-stone-600 dark:text-stone-300 bg-amber-50 dark:bg-amber-950/30 rounded-xl px-3 py-2">{item.notitie}</p>}
            {item.tags && item.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3">{item.tags.map(t => <Badge key={t} color="indigo">{T(t)}</Badge>)}</div>
            )}
            <AllergenenBlok item={item} />
            <BewaarTip item={item} type={type} />
            <GeopendKnop item={item} type={type} />
            <ReserveerKnop item={item} />
            {canSee('prijzen') && <p className="mt-2"><PrijsHint naam={item.naam} /></p>}
            {frigo && canSee('bewerken') && <Button variant="secondary" block icon="Fridge" className="mt-3" onClick={async () => { await actions.ontdooi(item, frigo.id); closeItem(); }}>{T("Ontdooien in de frigo")}</Button>}

            {tiles.length > 0 && <div className="grid gap-2 mt-5" style={{ gridTemplateColumns: `repeat(${Math.min(5, tiles.length)}, minmax(0, 1fr))` }}>
                {tiles.map(t => <ActionTile key={t.label} {...t} />)}
            </div>}
            {canSee('verwijderen') && <Button variant="danger-soft" block icon="Trash" className="mt-3" onClick={() => { closeItem(); openRemove({ item }); }}>{T("Verwijderen")}</Button>}
        </Sheet>
    );
}

function ActionTile({ icon, label, onClick }) {
    return (
        <button type="button" onClick={onClick} className="flex flex-col items-center justify-center gap-1 h-16 rounded-2xl bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold">
            <Icon name={icon} size={20} />{label}
        </button>
    );
}

const REASONS = [
    { id: 'consumed', label: T("Opgegeten"), icon: 'Utensils', on: 'border-orange-500 bg-orange-50 text-orange-800 dark:bg-orange-950/40 dark:text-orange-200' },
    { id: 'wasted', label: T("Weggegooid"), icon: 'Trash', on: 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300' },
    { id: 'other', label: T("Foutje / anders"), icon: 'X', on: 'border-stone-500 bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-100' }
];

// Kies zelf hoeveel je opeet/gebruikt (per ¼). Ongedaan maken blijft mogelijk via de melding.
export function ConsumeSheet() {
    const { consumeFor, closeConsume, openRemove } = useUi();
    const { items, actions, canSee } = useStore();
    const item = consumeFor && canSee('opmaken') && (items.find(i => i.id === consumeFor.id) || consumeFor);
    const [amount, setAmount] = useState(1);
    const [reason, setReason] = useState('consumed');
    const [busy, setBusy] = useState(false);
    useEffect(() => { if (consumeFor) { setAmount(Math.min(1, num(consumeFor.aantal, 1))); setReason('consumed'); } }, [consumeFor && consumeFor.id]);
    if (!item) return null;
    const max = num(item.aantal, 1);
    const val = Math.min(max, Math.max(0, num(amount)));
    const all = val >= max;
    const go = async () => {
        if (val <= 0) return;
        setBusy(true);
        try {
            if (all) { closeConsume(); openRemove({ item, reason }); return; }
            await actions.consume(item, val, reason);
            closeConsume();
        } finally { setBusy(false); }
    };
    const quick = [0.25, 0.5, 1, 2].filter(q => q < max);
    return (
        <Sheet open onClose={closeConsume} size="sm" title={`${item.naam}`} subtitle={T("Je hebt {0} {1}. Hoeveel haal je eraf?", formatAantal(item.aantal), T(item.eenheid))}>
            <form onSubmit={e => { e.preventDefault(); go(); }}>
                {item.gereserveerd && <p className="mb-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900 px-3 py-2 text-sm flex items-center gap-2"><Icon name="Lock" size={15} className="text-violet-600" /><span><b>{T("Gereserveerd")}</b>: {item.gereserveerd.tekst}{item.gereserveerd.door ? ' · ' + item.gereserveerd.door : ''}</span></p>}
                <div className="flex items-center gap-3">
                    <Stepper value={amount} onChange={setAmount} min={0.25} max={max} step={0.25} className="flex-1" />
                    <span className="text-stone-500 w-16 truncate">{T(item.eenheid)}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-3">
                    {quick.map(q => (
                        <button key={q} type="button" onClick={() => setAmount(q)}
                            className={cx('h-9 px-3.5 rounded-full text-sm font-semibold', val === q ? 'bg-orange-500 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200')}>{formatAantal(q)}</button>
                    ))}
                    <button type="button" onClick={() => setAmount(max)}
                        className={cx('h-9 px-3.5 rounded-full text-sm font-semibold', all ? 'bg-orange-500 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200')}>{T("Alles (")}{formatAantal(max)})</button>
                </div>
                <p className="text-xs font-semibold text-stone-500 mt-5 mb-1.5">{T("Wat is er mee gebeurd?")}</p>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={T("Reden")}>
                    {REASONS.map(r => (
                        <button key={r.id} type="button" role="radio" aria-checked={reason === r.id} onClick={() => setReason(r.id)}
                            className={cx('h-16 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors',
                                reason === r.id ? r.on : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300')}>
                            <Icon name={r.icon} size={18} />{r.label}
                        </button>
                    ))}
                </div>
                <div className="flex gap-2 mt-5">
                    <Button variant="secondary" className="flex-1" onClick={closeConsume}>{T("Annuleren")}</Button>
                    <button type="submit" disabled={busy || val <= 0}
                        className={cx('flex-1 h-11 rounded-xl font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50', reason === 'wasted' ? 'bg-red-600 hover:bg-red-700' : reason === 'other' ? 'bg-stone-700 hover:bg-stone-800' : 'bg-orange-500 hover:bg-orange-600')}>
                        <Icon name={REASONS.find(r => r.id === reason).icon} size={18} />{all ? (reason === 'consumed' ? T("Alles op") : T("Alles weg")) : `${formatAantal(val)} ${reason === 'consumed' ? 'gebruiken' : reason === 'wasted' ? 'weggooien' : 'aftrekken'}`}
                    </button>
                </div>
            </form>
        </Sheet>
    );
}
