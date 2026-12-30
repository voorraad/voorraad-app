// Versie 15 – koken: kookmodus met timers, "ik heb dit gekookt", recepten delen.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../lib/icons.jsx';
import { useStore } from '../state/store.jsx';
import { useUi } from '../state/ui.jsx';
import { Sheet, Button, Stepper } from './ui.jsx';
import { cx, num, round2, formatAantal, ingredientMatches } from '../lib/utils.js';
import { useSchermAan, schermAanMogelijk } from '../lib/schermAan.js';
import { t as T } from '../lib/i18n.js';

// ---------- Kookmodus ----------
// Tijden in een stap herkennen: "20 min", "1 uur", "30 seconden", "1,5 u", "10-12 minuten" (neemt het hoogste getal).
const TIJD_RE = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|à|tot|to)\s*(\d+(?:[.,]\d+)?))?\s*(minuten|minuut|min\.?|minutes?|mins?|uur|uren|u\b|heures?|h\b|hours?|hrs?|seconden|sec\.?|secondes?|seconds?|s\b)/gi;
export function tijdenIn(tekst) {
    const uit = [];
    let m;
    TIJD_RE.lastIndex = 0;
    while ((m = TIJD_RE.exec(tekst || ''))) {
        const n = parseFloat(String(m[2] || m[1]).replace(',', '.'));
        const e = m[3].toLowerCase();
        const sec = /^(uur|uren|u|heure|heures|h|hour|hours|hr|hrs)$/.test(e) ? n * 3600 : /^(seconden|sec|sec\.|seconde|secondes|second|seconds|s)$/.test(e) ? n : n * 60;
        if (sec >= 5 && sec <= 24 * 3600) uit.push({ label: m[0].trim(), sec: Math.round(sec) });
    }
    return uit;
}
const mmss = (s) => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

function piep() {
    try {
        const C = window.AudioContext || window.webkitAudioContext; const ctx = new C();
        [0, 0.35, 0.7].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.25, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3); });
    } catch (e) { }
    try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) { }
}

