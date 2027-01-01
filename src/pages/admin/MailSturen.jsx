import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../../lib/icons.jsx';
import { db } from '../../lib/firebase.js';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, SectionTitle, Select, Input, Textarea, Segmented } from '../../components/ui.jsx';
import { serverApi } from '../../lib/serverApi.js';
import { pakketVan, allePakketten } from '../../lib/pakketten.js';
import { TALEN } from '../../lib/i18n.js';
import { cx, toDate, formatDateTime } from '../../lib/utils.js';
import { useGroepen } from './Groepen.jsx';

const naamVan = (u) => u.displayName || u.email || u.id;

// Beheer → App-instellingen → Mail sturen
export function MailSturen() {
    const { usersList, globalSettings, user, actions } = useStore();
    const { confirm } = useUi();
    const { groepen } = useGroepen();
    const server = globalSettings.push && globalSettings.push.fotoUrl;
    const [doel, setDoel] = useState('iedereen');
    const [waarde, setWaarde] = useState('');
    const [gekozen, setGekozen] = useState([]);
    const [soort, setSoort] = useState('nieuws');
    const [taal, setTaal] = useState('nl');
    const [onderwerp, setOnderwerp] = useState({ nl: '', fr: '', en: '' });
    const [tekst, setTekst] = useState({ nl: '', fr: '', en: '' });
    const [busy, setBusy] = useState(false);
    const [geschiedenis, setGeschiedenis] = useState([]);
    useEffect(() => db.collection('mailings').orderBy('op', 'desc').limit(20).onSnapshot(s => setGeschiedenis(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => { }), []);

    const pakketten = useMemo(() => allePakketten(globalSettings.pakketten), [globalSettings.pakketten]);

    const ontvangers = usersList.filter(u => {
        if (!u.email) return false;
        if (doel === 'groep') return (groepen.find(g => g.id === waarde) || { leden: [] }).leden.includes(u.id);
        if (doel === 'pakket') return pakketVan(u, globalSettings.pakketten).id === waarde;
        if (doel === 'taal') return (u.taal || 'nl') === waarde;
        if (doel === 'gebruikers') return gekozen.includes(u.id);
        return true;
    });
    const uitgeschreven = soort === 'nieuws' ? ontvangers.filter(u => u.nieuwsMailUit).length : 0;
    const geblokkeerd = ontvangers.filter(u => u.disabled).length;
    const netto = ontvangers.length - uitgeschreven - geblokkeerd + (soort === 'nieuws' ? ontvangers.filter(u => u.nieuwsMailUit && u.disabled).length : 0);
    const klaar = onderwerp.nl.trim() && tekst.nl.trim();
    const doelTekst = doel === 'iedereen' ? 'Iedereen' : doel === 'groep' ? 'Groep ' + ((groepen.find(g => g.id === waarde) || {}).naam || '?') : doel === 'pakket' ? 'Pakket ' + ((pakketten.find(p => p.id === waarde) || {}).naam || '?') : doel === 'taal' ? 'Taal ' + waarde.toUpperCase() : gekozen.length + ' gekozen gebruikers';

    const stuur = async (test) => {
        if (!server) { actions.notify('Stel eerst het adres van je server in bij Server & meldingen.', 'error'); return; }
        if (!test && !(await confirm({ title: `Mail naar ${netto} ${netto === 1 ? 'persoon' : 'personen'} sturen?`, message: `"${onderwerp.nl}" gaat naar: ${doelTekst}. Dit kan je niet ongedaan maken.`, confirmLabel: 'Versturen' }))) return;
        setBusy(true);
        try {
            const r = await serverApi(server, '/mailing', 'POST', { onderwerp, tekst, soort, doel: doelTekst, uids: ontvangers.map(u => u.id), test });
            actions.notify(test ? 'Testmail verstuurd naar jezelf' : `Wordt verstuurd naar ${r.aantal} ${r.aantal === 1 ? 'persoon' : 'personen'}`);
        } catch (e) { actions.notify(e.message, 'error'); }
        setBusy(false);
    };

    const vul = (s) => s.replace(/\{naam\}/g, (user.displayName || '').split(' ')[0] || 'Jan');
    return (
        <div className="grid gap-6 xl:grid-cols-[1fr_22rem] items-start">
            <div className="space-y-4">
                <section>
                    <SectionTitle>Naar wie?</SectionTitle>
                    <Card className="p-4 space-y-3">
                        <Segmented value={doel} onChange={v => { setDoel(v); setWaarde(''); }} options={[{ id: 'iedereen', label: 'Iedereen' }, { id: 'groep', label: 'Groep' }, { id: 'pakket', label: 'Pakket' }, { id: 'taal', label: 'Taal' }, { id: 'gebruikers', label: 'Kiezen' }]} />
                        {doel === 'groep' && <Select value={waarde} onChange={e => setWaarde(e.target.value)}><option value="">Kies een groep…</option>{groepen.map(g => <option key={g.id} value={g.id}>{g.naam} ({(g.leden || []).length})</option>)}</Select>}
                        {doel === 'pakket' && <Select value={waarde} onChange={e => setWaarde(e.target.value)}><option value="">Kies een pakket…</option>{pakketten.map(p => <option key={p.id} value={p.id}>{p.naam}</option>)}</Select>}
                        {doel === 'taal' && <Select value={waarde} onChange={e => setWaarde(e.target.value)}><option value="">Kies een taal…</option>{TALEN.map(t => <option key={t.id} value={t.id}>{t.vlag} {t.naam}</option>)}</Select>}
                        {doel === 'gebruikers' && <div className="max-h-56 overflow-y-auto rounded-xl border border-stone-200 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800">
                            {usersList.filter(u => u.email).map(u => (
                                <label key={u.id} className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer">
                                    <input type="checkbox" checked={gekozen.includes(u.id)} onChange={e => setGekozen(g => e.target.checked ? [...g, u.id] : g.filter(x => x !== u.id))} className="accent-teal-600 w-4 h-4" />
                                    <span className="flex-1 truncate">{naamVan(u)}</span><span className="text-xs text-stone-400 truncate">{u.email}</span>
                                </label>
                            ))}
                        </div>}
                        <div className="grid sm:grid-cols-2 gap-2">
                            {[['nieuws', 'Nieuws', 'Wie "Nieuws per mail" uitzette, krijgt niets.', 'Sparkles'], ['belangrijk', 'Belangrijk', 'Naar iedereen, bv. nieuwe voorwaarden of een storing.', 'Alert']].map(([id, lbl, uitleg, ic]) => (
                                <button key={id} type="button" onClick={() => setSoort(id)} className={cx('text-left rounded-xl border px-3 py-2', soort === id ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40' : 'border-stone-200 dark:border-stone-800')}>
                                    <span className="flex items-center gap-1.5 text-sm font-semibold"><Icon name={ic} size={15} />{lbl}</span>
                                    <span className="block text-xs text-stone-500">{uitleg}</span>
                                </button>
                            ))}
                        </div>
                        <p className="text-sm"><b>{netto}</b> {netto === 1 ? 'persoon krijgt' : 'personen krijgen'} deze mail{uitgeschreven > 0 && <span className="text-stone-500"> · {uitgeschreven} uitgeschreven</span>}{geblokkeerd > 0 && <span className="text-stone-500"> · {geblokkeerd} geblokkeerd</span>}</p>
                    </Card>
                </section>
                <section>
                    <SectionTitle>Wat?</SectionTitle>
                    <Card className="p-4 space-y-3">
                        <div className="flex gap-1.5">
                            {TALEN.map(t => (
                                <button key={t.id} type="button" onClick={() => setTaal(t.id)} className={cx('h-8 px-3 rounded-full text-sm font-semibold border inline-flex items-center gap-1.5', taal === t.id ? 'bg-teal-600 text-white border-teal-600' : 'border-stone-200 dark:border-stone-700')}>
                                    {t.vlag} {t.naam}{t.id !== 'nl' && !(onderwerp[t.id] || '').trim() && <span className="text-[10px] opacity-70">leeg</span>}
                                </button>
                            ))}
                        </div>
                        <Input value={onderwerp[taal]} onChange={e => setOnderwerp(o => ({ ...o, [taal]: e.target.value }))} placeholder={taal === 'nl' ? 'Onderwerp' : 'Onderwerp (leeg = Nederlands)'} />
                        <Textarea rows={9} value={tekst[taal]} onChange={e => setTekst(o => ({ ...o, [taal]: e.target.value }))} placeholder={taal === 'nl' ? 'Dag {naam},\n\nJe tekst…' : 'Laat leeg om de Nederlandse tekst te sturen'} />
                        <p className="text-xs text-stone-500">Gebruik <code>{'{naam}'}</code> voor de voornaam. Een lege regel begint een nieuwe alinea. Wie Frans of Engels als taal heeft, krijgt die versie als je ze invult, anders de Nederlandse.</p>
                        <div className="flex flex-wrap gap-2 justify-end">
                            <Button variant="secondary" icon="Mail" disabled={!klaar || busy} onClick={() => stuur(true)}>Test naar mij</Button>
                            <Button icon="Mail" disabled={!klaar || busy || !netto || (doel !== 'iedereen' && doel !== 'gebruikers' && !waarde)} onClick={() => stuur(false)}>Versturen</Button>
                        </div>
                    </Card>
                </section>
            </div>
            <div className="space-y-4">
                <section>
                    <SectionTitle>Voorbeeld</SectionTitle>
                    <Card className="p-4">
                        <p className="text-lg font-extrabold">Voorraad<span className="text-teal-600">.</span></p>
                        <p className="font-semibold mt-2">{vul((onderwerp[taal] || '').trim() || onderwerp.nl) || <span className="text-stone-400">Onderwerp</span>}</p>
                        <div className="text-sm text-stone-600 dark:text-stone-300 whitespace-pre-line mt-2">{vul((tekst[taal] || '').trim() || tekst.nl) || <span className="text-stone-400">Je tekst</span>}</div>
                        <span className="inline-block mt-3 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-sm font-semibold">Open Voorraad.</span>
                    </Card>
                </section>
                <section>
                    <SectionTitle>Verstuurd</SectionTitle>
                    <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                        {!geschiedenis.length && <p className="p-4 text-sm text-stone-500">Nog niets verstuurd.</p>}
                        {geschiedenis.map(m => (
                            <div key={m.id} className="px-4 py-2.5 text-sm">
                                <p className="font-medium truncate">{m.onderwerp}</p>
                                <p className="text-xs text-stone-500">{formatDateTime(toDate(m.op))} · {m.doel} · {m.status === 'bezig' ? `bezig ${m.verstuurd || 0}/${m.aantal}` : `${m.verstuurd}/${m.aantal} verstuurd`}{m.mislukt ? ` · ${m.mislukt} mislukt` : ''}{m.soort === 'belangrijk' ? ' · belangrijk' : ''}</p>
                            </div>
                        ))}
                    </Card>
                </section>
            </div>
        </div>
    );
}
