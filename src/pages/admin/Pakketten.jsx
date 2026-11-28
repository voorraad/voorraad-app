import React, { useState } from 'react';
import Icon from '../../lib/icons.jsx';
import { db } from '../../lib/firebase.js';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, SectionTitle, Input, Textarea, ColorPicker, Chip, Select, Field } from '../../components/ui.jsx';
import { RIGHTS, RIGHT_GROUPS, DOT } from '../../lib/constants.js';
import { LIMIETEN, EXTRAS, ONBEPERKT, VOORBEELDEN, allePakketten, standaardId, pakketVan } from '../../lib/pakketten.js';
import { cx, plural, formatDate } from '../../lib/utils.js';

const nameOf = (u) => (u && (u.displayName || (u.email || '').split('@')[0])) || '?';
const nieuwId = () => Math.random().toString(36).slice(2, 9);

// Klein label met de naam van het pakket
export function PakketBadge({ p, className }) {
    if (!p) return null;
    return <span className={cx('inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300', className)}><Icon name="Star" size={10} className={p.id === 'onbeperkt' ? 'text-teal-600' : 'text-amber-500'} />{p.naam}{p.verlopen ? ' (verlopen)' : ''}</span>;
}

// ---------- Beheer → App → Pakketten ----------
export function PakkettenBeheer() {
    const { globalSettings, usersList, actions } = useStore();
    const doc = globalSettings.pakketten || {};
    const lijst = doc.lijst || [];
    const [open, setOpen] = useState(null);
    const opslaan = (patch) => db.collection('settings').doc('pakketten').set(patch, { merge: true });
    const tel = (id) => usersList.filter(u => pakketVan(u, doc).id === id).length;
    const nieuw = async () => { const p = { id: nieuwId(), naam: 'Nieuw pakket', kleur: 'blue', prijs: '', beschrijving: '', verborgen: [], limieten: {}, extras: { meldingen: true, mail: true } }; await opslaan({ lijst: [...lijst, p] }); setOpen(p.id); };
    const voorbeelden = async () => { await opslaan({ lijst: [...lijst, ...VOORBEELDEN.filter(v => !lijst.some(x => x.id === v.id))] }); actions.notify('Voorbeeldpakketten toegevoegd: pas ze gerust aan'); };
    return (
        <div className="grid gap-6 xl:grid-cols-2 items-start">
            <section className="space-y-3">
                <SectionTitle>Pakketten</SectionTitle>
                <Card className="p-4 text-sm text-stone-600 dark:text-stone-300 space-y-2">
                    <p>Een pakket bepaalt welke onderdelen iemand kan gebruiken en hoeveel ruimte hij heeft. Het pakket van de <b>eigenaar</b> van een voorraad geldt ook voor wie meebeheert.</p>
                    <p>Wie nog geen pakket heeft, krijgt het <b>standaardpakket</b>. Laat je dat op <i>Onbeperkt</i>, dan verandert er voor bestaande gebruikers niets.</p>
                    <label className="flex items-center gap-3 pt-1">
                        <span className="flex-1 font-medium text-stone-800 dark:text-stone-100">Standaardpakket</span>
                        <Select className="h-9 w-44 text-sm" value={standaardId(doc)} onChange={e => opslaan({ standaard: e.target.value })}>
                            {allePakketten(doc).map(p => <option key={p.id} value={p.id}>{p.naam}</option>)}
                        </Select>
                    </label>
                </Card>
                <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                    {allePakketten(doc).map(p => (
                        <PakketRij key={p.id} p={p} open={open === p.id} toggle={() => setOpen(open === p.id ? null : p.id)} aantal={tel(p.id)} standaard={standaardId(doc) === p.id}
                            zet={(patch) => opslaan({ lijst: lijst.map(x => x.id === p.id ? { ...x, ...patch } : x) })}
                            verwijder={() => opslaan({ lijst: lijst.filter(x => x.id !== p.id), ...(standaardId(doc) === p.id ? { standaard: 'onbeperkt' } : {}) })} />
                    ))}
                    <div className="flex flex-wrap gap-2 p-3">
                        <Button icon="Plus" onClick={nieuw}>Nieuw pakket</Button>
                        {!VOORBEELDEN.every(v => lijst.some(x => x.id === v.id)) && <Button variant="secondary" icon="Sparkles" onClick={voorbeelden}>Voorbeelden toevoegen (Gratis, Gezin, Plus)</Button>}
                    </div>
                </Card>
            </section>
            <PakketVragen />
        </div>
    );
}

