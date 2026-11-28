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
            <div className="space-y-6">
                <Proefperiode />
                <Kortingscodes />
                <Bedrijf />
                <PakketVragen />
            </div>
        </div>
    );
}

// ---------- Proefperiode voor nieuwe gebruikers ----------
function Proefperiode() {
    const { globalSettings } = useStore();
    const doc = globalSettings.pakketten || {};
    const pr = doc.proef || {};
    const zet = (patch) => db.collection('settings').doc('pakketten').set({ proef: { ...pr, ...patch } }, { merge: true });
    const betaald = (doc.lijst || []);
    return (
        <section className="space-y-3">
            <SectionTitle>Proefperiode</SectionTitle>
            <Card className="p-4 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={!!pr.actief} onChange={e => zet({ actief: e.target.checked })} className="w-4 h-4 accent-teal-600" />
                    <span className="text-sm font-medium">Nieuwe gebruikers krijgen eerst een proefperiode</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                    <Field label="Pakket"><Select value={pr.pakket || ''} onChange={e => zet({ pakket: e.target.value })}><option value="">Kies…</option>{betaald.map(p => <option key={p.id} value={p.id}>{p.naam}</option>)}</Select></Field>
                    <Field label="Aantal dagen"><Input type="number" min="1" defaultValue={pr.dagen || 30} onBlur={e => zet({ dagen: Math.max(1, parseInt(e.target.value) || 30) })} /></Field>
                </div>
                <p className="text-xs text-stone-500">Daarna krijgen ze het standaardpakket ({pakketVan({}, doc).naam}). Drie dagen en één dag voor het einde krijgen ze een herinnering. Werkt via je server.</p>
            </Card>
        </section>
    );
}

// ---------- Kortingscodes (beheer/codes) ----------
function Kortingscodes() {
    const { globalSettings, actions } = useStore();
    const doc = globalSettings.pakketten || {};
    const [d, setD] = useState(null);
    const [n, setN] = useState({ code: '', soort: 'gratis', pakket: '', maanden: 1, procent: 20, max: '', geldigTot: '' });
    React.useEffect(() => db.collection('beheer').doc('codes').onSnapshot(x => setD(x.exists ? x.data() : {}), () => setD({})), []);
    const lijst = (d && d.lijst) || [];
    const opslaan = (l) => db.collection('beheer').doc('codes').set({ lijst: l }, { merge: true });
    const maak = async () => {
        const code = n.code.trim().toUpperCase().replace(/\s+/g, '');
        if (!code || lijst.some(x => x.code === code)) { actions.notify(code ? 'Deze code bestaat al' : 'Geef een code in', 'error'); return; }
        if (n.soort === 'gratis' && !n.pakket) { actions.notify('Kies een pakket', 'error'); return; }
        await opslaan([...lijst, { code, soort: n.soort, pakket: n.pakket || null, maanden: Number(n.maanden) || 1, procent: Number(n.procent) || 0, max: n.max ? Number(n.max) : null, geldigTot: n.geldigTot || null, gebruikt: 0, gebruikers: [], gemaaktOp: new Date() }]);
        setN({ ...n, code: '' }); actions.notify('Code ' + code + ' gemaakt');
    };
    const naam = (id) => (allePakketten(doc).find(p => p.id === id) || {}).naam || 'elk pakket';
    return (
        <section className="space-y-3">
            <SectionTitle>Kortingscodes</SectionTitle>
            <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                {lijst.map(x => (
                    <div key={x.code} className="flex items-center gap-3 px-4 py-2.5">
                        <code className={cx('font-bold text-sm', x.uit && 'line-through text-stone-400')}>{x.code}</code>
                        <span className="flex-1 min-w-0 text-xs text-stone-500 truncate">{x.soort === 'gratis' ? `${x.maanden} mnd ${naam(x.pakket)} gratis` : `${x.procent}% korting op ${naam(x.pakket)}`} · {x.gebruikt || 0}{x.max ? '/' + x.max : ''} gebruikt{x.geldigTot ? ' · tot ' + formatDate(x.geldigTot) : ''}</span>
                        <button type="button" className="text-xs font-semibold text-stone-500" onClick={() => opslaan(lijst.map(y => y.code === x.code ? { ...y, uit: !y.uit } : y))}>{x.uit ? 'Aanzetten' : 'Uitzetten'}</button>
                    </div>
                ))}
                <div className="p-4 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                        <Input value={n.code} onChange={e => setN({ ...n, code: e.target.value.toUpperCase() })} placeholder="Code, bv. WELKOM" />
                        <Select value={n.soort} onChange={e => setN({ ...n, soort: e.target.value })}><option value="gratis">Gratis maanden</option><option value="korting">% korting</option></Select>
                        <Select value={n.pakket} onChange={e => setN({ ...n, pakket: e.target.value })}><option value="">{n.soort === 'gratis' ? 'Kies pakket…' : 'Elk pakket'}</option>{(doc.lijst || []).map(p => <option key={p.id} value={p.id}>{p.naam}</option>)}</Select>
                        {n.soort === 'gratis'
                            ? <Input type="number" min="1" value={n.maanden} onChange={e => setN({ ...n, maanden: e.target.value })} placeholder="Maanden" />
                            : <Input type="number" min="1" max="100" value={n.procent} onChange={e => setN({ ...n, procent: e.target.value })} placeholder="% korting" />}
                        <Input type="number" min="1" value={n.max} onChange={e => setN({ ...n, max: e.target.value })} placeholder="Max. aantal keer (leeg = onbeperkt)" />
                        <input type="date" value={n.geldigTot} onChange={e => setN({ ...n, geldigTot: e.target.value })} className="h-11 px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm" title="Geldig tot" />
                    </div>
                    <Button icon="Plus" onClick={maak}>Code maken</Button>
                    <p className="text-xs text-stone-500">Gebruikers wisselen een code in bij Mijn pakket. Korting geldt voor elke betaling van dat abonnement.</p>
                </div>
            </Card>
        </section>
    );
}

