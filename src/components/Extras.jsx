// Nieuwe functies van versie 14: stem, batchkoken, moedermelk, allergenen, "ik ben in de winkel".
import React, { useState } from 'react';
import Icon from '../lib/icons.jsx';
import { useStore } from '../state/store.jsx';
import { useUi } from '../state/ui.jsx';
import { Sheet, Button, Field, Input, Select, Stepper, Chip, Toggle, IconButton } from './ui.jsx';
import { ALLERGENEN, ALLERGEEN_BY_ID } from '../lib/constants.js';
import { mensenVan, conflictenVan, allergenenVanRecept, conflictTekst } from '../lib/allergie.js';
import { cx, todayKey, dateKey, addDays, sortLocaties, num } from '../lib/utils.js';
import { spraakMogelijk, luister, ontleed } from '../lib/spraak.js';
import { bewaarInfo } from '../lib/bewaargids.js';
import { t as T, locale } from '../lib/i18n.js';

// ---------- Toevoegen met je stem ----------
export function StemKnop({ type }) {
    const { vriezers, lades, canSee, actions } = useStore();
    const { openForm } = useUi();
    const [bezig, setBezig] = useState(false);
    if (!canSee('stem') || !canSee('toevoegen')) return null;
    const start = async () => {
        if (bezig) { luister.stop && luister.stop(); return; }
        if (!spraakMogelijk()) { actions.notify(T("Je browser kan geen spraak herkennen. Probeer Chrome of Safari."), 'error'); return; }
        setBezig(true);
        actions.notify(T("Ik luister… zeg bv. \"drie zakken erwten in lade 2\""));
        try {
            const zin = await luister(locale());
            if (!zin) { actions.notify(T("Ik hoorde niets. Probeer opnieuw.")); return; }
            const p = ontleed(zin, { lades, vriezers });
            const loc = p.vriezerId && vriezers.find(v => v.id === p.vriezerId);
            const t = loc ? loc.type : (p.type || type);
            openForm({ type: t, prefill: { type: t, naam: p.naam, aantal: p.aantal, ...(p.eenheid ? { eenheid: p.eenheid } : {}), ...(p.vriezerId ? { vriezerId: p.vriezerId } : {}), ...(p.ladeId ? { ladeId: p.ladeId } : {}) }, nonce: Date.now() });
            actions.notify(T("Gehoord: \"{0}\"", zin));
        } catch (e) {
            actions.notify(e.message === 'not-allowed' ? T("Geef de app toegang tot je microfoon en probeer opnieuw.") : T("Spraak herkennen lukte niet. Probeer opnieuw."), 'error');
        } finally { setBezig(false); }
    };
    return <IconButton icon="Mic" label={T("Toevoegen met je stem")} onClick={start} variant="outline"
        className={cx('rounded-xl w-11 h-11', bezig && 'bg-red-600 text-white border-red-600 hover:bg-red-700 animate-pulse')} />;
}

