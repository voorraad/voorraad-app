import React, { useMemo, useState } from 'react';
import Icon from '../lib/icons.jsx';
import { RIGHTS, RIGHT_GROUPS, RIGHT_GROUP_UITLEG, RIGHT_PRESETS } from '../lib/constants.js';
import { cx, normalize } from '../lib/utils.js';

// Eén duidelijke rechtenkiezer voor de beheerder: per gebruiker, per groep en per pakket.
// uit = lijst met rechten die uit staan; pakketUit = rechten die het pakket van de gebruiker niet bevat.
// extra = losse instellingen in dezelfde stijl en dezelfde kolommen: [{ id, titel, uitleg, teller, inhoud }]
export function RechtenKiezer({ uit = [], onChange, pakketUit = [], pakketNaam = '', presets = true, aanWoord = 'Aan', uitWoord = 'Uit', extra = [] }) {
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(() => new Set());
    const zoek = normalize(q.trim());
    const past = (r) => !zoek || normalize(r.label + ' ' + (r.desc || '') + ' ' + r.group).includes(zoek);
    const aanTotaal = RIGHTS.filter(r => !uit.includes(r.id)).length;
    const preset = RIGHT_PRESETS.find(p => p.hidden.length === uit.length && p.hidden.every(h => uit.includes(h)));
    const zet = (ids, aan) => onChange(aan ? uit.filter(x => !ids.includes(x)) : [...new Set([...uit, ...ids])]);
    const wissel = (g) => setOpen(s => { const n = new Set(s); n.has(g) ? n.delete(g) : n.add(g); return n; });
    const groepen = useMemo(() => RIGHT_GROUPS.map(g => ({ g, rechten: RIGHTS.filter(r => r.group === g) })), []);

    return (
        <div className="@container space-y-3">
            {/* Overzicht en legende */}
            <div className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-3 space-y-3">
                <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-stone-900 dark:text-white">{aanTotaal} van {RIGHTS.length} rechten {aanWoord.toLowerCase()}</p>
                        <div className="h-1.5 rounded-full bg-stone-100 dark:bg-stone-800 mt-1.5 overflow-hidden"><div className="h-full bg-teal-600 rounded-full" style={{ width: (aanTotaal / RIGHTS.length * 100) + '%' }} /></div>
                    </div>
                    <button type="button" onClick={() => onChange([])} className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">Alles aan</button>
                    <button type="button" onClick={() => onChange(RIGHTS.map(r => r.id))} className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300">Alles uit</button>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500">
                    <span className="inline-flex items-center gap-1.5"><span className="w-7 h-4 rounded-full bg-teal-600 relative"><span className="absolute right-0.5 top-0.5 w-3 h-3 rounded-full bg-white" /></span>{aanWoord}: mag het gebruiken</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-7 h-4 rounded-full bg-stone-300 dark:bg-stone-600 relative"><span className="absolute left-0.5 top-0.5 w-3 h-3 rounded-full bg-white" /></span>{uitWoord}: helemaal weg uit de app</span>
                    {pakketUit.length > 0 && <span className="inline-flex items-center gap-1.5"><span className="px-1.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-semibold">pakket</span>aan, maar niet in {pakketNaam ? 'pakket ' + pakketNaam : 'het pakket'}</span>}
                </div>
                {presets && <div className="flex flex-wrap gap-1.5">
                    <span className="text-xs text-stone-500 self-center mr-1">Snel:</span>
                    {RIGHT_PRESETS.map(p => (
                        <button key={p.id} type="button" onClick={() => onChange(p.hidden)}
                            className={cx('h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border', preset && preset.id === p.id ? 'border-teal-600 bg-teal-600 text-white' : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300')}>
                            <Icon name={p.icon} size={13} />{p.label}
                        </button>
                    ))}
                </div>}
                <div className="relative">
                    <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Zoek een recht, bv. foto, budget, kookmodus…"
                        className="w-full h-10 pl-9 pr-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm outline-none focus:border-teal-500" />
                </div>
            </div>

            {/* Groepen: op een breed scherm in twee kolommen naast elkaar */}
            <div className="@3xl:columns-2 gap-3">
            {groepen.map(({ g, rechten }) => {
                const zicht = rechten.filter(past);
                if (!zicht.length) return null;
                const aan = rechten.filter(r => !uit.includes(r.id)).length;
                const isOpen = !!zoek || open.has(g);
                return (
                    <div key={g} className="break-inside-avoid mb-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 overflow-hidden">
                        <div className="flex items-center gap-2 pl-3 pr-2 py-2.5">
                            <button type="button" onClick={() => wissel(g)} className="flex-1 min-w-0 text-left flex items-center gap-2" aria-expanded={isOpen}>
                                <Icon name={isOpen ? 'ChevronUp' : 'ChevronDown'} size={16} className="text-stone-400 flex-none" />
                                <span className="min-w-0">
                                    <span className="block text-sm font-bold text-stone-900 dark:text-white">{g}</span>
                                    <span className="block text-xs text-stone-500 truncate">{RIGHT_GROUP_UITLEG[g]}</span>
                                </span>
                            </button>
                            <span className={cx('text-xs font-bold px-2 py-1 rounded-lg flex-none', aan === rechten.length ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300' : aan === 0 ? 'bg-stone-100 text-stone-500 dark:bg-stone-800' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300')}>{aan}/{rechten.length}</span>
                            <button type="button" title="Alles in deze groep aan" onClick={() => zet(rechten.map(r => r.id), true)} className="w-8 h-8 rounded-lg text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center justify-center"><Icon name="Check" size={16} /></button>
                            <button type="button" title="Alles in deze groep uit" onClick={() => zet(rechten.map(r => r.id), false)} className="w-8 h-8 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center"><Icon name="X" size={16} /></button>
                        </div>
                        {isOpen && <div className="border-t border-stone-100 dark:border-stone-800 grid @xl:grid-cols-2 @3xl:grid-cols-1 gap-px bg-stone-100 dark:bg-stone-800">
                            {zicht.map(r => {
                                const mag = !uit.includes(r.id), doorPakket = mag && pakketUit.includes(r.id);
                                return (
                                    <button key={r.id} type="button" role="switch" aria-checked={mag} onClick={() => zet([r.id], !mag)}
                                        className="bg-white dark:bg-stone-900 text-left flex items-start gap-3 px-3 py-2.5 hover:bg-stone-50 dark:hover:bg-stone-800/60">
                                        <Icon name={r.icon} size={17} className={cx('mt-0.5 flex-none', !mag ? 'text-stone-300 dark:text-stone-600' : doorPakket ? 'text-amber-500' : 'text-teal-600')} />
                                        <span className="flex-1 min-w-0">
                                            <span className={cx('block text-sm font-medium', !mag && 'text-stone-400')}>{r.label}
                                                {doorPakket && <span className="ml-1.5 align-middle text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-semibold">pakket</span>}</span>
                                            {r.desc && <span className="block text-xs text-stone-500 leading-snug">{r.desc}</span>}
                                        </span>
                                        <span className={cx('mt-0.5 w-9 h-5 rounded-full relative flex-none transition-colors', mag ? 'bg-teal-600' : 'bg-stone-300 dark:bg-stone-600')}>
                                            <span className={cx('absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all', mag ? 'left-[18px]' : 'left-0.5')} />
                                        </span>
                                    </button>
                                );
                            })}
                        </div>}
                    </div>
                );
            })}
            {extra.filter(x => !zoek || normalize(x.titel + ' ' + (x.uitleg || '') + ' ' + (x.zoek || '')).includes(zoek)).map(x => {
                const isOpen = !!zoek || open.has(x.id);
                return (
                    <div key={x.id} className="break-inside-avoid mb-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 overflow-hidden">
                        <button type="button" onClick={() => wissel(x.id)} aria-expanded={isOpen} className="w-full flex items-center gap-2 pl-3 pr-3 py-2.5 text-left">
                            <Icon name={isOpen ? 'ChevronUp' : 'ChevronDown'} size={16} className="text-stone-400 flex-none" />
                            <span className="flex-1 min-w-0">
                                <span className="block text-sm font-bold text-stone-900 dark:text-white">{x.titel}</span>
                                <span className="block text-xs text-stone-500 truncate">{x.uitleg}</span>
                            </span>
                            {x.teller && <span className="text-xs font-bold px-2 py-1 rounded-lg flex-none bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300">{x.teller}</span>}
                        </button>
                        {isOpen && <div className="border-t border-stone-100 dark:border-stone-800 px-3 py-1">{x.inhoud}</div>}
                    </div>
                );
            })}
            </div>
            {zoek && !RIGHTS.some(past) && <p className="text-sm text-stone-500 px-1">Geen recht gevonden voor "{q}".</p>}
        </div>
    );
}