function PakketRij({ p, open, toggle, zet, verwijder, aantal, standaard }) {
    const { confirm } = useUi();
    const ro = p.ingebouwd;
    const hidden = p.verborgen || [];
    return (
        <div>
            <button type="button" onClick={toggle} className="w-full flex items-center gap-3 px-4 py-3 text-left">
                <span className={cx('w-3 h-3 rounded-full flex-shrink-0', DOT[p.kleur] || DOT.gray)} />
                <span className="flex-1 min-w-0">
                    <span className="block font-semibold">{p.naam}{standaard && <span className="ml-2 text-[11px] font-semibold text-teal-700 dark:text-teal-300">standaard</span>}</span>
                    <span className="block text-xs text-stone-500 truncate">{p.prijs || (ro ? 'Ingebouwd' : 'Geen prijs')} · {hidden.length ? `${hidden.length} onderdelen niet inbegrepen` : 'alle onderdelen'}{LIMIETEN.some(l => p.limieten && p.limieten[l.id] !== undefined && p.limieten[l.id] !== '') ? ' · met limieten' : ''}</span>
                </span>
                <span className="text-xs text-stone-400 tabular-nums">{plural(aantal, 'gebruiker', 'gebruikers')}</span>
                <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={18} className="text-stone-400" />
            </button>
            {open && (ro ? <p className="px-4 pb-4 text-sm text-stone-500">Ingebouwd pakket: alles inbegrepen, geen limieten. Kan je niet aanpassen.</p> : (
                <div className="px-4 pb-4 space-y-4">
                    <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
                        <Field label="Naam"><Input defaultValue={p.naam} onBlur={e => e.target.value.trim() && zet({ naam: e.target.value.trim() })} /></Field>
                        <ColorPicker value={p.kleur} colors={DOT} onChange={k => zet({ kleur: k })} label={`Kleur van ${p.naam}`} />
                    </div>
                    <Field label="Prijs (zoals op de verkoopsite)"><Input defaultValue={p.prijs} placeholder="Bv. € 2 / maand" onBlur={e => zet({ prijs: e.target.value.trim() })} /></Field>
                    <Field label="Korte uitleg"><Textarea rows={2} defaultValue={p.beschrijving} onBlur={e => zet({ beschrijving: e.target.value.trim() })} /></Field>
                    <div>
                        <p className="text-sm font-semibold mb-1">Wat zit erin?</p>
                        {RIGHT_GROUPS.map(gr => (
                            <div key={gr} className="mt-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 mb-1">{gr}</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {RIGHTS.filter(r => r.group === gr).map(r => {
                                        const in_ = !hidden.includes(r.id);
                                        return <button key={r.id} type="button" onClick={() => zet({ verborgen: in_ ? [...hidden, r.id] : hidden.filter(x => x !== r.id) })}
                                            className={cx('h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border', in_ ? 'border-teal-300 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:border-teal-800 dark:text-teal-200' : 'border-stone-200 dark:border-stone-700 text-stone-400 line-through')}>
                                            <Icon name={r.icon} size={13} />{r.label}</button>;
                                    })}
                                </div>
                            </div>
                        ))}
                        <div className="mt-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 mb-1">Extra's</p>
                            <div className="flex flex-wrap gap-1.5">
                                {EXTRAS.map(x => {
                                    const in_ = !(p.extras && p.extras[x.id] === false);
                                    return <button key={x.id} type="button" onClick={() => zet({ extras: { ...(p.extras || {}), [x.id]: !in_ } })}
                                        className={cx('h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border', in_ ? 'border-teal-300 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:border-teal-800 dark:text-teal-200' : 'border-stone-200 dark:border-stone-700 text-stone-400 line-through')}>
                                        <Icon name={x.icon} size={13} />{x.label}</button>;
                                })}
                            </div>
                        </div>
                    </div>
                    <div>
                        <p className="text-sm font-semibold mb-1">Limieten <span className="font-normal text-stone-500">(leeg = onbeperkt)</span></p>
                        <div className="grid grid-cols-2 gap-2">
                            {LIMIETEN.map(l => (
                                <label key={l.id} className="text-xs text-stone-500">
                                    <span className="block mb-1">{l.label}</span>
                                    <Input type="number" min="0" inputMode="numeric" defaultValue={p.limieten && p.limieten[l.id] !== undefined ? p.limieten[l.id] : ''} placeholder="∞"
                                        onBlur={e => { const v = e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value) || 0); const lim = { ...(p.limieten || {}) }; if (v === undefined) delete lim[l.id]; else lim[l.id] = v; zet({ limieten: lim }); }} />
                                </label>
                            ))}
                        </div>
                    </div>
                    <Button variant="ghost" icon="Trash" className="text-red-600" onClick={async () => { if (await confirm({ title: `Pakket ${p.naam} verwijderen?`, message: aantal ? `${plural(aantal, 'gebruiker krijgt', 'gebruikers krijgen')} dan het standaardpakket.` : '', confirmLabel: 'Verwijderen', danger: true })) verwijder(); }}>Pakket verwijderen</Button>
                </div>
            ))}
        </div>
    );
}