// ---------- Batchkoken ----------
export function BatchSheet() {
    const { batch, closeBatch, openLabels } = useUi();
    const { vriezers, lades, actions, canSee } = useStore();
    const locs = sortLocaties(vriezers.filter(v => v.type === 'vriezer' || v.type === 'frig'));
    const vriezer = locs.find(v => v.type === 'vriezer') || locs[0];
    const [v, setV] = useState(null);
    const [busy, setBusy] = useState(false);
    if (!batch) return null;
    const s = v || { naam: '', porties: 6, inhoud: '', vriezerId: vriezer ? vriezer.id : '', ladeId: '', etiketten: canSee('etiketten'), los: true };
    const set = (p) => setV({ ...s, ...p });
    const loc = vriezers.find(x => x.id === s.vriezerId);
    const inVriezer = loc && loc.type === 'vriezer';
    const close = () => { setV(null); closeBatch(); };
    const save = async () => {
        if (!s.naam.trim() || !s.vriezerId) return;
        setBusy(true);
        try {
            const r = await actions.saveItem({
                naam: s.naam.trim(), aantal: s.los ? 1 : s.porties, eenheid: s.los ? 'portie' : 'porties', vriezerId: s.vriezerId, ladeId: s.ladeId, categorie: inVriezer ? 'Restjes' : 'Restjes', emoji: '🍲',
                ingevrorenOp: todayKey(), houdbaarheidsDatum: inVriezer ? dateKey(addDays(new Date(), 90)) : dateKey(addDays(new Date(), 3)),
                notitie: s.inhoud ? T("{0} per portie", s.inhoud) : '', tags: ['Batch'], geenAankoop: true
            }, { times: s.los ? s.porties : 1 });
            if (r === false) { setBusy(false); return; }
            actions.track && actions.track('batchkoken');
            close();
            if (s.etiketten && r && r.ids && r.ids.length) openLabels(s.los ? r.ids : Array.from({ length: s.porties }, () => r.ids[0]));
        } catch (e) { actions.notify(T("Bewaren mislukt: ") + e.message, 'error'); }
        setBusy(false);
    };
    return (
        <Sheet open onClose={close} title={T("Batchkoken")} subtitle={T("Een grote pot verdelen in porties")} size="sm"
            footer={<Button block icon="Check" disabled={busy || !s.naam.trim() || !s.vriezerId} onClick={save}>{s.etiketten ? T("Bewaren en etiketten afdrukken") : T("Bewaren")}</Button>}>
            <div className="space-y-4">
                <Field label={T("Wat heb je gekookt?")}><Input autoFocus value={s.naam} onChange={e => set({ naam: e.target.value })} placeholder={T("Bv. Spaghettisaus")} /></Field>
                <div className="grid grid-cols-2 gap-3">
                    <Field group label={T("Porties")}><Stepper value={s.porties} onChange={n => set({ porties: n })} min={2} max={40} step={1} /></Field>
                    <Field label={T("Per portie (optioneel)")}><Input value={s.inhoud} onChange={e => set({ inhoud: e.target.value })} placeholder={T("Bv. 500 ml")} /></Field>
                </div>
                <Field label={T("Waar?")}>
                    <Select value={s.vriezerId} onChange={e => set({ vriezerId: e.target.value, ladeId: '' })}>
                        {locs.map(l => <option key={l.id} value={l.id}>{l.naam}</option>)}
                    </Select>
                </Field>
                {lades.some(l => l.vriezerId === s.vriezerId) && (
                    <Field label={T("Lade of plank")}>
                        <Select value={s.ladeId} onChange={e => set({ ladeId: e.target.value })}>
                            <option value="">{T("Geen")}</option>
                            {lades.filter(l => l.vriezerId === s.vriezerId).map(l => <option key={l.id} value={l.id}>{l.naam}</option>)}
                        </Select>
                    </Field>
                )}
                <Toggle checked={s.los} onChange={c => set({ los: c })} label={T("Elke portie als apart product")} description={T("Handig als je ze op verschillende plaatsen legt")} />
                {canSee('etiketten') && <Toggle checked={s.etiketten} onChange={c => set({ etiketten: c })} label={T("Een etiket per portie afdrukken")} />}
                <p className="text-sm text-sky-700 dark:text-sky-300 flex items-center gap-2"><Icon name="Snowflake" size={15} />{inVriezer ? T("In de vriezer blijft het tot 3 maanden goed.") : T("In de frigo: binnen 3 dagen opeten.")}</p>
            </div>
        </Sheet>
    );
}

