import React, { useMemo, useState } from 'react';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Select, Toggle } from '../../components/ui.jsx';
import { RIGHTS, RIGHT_GROUPS } from '../../lib/constants.js';
import { pakketVan } from '../../lib/pakketten.js';
import { TALEN } from '../../lib/i18n.js';
import { cx, normalize } from '../../lib/utils.js';

const naamVan = (u) => u.displayName || (u.email || '').split('@')[0] || u.id;
const MAX = 6;

// Beheer → App-instellingen → Rechten vergelijken: rechten van een paar gebruikers naast elkaar.
export function RechtenVergelijken() {
    const { usersList, globalSettings, actions } = useStore();
    const { route, go, confirm } = useUi();
    const ids = (route.extra2 || '').split(',').filter(id => usersList.some(u => u.id === id));
    const gekozen = ids.map(id => usersList.find(u => u.id === id));
    const [verschil, setVerschil] = useState(true);
    const [q, setQ] = useState('');
    const zet = (lijst) => go('admin/app/vergelijken/' + lijst.join(','));
    const zoek = normalize(q.trim());

    const info = useMemo(() => gekozen.map(u => {
        const pk = pakketVan(u, globalSettings.pakketten);
        return { u, uit: u.hiddenTabs || [], pakketUit: pk.verborgen || [], pakket: pk.naam };
    }), [gekozen.map(u => u.id + (u.hiddenTabs || []).join()).join('|'), globalSettings.pakketten]);

    // Stand van een recht: 'aan', 'uit' of 'pakket' (aan, maar niet in het pakket)
    const stand = (x, id) => x.uit.includes(id) ? 'uit' : x.pakketUit.includes(id) ? 'pakket' : 'aan';
    const verschilt = (id) => new Set(info.map(x => stand(x, id))).size > 1;
    const rijen = RIGHTS.filter(r => (!zoek || normalize(r.label + ' ' + (r.desc || '') + ' ' + r.group).includes(zoek)) && (!verschil || info.length < 2 || verschilt(r.id)));
    const aantalVerschil = info.length < 2 ? 0 : RIGHTS.filter(r => verschilt(r.id)).length;

    const wissel = (x, id) => {
        const uit = x.uit.includes(id) ? x.uit.filter(v => v !== id) : [...x.uit, id];
        actions.setUserField(x.u.id, { hiddenTabs: uit });
    };
    const kopieer = async (x) => {
        const anderen = info.filter(y => y !== x);
        if (!anderen.length) return;
        if (!await confirm({ title: `Rechten van ${naamVan(x.u)} overnemen?`, message: `${anderen.map(y => naamVan(y.u)).join(', ')} krijgen precies dezelfde rechten als ${naamVan(x.u)}. Taal, tabbladen en pakket blijven zoals ze zijn.`, confirmLabel: 'Overnemen' })) return;
        anderen.forEach(y => actions.setUserField(y.u.id, { hiddenTabs: [...x.uit] }));
        actions.notify('Rechten overgenomen');
    };
    const maakGelijk = (id, aan) => info.forEach(x => {
        if (aan === !x.uit.includes(id)) return;
        actions.setUserField(x.u.id, { hiddenTabs: aan ? x.uit.filter(v => v !== id) : [...x.uit, id] });
    });

    const vrij = usersList.filter(u => !ids.includes(u.id));
    const cel = (s) => s === 'aan'
        ? <span className="w-7 h-7 rounded-lg bg-teal-600 text-white inline-flex items-center justify-center"><Icon name="Check" size={15} /></span>
        : s === 'pakket'
            ? <span className="h-7 px-1.5 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 inline-flex items-center text-[10px] font-bold">pakket</span>
            : <span className="w-7 h-7 rounded-lg bg-stone-100 text-stone-400 dark:bg-stone-800 inline-flex items-center justify-center"><Icon name="X" size={15} /></span>;

    let vorigeGroep = null;
    return (
        <div className="space-y-4">
            <Card className="p-4 space-y-3">
                <p className="text-sm text-stone-600 dark:text-stone-300">Kies twee of meer gebruikers en zie hun rechten naast elkaar. Klik op een vakje om een recht aan of uit te zetten.</p>
                <div className="flex flex-wrap items-center gap-2">
                    {gekozen.map(u => (
                        <span key={u.id} className="h-9 pl-3 pr-1 rounded-full bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-200 inline-flex items-center gap-1 text-sm font-semibold">
                            {naamVan(u)}
                            <button type="button" aria-label={'Verwijder ' + naamVan(u)} onClick={() => zet(ids.filter(i => i !== u.id))} className="w-7 h-7 rounded-full hover:bg-teal-100 dark:hover:bg-teal-900 inline-flex items-center justify-center"><Icon name="X" size={14} /></button>
                        </span>
                    ))}
                    {ids.length < MAX && vrij.length > 0 && (
                        <Select className="h-9 w-56 text-sm" value="" onChange={e => e.target.value && zet([...ids, e.target.value])}>
                            <option value="">+ Gebruiker toevoegen</option>
                            {vrij.map(u => <option key={u.id} value={u.id}>{u.email || naamVan(u)}</option>)}
                        </Select>
                    )}
                </div>
                {info.length >= 2 && (
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative flex-1 min-w-[12rem]">
                            <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Zoek een recht…" className="w-full h-10 pl-9 pr-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm outline-none focus:border-teal-500" />
                        </div>
                        <div className="min-w-[14rem]"><Toggle checked={verschil} onChange={setVerschil} label={`Enkel verschillen (${aantalVerschil})`} /></div>
                    </div>
                )}
            </Card>

            {info.length < 2 ? (
                <Card className="p-8 text-center text-sm text-stone-500">
                    <Icon name="Users" size={28} className="mx-auto mb-2 text-stone-300" />
                    Kies hierboven minstens twee gebruikers.
                </Card>
            ) : (
                <Card className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                        <thead>
                            <tr className="border-b border-stone-200 dark:border-stone-800 align-bottom">
                                <th className="text-left font-semibold text-stone-500 px-4 py-3 min-w-[14rem]">Recht</th>
                                {info.map(x => (
                                    <th key={x.u.id} className="px-2 py-3 font-semibold text-center min-w-[7.5rem]">
                                        <button type="button" onClick={() => go(`admin/dashboard/${x.u.id}/rechten`)} className="block mx-auto max-w-[9rem] truncate hover:text-teal-700" title={x.u.email}>{naamVan(x.u)}</button>
                                        <span className="block text-[11px] font-normal text-stone-500">{x.pakket} · {RIGHTS.length - x.uit.length}/{RIGHTS.length}</span>
                                        <button type="button" onClick={() => kopieer(x)} className="mt-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:underline">Kopieer naar de anderen</button>
                                    </th>
                                ))}
                                <th className="px-2 py-3 text-[11px] font-semibold text-stone-500 text-center">Voor iedereen</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr className="border-b border-stone-100 dark:border-stone-800">
                                <td className="px-4 py-2 text-stone-600 dark:text-stone-300">Taal</td>
                                {info.map(x => { const t = TALEN.find(l => l.id === (x.u.taal || 'nl')) || TALEN[0]; return <td key={x.u.id} className="text-center text-xs">{t.vlag} {t.id.toUpperCase()}{x.u.taalVast && <Icon name="Lock" size={11} className="inline ml-1 text-stone-400" />}</td>; })}
                                <td />
                            </tr>
                            {rijen.map(r => {
                                const kop = r.group !== vorigeGroep; vorigeGroep = r.group;
                                const anders = verschilt(r.id);
                                return (
                                    <React.Fragment key={r.id}>
                                        {kop && <tr><td colSpan={info.length + 2} className="px-4 pt-4 pb-1 text-[11px] font-bold uppercase tracking-wide text-stone-400">{r.group}</td></tr>}
                                        <tr className={cx('border-b border-stone-100 dark:border-stone-800', anders && 'bg-amber-50/60 dark:bg-amber-950/20')}>
                                            <td className="px-4 py-1.5">
                                                <span className="flex items-center gap-2">
                                                    <Icon name={r.icon} size={15} className="text-stone-400 flex-none" />
                                                    <span className="min-w-0"><span className="block font-medium">{r.label}</span>{r.desc && <span className="block text-[11px] text-stone-500 leading-snug">{r.desc}</span>}</span>
                                                </span>
                                            </td>
                                            {info.map(x => (
                                                <td key={x.u.id} className="text-center py-1.5">
                                                    <button type="button" onClick={() => wissel(x, r.id)} title={`${r.label} bij ${naamVan(x.u)} ${x.uit.includes(r.id) ? 'aanzetten' : 'uitzetten'}`} className="rounded-lg hover:ring-2 hover:ring-teal-300">{cel(stand(x, r.id))}</button>
                                                </td>
                                            ))}
                                            <td className="text-center whitespace-nowrap px-2">
                                                {anders && <>
                                                    <button type="button" onClick={() => maakGelijk(r.id, true)} title="Voor iedereen aan" className="w-7 h-7 rounded-lg text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/40 inline-flex items-center justify-center"><Icon name="Check" size={15} /></button>
                                                    <button type="button" onClick={() => maakGelijk(r.id, false)} title="Voor iedereen uit" className="w-7 h-7 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 inline-flex items-center justify-center"><Icon name="X" size={15} /></button>
                                                </>}
                                            </td>
                                        </tr>
                                    </React.Fragment>
                                );
                            })}
                            {!rijen.length && <tr><td colSpan={info.length + 2} className="px-4 py-8 text-center text-stone-500">{verschil && !zoek ? 'Geen verschillen: deze gebruikers hebben precies dezelfde rechten.' : 'Geen recht gevonden.'}</td></tr>}
                        </tbody>
                    </table>
                    <p className="px-4 py-3 text-[11px] text-stone-500 flex flex-wrap gap-x-4 gap-y-1 border-t border-stone-100 dark:border-stone-800">
                        <span className="inline-flex items-center gap-1.5">{cel('aan')} mag het gebruiken</span>
                        <span className="inline-flex items-center gap-1.5">{cel('uit')} staat uit</span>
                        <span className="inline-flex items-center gap-1.5">{cel('pakket')} aan, maar niet in zijn pakket</span>
                        <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-amber-50 border border-amber-200" /> verschilt tussen de gebruikers</span>
                    </p>
                </Card>
            )}
        </div>
    );
}