// Vragen van gebruikers om een ander pakket
function PakketVragen() {
    const { usersList, globalSettings } = useStore();
    const doc = globalSettings.pakketten || {};
    const vragen = usersList.filter(u => u.pakketVraag && u.pakketVraag.pakket && u.pakketVraag.pakket !== pakketVan(u, doc).id);
    return (
        <section className="space-y-3">
            <SectionTitle>Vragen om een ander pakket</SectionTitle>
            <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                {!vragen.length && <p className="p-4 text-sm text-stone-500">Geen openstaande vragen.</p>}
                {vragen.map(u => {
                    const nu = pakketVan(u, doc), wil = allePakketten(doc).find(p => p.id === u.pakketVraag.pakket);
                    return (
                        <div key={u.id} className="p-4 space-y-2">
                            <p className="text-sm"><b>{nameOf(u)}</b> wil van <b>{nu.naam}</b> naar <b>{wil ? wil.naam : '?'}</b>.</p>
                            {u.pakketVraag.bericht && <p className="text-sm text-stone-500 italic">"{u.pakketVraag.bericht}"</p>}
                            <div className="flex gap-2">
                                <Button size="sm" icon="Check" onClick={() => db.collection('users').doc(u.id).set({ pakket: wil.id, pakketSinds: new Date(), pakketVraag: null }, { merge: true })}>Toekennen</Button>
                                <Button size="sm" variant="secondary" onClick={() => db.collection('users').doc(u.id).set({ pakketVraag: null }, { merge: true })}>Weigeren</Button>
                            </div>
                        </div>
                    );
                })}
            </Card>
        </section>
    );
}

// ---------- Per gebruiker: pakket kiezen ----------
export function UserPakket({ u }) {
    const { globalSettings, actions } = useStore();
    const doc = globalSettings.pakketten || {};
    const p = pakketVan(u, doc);
    const zet = async (patch, msg) => { await db.collection('users').doc(u.id).set(patch, { merge: true }); actions.notify(msg); };
    return (
        <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-stone-500 flex items-center gap-1.5"><Icon name="Star" size={15} className="text-amber-500" />Pakket</span>
            <Select className="h-9 w-44 text-sm" value={u.pakket || ''} onChange={e => zet({ pakket: e.target.value || null, pakketSinds: new Date(), pakketVraag: null }, `${nameOf(u)} heeft nu ${e.target.value ? allePakketten(doc).find(x => x.id === e.target.value).naam : 'het standaardpakket'}`)}>
                <option value="">Standaard ({pakketVan({}, doc).naam})</option>
                {allePakketten(doc).map(x => <option key={x.id} value={x.id}>{x.naam}</option>)}
            </Select>
            <label className="text-xs text-stone-500 flex items-center gap-1.5">tot
                <input type="date" className="h-9 px-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm" value={u.pakketTot || ''} onChange={e => zet({ pakketTot: e.target.value || null }, e.target.value ? `Pakket geldig tot ${formatDate(e.target.value)}` : 'Pakket zonder einddatum')} />
            </label>
            {p.verlopen && <span className="text-xs font-semibold text-red-600">Verlopen: nu standaardpakket</span>}
            {u.pakketVraag && u.pakketVraag.pakket && <span className="text-xs font-semibold text-amber-700">Vraagt {(allePakketten(doc).find(x => x.id === u.pakketVraag.pakket) || {}).naam}</span>}
        </div>
    );
}