// ---------- Moedermelk ----------
const nuLokaal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
export function MelkSheet() {
    const { melk, closeMelk } = useUi();
    const { vriezers, lades, actions } = useStore();
    const locs = sortLocaties(vriezers.filter(v => v.type === 'vriezer' || v.type === 'frig'));
    const [v, setV] = useState(null);
    const [busy, setBusy] = useState(false);
    if (!melk) return null;
    const start = (melk && melk.type && locs.find(l => l.type === melk.type)) || locs[0];
    const s = v || { ml: 120, op: nuLokaal(), vriezerId: start ? start.id : '', ladeId: '' };
    const set = (p) => setV({ ...s, ...p });
    const loc = vriezers.find(x => x.id === s.vriezerId);
    const inVriezer = loc && loc.type === 'vriezer';
    const close = () => { setV(null); closeMelk(); };
    const save = async () => {
        if (!s.vriezerId || !(num(s.ml) > 0)) return;
        setBusy(true);
        const op = new Date(s.op || Date.now());
        try {
            const r = await actions.saveItem({
                naam: T("Moedermelk"), aantal: num(s.ml), eenheid: 'ml', vriezerId: s.vriezerId, ladeId: s.ladeId, categorie: 'Moedermelk', emoji: '🍼',
                ingevrorenOp: dateKey(op), afgekolfdOp: op.toISOString(),
                houdbaarheidsDatum: inVriezer ? dateKey(addDays(op, 182)) : dateKey(addDays(op, 4)),
                notitie: T("Afgekolfd op {0}", op.toLocaleString(locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })), tags: [], geenAankoop: true
            });
            if (r === false) { setBusy(false); return; }
            close();
        } catch (e) { actions.notify(T("Bewaren mislukt: ") + e.message, 'error'); }
        setBusy(false);
    };
    return (
        <Sheet open onClose={close} title={T("Moedermelk bewaren")} subtitle={T("De oudste komt altijd eerst")} size="sm"
            footer={<Button block icon="Check" disabled={busy || !s.vriezerId || !(num(s.ml) > 0)} onClick={save}>{T("Bewaren")}</Button>}>
            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                    <Field group label={T("Hoeveel (ml)?")}><Stepper value={num(s.ml)} onChange={n => set({ ml: n })} min={10} max={500} step={10} /></Field>
                    <Field label={T("Afgekolfd op")}><Input type="datetime-local" value={s.op} onChange={e => set({ op: e.target.value })} /></Field>
                </div>
                <Field label={T("Waar?")}>
                    <Select value={s.vriezerId} onChange={e => set({ vriezerId: e.target.value, ladeId: '' })}>
                        {locs.map(l => <option key={l.id} value={l.id}>{l.naam}</option>)}
                    </Select>
                </Field>
                {lades.some(l => l.vriezerId === s.vriezerId) && (
                    <Field label={T("Lade of plank")}>
                        <Select value={s.ladeId} onChange={e => set({ ladeId: e.target.value })}>
                            <option value="">{T("Geen")}</option>
                            {lades.filter(l => l.vriezerId === s.vriezerId).map(l => <option key={l.id} value={l.id}>{l.naam}</option>)}
                        </Select>
                    </Field>
                )}
                <p className="text-sm text-sky-700 dark:text-sky-300 flex items-start gap-2"><Icon name="Info" size={15} className="mt-0.5 flex-shrink-0" />
                    {inVriezer ? T("In de vriezer tot 6 maanden. Ontdooien doe je in de frigo; daarna binnen 24 uur gebruiken.") : T("In de frigo tot 4 dagen. Achteraan bewaren, niet in de deur.")}</p>
            </div>
        </Sheet>
    );
}