export function KookModus({ recipe, persons, onClose }) {
    const [stap, setStap] = useState(0);
    const [timers, setTimers] = useState([]); // {id, label, einde, totaal, klaar, pauze, rest}
    const [, tick] = useState(0);
    const [schermAan, setSchermAan] = useSchermAan();
    useEffect(() => { if (schermAanMogelijk()) setSchermAan(true); return () => setSchermAan(false); }, []);
    useEffect(() => {
        const t = setInterval(() => {
            tick(x => x + 1);
            setTimers(ts => ts.map(x => (!x.klaar && !x.pauze && Date.now() >= x.einde) ? (piep(), { ...x, klaar: true }) : x));
        }, 500);
        return () => clearInterval(t);
    }, []);
    const stappen = (recipe.stappen || []).filter(Boolean);
    const ratio = persons / (recipe.personen || 4);
    const ing = (recipe.ingredienten || []).filter(i => i.naam);
    const totaal = stappen.length + 1; // stap 0 = ingrediënten klaarzetten
    const start = (t, stapNr) => setTimers(ts => [...ts, { id: Date.now(), label: T("Stap {0}", stapNr) + ' · ' + t.label, einde: Date.now() + t.sec * 1000, totaal: t.sec }]);
    const tekst = stap === 0 ? null : stappen[stap - 1];
    return (
        <div className="fixed inset-0 z-[70] bg-stone-50 dark:bg-stone-950 flex flex-col">
            <div className="flex items-center gap-3 px-4 h-14 border-b border-stone-200 dark:border-stone-800">
                <button type="button" onClick={onClose} aria-label={T("Kookmodus sluiten")} className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-800"><Icon name="X" size={22} /></button>
                <p className="flex-1 font-semibold truncate">{recipe.naam}</p>
                <span className={cx('text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1', schermAan ? 'bg-amber-400 text-stone-900' : 'bg-stone-200 dark:bg-stone-800 text-stone-500')}><Icon name="Sun" size={13} />{schermAan ? T("Scherm blijft aan") : T("Scherm gewoon")}</span>
            </div>
            <div className="h-1.5 bg-stone-200 dark:bg-stone-800"><div className="h-full bg-teal-600 transition-all" style={{ width: ((stap + 1) / totaal * 100) + '%' }} /></div>

            {timers.length > 0 && (
                <div className="px-4 pt-3 flex flex-wrap gap-2">
                    {timers.map(x => {
                        const rest = x.pauze ? x.rest : (x.einde - Date.now()) / 1000;
                        return (
                            <div key={x.id} className={cx('flex items-center gap-2 rounded-2xl pl-3 pr-1 h-11 text-sm font-semibold', x.klaar ? 'bg-red-600 text-white animate-pulse' : 'bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-100')}>
                                <Icon name="Timer" size={16} />
                                <span className="tabular-nums text-base">{x.klaar ? T("Klaar!") : mmss(rest)}</span>
                                <span className="text-xs opacity-70 max-w-[10rem] truncate">{x.label}</span>
                                {!x.klaar && <button type="button" aria-label={x.pauze ? T("Verder") : T("Pauzeren")} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5" onClick={() => setTimers(ts => ts.map(y => y.id !== x.id ? y : y.pauze ? { ...y, pauze: false, einde: Date.now() + y.rest * 1000 } : { ...y, pauze: true, rest: (y.einde - Date.now()) / 1000 }))}><Icon name={x.pauze ? 'Play' : 'Pause'} size={14} /></button>}
                                <button type="button" aria-label={T("Timer stoppen")} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5" onClick={() => setTimers(ts => ts.filter(y => y.id !== x.id))}><Icon name="X" size={14} /></button>
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-6 max-w-3xl w-full mx-auto">
                <p className="text-sm font-bold uppercase tracking-wide text-teal-700 dark:text-teal-300">{stap === 0 ? T("Klaarzetten") : T("Stap {0} van {1}", stap, stappen.length)}</p>
                {stap === 0 ? (
                    <ul className="mt-4 space-y-3">
                        {ing.map((i, k) => <li key={k} className="text-2xl leading-snug flex gap-3"><span className="font-bold tabular-nums min-w-[4.5rem] text-right">{i.aantal !== '' && i.aantal != null ? formatAantal(round2(num(i.aantal) * ratio)) : ''}</span><span><span className="text-stone-500 text-xl">{T(i.eenheid)}</span> {i.naam}</span></li>)}
                        {!ing.length && <li className="text-xl text-stone-500">{T("Geen ingrediënten in dit recept.")}</li>}
                    </ul>
                ) : (
                    <>
                        <p className="mt-4 text-3xl sm:text-4xl leading-snug font-medium whitespace-pre-line">{tekst}</p>
                        <div className="flex flex-wrap gap-2 mt-6">
                            {tijdenIn(tekst).map((t, k) => (
                                <button key={k} type="button" onClick={() => start(t, stap)} className="h-14 px-5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white text-lg font-semibold flex items-center gap-2"><Icon name="Timer" size={22} />{T("Timer {0}", t.label)}</button>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="grid grid-cols-2 gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-stone-200 dark:border-stone-800">
                <button type="button" disabled={stap === 0} onClick={() => setStap(s => Math.max(0, s - 1))} className="h-16 rounded-2xl bg-stone-200 dark:bg-stone-800 text-lg font-semibold disabled:opacity-40 flex items-center justify-center gap-2"><Icon name="ChevronLeft" size={24} />{T("Vorige")}</button>
                {stap < stappen.length
                    ? <button type="button" onClick={() => setStap(s => s + 1)} className="h-16 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white text-lg font-semibold flex items-center justify-center gap-2">{T("Volgende")}<Icon name="ChevronRight" size={24} /></button>
                    : <button type="button" onClick={onClose} className="h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-semibold flex items-center justify-center gap-2"><Icon name="Check" size={24} />{T("Smakelijk!")}</button>}
            </div>
        </div>
    );
}

// ---------- Ik heb dit gekookt ----------
// Per ingrediënt het product uit de voorraad zoeken en voorstellen hoeveel eraf gaat (zelfde eenheid → geschaalde hoeveelheid, anders 1).
export function GekooktSheet({ recipe, persons, onClose }) {
    const { items, actions, canSee } = useStore();
    const { openRestje, openRemove } = useUi();
    const ratio = persons / (recipe.personen || 4);
    const start = useMemo(() => (recipe.ingredienten || []).filter(i => i.naam).map((i, k) => {
        const kand = items.filter(it => ingredientMatches(it.naam, i.naam)).sort((a, b) => String(a.houdbaarheidsDatum || '9').localeCompare(String(b.houdbaarheidsDatum || '9')));
        const it = kand[0];
        if (!it) return { k, i, it: null };
        const zelfde = i.eenheid && it.eenheid && i.eenheid.toLowerCase().replace(/\(s\)$/, '') === String(it.eenheid).toLowerCase().replace(/\(s\)$/, '');
        const gewenst = zelfde && i.aantal !== '' ? round2(num(i.aantal) * ratio) : 1;
        return { k, i, it, aantal: Math.min(num(it.aantal, 1), gewenst || 1), aan: true };
    }), [recipe, items, persons]);
    const [rij, setRij] = useState(start);
    const [busy, setBusy] = useState(false);
    const zet = (k, p) => setRij(r => r.map(x => x.k === k ? { ...x, ...p } : x));
    const metVoorraad = rij.filter(x => x.it);
    const bevestig = async () => {
        setBusy(true);
        const op = [];
        for (const x of metVoorraad.filter(x => x.aan && x.aantal > 0)) {
            const leeg = await actions.consume(x.it, x.aantal, 'consumed');
            if (leeg) op.push(x.it);
        }
        // Wat helemaal op is: ineens verwijderen (als opgegeten)
        for (const it of op) await actions.removeItem(it, 'consumed');
        actions.notify(T("{0} ingrediënten uit je voorraad gehaald. Smakelijk!", metVoorraad.filter(x => x.aan).length));
        setBusy(false);
        onClose();
        if (canSee('toevoegen')) openRestje({ naam: recipe.naam });
    };
    return (
        <Sheet open onClose={onClose} size="sm" title={T("Ik heb dit gekookt")} subtitle={T("Wat gaat er uit je voorraad?")}
            footer={<Button block icon="Check" disabled={busy || !metVoorraad.some(x => x.aan)} onClick={bevestig}>{busy ? T("Bezig…") : T("Uit voorraad halen")}</Button>}>
            {metVoorraad.length === 0 ? <p className="text-sm text-stone-500">{T("Geen van de ingrediënten staat in je voorraad.")}</p> : (
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                    {rij.map(x => (
                        <li key={x.k} className={cx('py-2.5 flex items-center gap-3', !x.it && 'opacity-50')}>
                            <input type="checkbox" disabled={!x.it} checked={!!(x.it && x.aan)} onChange={e => zet(x.k, { aan: e.target.checked })} className="w-5 h-5 accent-teal-600 flex-shrink-0" aria-label={x.i.naam} />
                            <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{x.i.naam}</p>
                                <p className="text-xs text-stone-500 truncate">{x.it ? T("Uit: {0} ({1} {2} in huis)", x.it.naam, formatAantal(x.it.aantal), T(x.it.eenheid)) : T("niet in huis")}</p>
                            </div>
                            {x.it && x.aan && <Stepper value={x.aantal} onChange={n => zet(x.k, { aantal: Math.min(num(x.it.aantal, 1), Math.max(0, n)) })} min={0} max={num(x.it.aantal, 1)} step={num(x.it.aantal, 1) > 5 ? 1 : 0.25} size="sm" className="w-32 flex-shrink-0" />}
                        </li>
                    ))}
                </ul>
            )}
            <p className="text-xs text-stone-500 mt-3">{T("Daarna kan je meteen een restje bewaren.")}</p>
        </Sheet>
    );
}

// ---------- Recept delen ----------
// Het recept zit in de link zelf (geen server nodig): #/recept/<code>
const b64u = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
export function receptLink(r) {
    const d = { n: r.naam, p: r.personen || 4, c: r.categorie || '', f: (r.fotoUrl || '').slice(0, 300), i: (r.ingredienten || []).filter(i => i.naam).map(i => [i.naam, i.aantal === '' ? '' : i.aantal, i.eenheid || '']), s: (r.stappen || []).filter(Boolean) };
    return location.origin + location.pathname + '#/recept/' + b64u(JSON.stringify(d));
}
export function leesReceptCode(code) {
    try {
        const d = JSON.parse(unb64u(code));
        return { naam: String(d.n || '').slice(0, 120), personen: Math.min(50, Math.max(1, parseInt(d.p) || 4)), categorie: d.c || 'Hoofdgerecht', fotoUrl: /^https:\/\//.test(d.f || '') ? d.f : '',
            ingredienten: (d.i || []).slice(0, 60).map(x => ({ naam: String(x[0] || '').slice(0, 100), aantal: x[1] === '' ? '' : num(x[1]), eenheid: String(x[2] || 'stuks').slice(0, 30) })), stappen: (d.s || []).slice(0, 40).map(x => String(x).slice(0, 1000)) };
    } catch (e) { return null; }
}
export async function deelRecept(r, notify) {
    const url = receptLink(r);
    const tekst = T("Recept: {0}", r.naam);
    try {
        if (navigator.share) { await navigator.share({ title: r.naam, text: tekst, url }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); notify(T("Link gekopieerd. Plak hem in WhatsApp of een mail.")); }
    catch (e) { window.open('https://wa.me/?text=' + encodeURIComponent(tekst + ' ' + url), '_blank', 'noopener'); }
}
// Een gedeeld recept openen en bewaren
export function GedeeldRecept({ code, onClose }) {
    const { actions } = useStore();
    const r = useMemo(() => leesReceptCode(code), [code]);
    const [busy, setBusy] = useState(false);
    if (!r) return (
        <Sheet open onClose={onClose} size="sm" title={T("Recept")}><p className="text-sm text-stone-500">{T("Deze link is niet (meer) geldig.")}</p></Sheet>
    );
    const bewaar = async () => { setBusy(true); try { await actions.saveRecipe(r); actions.notify(T("{0} staat in je recepten", r.naam)); onClose(); } catch (e) { actions.notify(T("Opslaan mislukt"), 'error'); } setBusy(false); };
    return (
        <Sheet open onClose={onClose} size="lg" title={r.naam} subtitle={T("Gedeeld recept · {0} personen", r.personen)}
            footer={<Button block icon="Plus" disabled={busy} onClick={bewaar}>{T("Bewaar in mijn recepten")}</Button>}>
            {r.fotoUrl && <div className="-mx-5 -mt-1 mb-4 h-44 bg-cover bg-center" style={{ backgroundImage: `url("${r.fotoUrl.replace(/"/g, '')}")` }} />}
            <h3 className="font-semibold mb-2">{T("Ingrediënten")}</h3>
            <ul className="text-sm space-y-1">{r.ingredienten.map((i, k) => <li key={k}>• {i.aantal !== '' ? formatAantal(i.aantal) + ' ' : ''}{T(i.eenheid)} {i.naam}</li>)}</ul>
            {r.stappen.length > 0 && <><h3 className="font-semibold mt-4 mb-2">{T("Bereiding")}</h3><ol className="text-sm space-y-2 list-decimal pl-5">{r.stappen.map((s, k) => <li key={k}>{s}</li>)}</ol></>}
        </Sheet>
    );
}