// ---------- Gegevens van je onderneming (voor betalingsbewijzen) ----------
function Bedrijf() {
    const { globalSettings } = useStore();
    const b = globalSettings.bedrijf || {};
    const zet = (patch) => db.collection('settings').doc('bedrijf').set(patch, { merge: true });
    return (
        <section className="space-y-3">
            <SectionTitle>Je onderneming</SectionTitle>
            <Card className="p-4 space-y-2">
                <p className="text-xs text-stone-500">Staat op de betalingsbewijzen die klanten kunnen downloaden. Laat dit nakijken door je boekhouder.</p>
                <Input defaultValue={b.naam} placeholder="Naam onderneming" onBlur={e => zet({ naam: e.target.value.trim() })} />
                <Textarea rows={2} defaultValue={b.adres} placeholder="Adres" onBlur={e => zet({ adres: e.target.value.trim() })} />
                <div className="grid grid-cols-2 gap-2">
                    <Input defaultValue={b.ondernemingsnummer} placeholder="Ondernemingsnummer" onBlur={e => zet({ ondernemingsnummer: e.target.value.trim() })} />
                    <Input defaultValue={b.email} placeholder="E-mail voor klanten" onBlur={e => zet({ email: e.target.value.trim() })} />
                    <Select value={String(b.btw || 0)} onChange={e => zet({ btw: Number(e.target.value) })}><option value="0">Geen btw (vrijstelling)</option><option value="21">21% btw inbegrepen</option><option value="6">6% btw inbegrepen</option></Select>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!b.factuur} onChange={e => zet({ factuur: e.target.checked })} className="w-4 h-4 accent-teal-600" />Noem het "factuur"</label>
                </div>
                {!b.btw && <Input defaultValue={b.btwVermelding} placeholder="Vermelding, bv. Bijzondere vrijstellingsregeling kleine ondernemingen" onBlur={e => zet({ btwVermelding: e.target.value.trim() })} />}
            </Card>
        </section>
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
                    <div className="grid grid-cols-2 gap-2">
                        <Field label="Bedrag in € (voor betalen)"><Input type="number" min="0" step="0.01" inputMode="decimal" defaultValue={p.bedrag || ''} placeholder="0 = gratis" onBlur={e => { const v = Math.max(0, Math.round(parseFloat(String(e.target.value).replace(',', '.')) * 100) / 100 || 0); zet({ bedrag: v }); }} /></Field>
                        <Field label="Betalen per">
                            <Select value={p.interval || '1 month'} onChange={e => zet({ interval: e.target.value })}>
                                <option value="1 month">maand</option><option value="3 months">3 maanden</option><option value="12 months">jaar</option>
                            </Select>
                        </Field>
                    </div>
                    <Field label="Prijs zoals je hem toont"><Input defaultValue={p.prijs} placeholder="Bv. € 2 / maand" onBlur={e => zet({ prijs: e.target.value.trim() })} /></Field>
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