// ---------- Allergenen en Nutri-Score (in het productvenster) ----------
const NUTRI = { a: 'bg-emerald-700', b: 'bg-lime-500', c: 'bg-yellow-400 text-stone-900', d: 'bg-orange-500', e: 'bg-red-600' };
export function NutriScore({ score }) {
    if (!score || !NUTRI[score]) return null;
    return <span className={cx('inline-flex items-center gap-1 h-6 px-2 rounded-md text-xs font-bold text-white', NUTRI[score])} title="Nutri-Score">Nutri-Score {score.toUpperCase()}</span>;
}
// Wie mag dit niet eten? Jij, je gezinsleden en iedereen die uit deze voorraad eet (met hun gezinsleden).
export function useAllergieMensen() {
    const { me, user, owner, gezinsleden } = useStore();
    return mensenVan({ me, uid: user && user.uid, owner, gezinsleden });
}
export function useAllergieConflict() {
    const mensen = useAllergieMensen();
    return (item) => conflictenVan(item.allergenen || [], mensen);
}
export function AllergenenBlok({ item }) {
    const { canSee } = useStore();
    const conflict = useAllergieConflict();
    if (!canSee('allergenen')) return null;
    const a = item.allergenen || [];
    const c = conflict(item);
    if (!a.length && !item.nutriscore) return null;
    return (
        <div className="mt-4 space-y-2">
            {c.length > 0 && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 px-3 py-2 text-sm text-red-800 dark:text-red-200 flex items-start gap-2">
                    <Icon name="Alert" size={16} className="mt-0.5 flex-shrink-0" />
                    <span>{c.map(m => T("Niet voor {0} ({1})", m.naam, m.wat.map(x => (ALLERGEEN_BY_ID[x] || { label: x }).label.toLowerCase()).join(', '))).join(' · ')}</span>
                </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
                <NutriScore score={item.nutriscore} />
                {a.map(x => <span key={x} className="inline-flex items-center gap-1 h-6 px-2 rounded-md text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200">{(ALLERGEEN_BY_ID[x] || {}).emoji} {(ALLERGEEN_BY_ID[x] || { label: x }).label}</span>)}
            </div>
        </div>
    );
}
// Kiezen in het formulier of bij gezinsleden
export function AllergenenKiezer({ value = [], onChange }) {
    return (
        <div className="flex flex-wrap gap-1.5">
            {ALLERGENEN.map(a => {
                const on = value.includes(a.id);
                return <Chip key={a.id} active={on} onClick={() => onChange(on ? value.filter(x => x !== a.id) : [...value, a.id])}><span aria-hidden="true">{a.emoji}</span>{a.label}</Chip>;
            })}
        </div>
    );
}

// ---------- Bewaartip (in het productvenster) ----------
export function BewaarTip({ item, type }) {
    const { canSee } = useStore();
    const { go, closeItem } = useUi();
    if (!canSee('bewaargids')) return null;
    const g = bewaarInfo(item.naam) || bewaarInfo(item.categorie);
    if (!g) return null;
    const regel = type === 'vriezer' ? (g.vriezer ? T("In de vriezer: tot {0} maanden.", g.vriezer) : T("Liever niet invriezen.")) : type === 'frig' && g.frigo ? T("In de frigo: {0} dagen.", g.frigo) : g.kast ? g.kast : g.vriezer ? T("Mag in de vriezer: tot {0} maanden.", g.vriezer) : null;
    if (!regel && !g.tip) return null;
    return (
        <button type="button" onClick={() => { closeItem(); go('meer/bewaargids'); }} className="mt-3 w-full text-left rounded-xl bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-sm text-emerald-900 dark:text-emerald-100 flex items-start gap-2">
            <Icon name="Leaf" size={16} className="mt-0.5 flex-shrink-0 text-emerald-600" />
            <span><b>{T("Bewaartip")}</b> · {[regel, g.tip].filter(Boolean).join(' ')}</span>
        </button>
    );
}

// ---------- Ik ben in de winkel ----------
export function WinkelKnop({ winkels }) {
    const { canSee, isOwnAccount, outgoingShares, gezinsleden, actions, globalSettings } = useStore();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    if (!canSee('winkel')) return null;
    const samen = !isOwnAccount || outgoingShares.some(s => s.status === 'accepted');
    if (!samen) return null;
    const server = !!(globalSettings.push && globalSettings.push.publicKey);
    const stuur = async (w) => {
        setBusy(true);
        try { await actions.stuurSeintje(w); actions.notify(T("Seintje gestuurd. Wie mee beheert, kan nu nog iets op het lijstje zetten.")); setOpen(false); }
        catch (e) { actions.notify(T("Versturen mislukt: ") + e.message, 'error'); }
        setBusy(false);
    };
    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className="w-full h-11 px-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900 text-sm font-semibold text-violet-800 dark:text-violet-200 flex items-center justify-center gap-2">
                <Icon name="Cart" size={16} />{T("Ik ben in de winkel")}
            </button>
            <Sheet open={open} onClose={() => setOpen(false)} title={T("Ik ben in de winkel")} subtitle={T("Wie mee beheert, krijgt een melding en kan nog iets op het lijstje zetten")} size="sm">
                <div className="space-y-3">
                    {!server && <p className="text-sm text-amber-700">{T("Meldingen staan nog niet aan op de server. Het seintje komt dan enkel in het logboek.")}</p>}
                    <p className="text-sm font-semibold">{T("In welke winkel?")}</p>
                    <div className="flex flex-wrap gap-2">
                        {winkels.map(w => <Chip key={w} onClick={() => !busy && stuur(w)}>{w}</Chip>)}
                        <Chip onClick={() => !busy && stuur('')}>{T("Zeg ik niet")}</Chip>
                    </div>
                </div>
            </Sheet>
        </>
    );
}

// ---------- Allergie-waarschuwing bij een recept (volledig in het recept, klein in lijsten en het weekmenu) ----------
export function useReceptAllergie() {
    const { items, canSee } = useStore();
    const mensen = useAllergieMensen();
    return (recept) => {
        if (!canSee('allergenen') || !recept) return { bevat: [], c: [] };
        const bevat = allergenenVanRecept(recept, items);
        return { bevat, c: conflictenVan(bevat, mensen) };
    };
}
export function ReceptAllergie({ recept, klein = false }) {
    const check = useReceptAllergie();
    const { bevat, c } = check(recept);
    if (klein) return c.length ? <span title={conflictTekst(c)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400"><Icon name="Alert" size={12} />{c.map(m => m.naam).join(', ')}</span> : null;
    if (!bevat.length) return null;
    return (
        <div className="mb-3 space-y-1.5">
            {c.length > 0 && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 px-3 py-2 text-sm text-red-800 dark:text-red-200 flex items-start gap-2">
                    <Icon name="Alert" size={16} className="mt-0.5 flex-shrink-0" /><span>{conflictTekst(c)}</span>
                </div>
            )}
            <p className="text-xs text-stone-500 flex flex-wrap items-center gap-1">{T("Bevat waarschijnlijk:")}
                {bevat.map(x => <span key={x} className="inline-flex items-center gap-1 h-5 px-1.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200">{(ALLERGEEN_BY_ID[x] || {}).emoji} {(ALLERGEEN_BY_ID[x] || { label: x }).label}</span>)}
            </p>
        </div>
    );
}
