import React, { useEffect, useState } from 'react';
import Icon from '../../lib/icons.jsx';
import { db } from '../../lib/firebase.js';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, Textarea, Segmented, Chip, SectionTitle } from '../../components/ui.jsx';
import { resizeImage } from '../../lib/photo.js';
import { deviceName } from '../../lib/push.js';
import { sendMessage } from '../../components/Berichten.jsx';
import { APP_VERSION } from '../../lib/constants.js';
import { cx, formatDateTime, toDate } from '../../lib/utils.js';
import { t as T } from '../../lib/i18n.js';

const SOORTEN = { vraag: { label: T("Vraag"), icon: 'Help' }, probleem: { label: T("Probleem"), icon: 'Alert' }, idee: { label: T("Idee"), icon: 'Sparkles' } };
const STATUS = { open: ['Open', 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'], beantwoord: ['Beantwoord', 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200'], afgehandeld: ['Afgehandeld', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'] };
const sorteer = (a, b) => (toDate(b.op) || 0) - (toDate(a.op) || 0);

// Instellingen → Vraag of probleem melden
export function Support() {
    const { user, eigenPakket, actions } = useStore();
    const { openPhoto } = useUi();
    const [soort, setSoort] = useState('vraag');
    const [tekst, setTekst] = useState('');
    const [foto, setFoto] = useState('');
    const [busy, setBusy] = useState(false);
    const [lijst, setLijst] = useState([]);
    useEffect(() => db.collection('support').where('userId', '==', user.uid).onSnapshot(s => setLijst(s.docs.map(d => ({ id: d.id, ...d.data() })).sort(sorteer)), () => { }), [user.uid]);
    // Antwoorden als gelezen markeren
    useEffect(() => { lijst.filter(t => (t.antwoorden || []).length && !t.gelezenOp).forEach(t => db.collection('support').doc(t.id).update({ gelezenOp: new Date() }).catch(() => { })); }, [lijst]);
    const stuur = async () => {
        setBusy(true);
        try {
            await db.collection('support').add({ userId: user.uid, email: user.email || '', naam: user.displayName || '', soort, tekst: tekst.trim(), foto: foto || null, status: 'open', op: new Date(),
                info: { versie: APP_VERSION, toestel: deviceName(), scherm: `${window.innerWidth}×${window.innerHeight}`, pakket: eigenPakket.naam }, antwoorden: [] });
            setTekst(''); setFoto(''); actions.notify(T("Verstuurd. Je krijgt een antwoord in de app."));
        } catch (e) { actions.notify(T("Versturen mislukt: ") + e.message, 'error'); }
        setBusy(false);
    };
    const kiesFoto = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) setFoto(await resizeImage(f, 1100, 0.7)); };
    return (
        <div className="max-w-2xl mx-auto space-y-5">
            <Card className="p-4 space-y-3">
                <Segmented value={soort} onChange={setSoort} options={Object.entries(SOORTEN).map(([id, s]) => ({ id, label: s.label, icon: s.icon }))} />
                <Textarea rows={4} value={tekst} onChange={e => setTekst(e.target.value)} placeholder={soort === 'probleem' ? T("Wat ging er mis? Wat deed je net daarvoor?") : soort === 'idee' ? T("Wat zou je graag in de app zien?") : T("Wat wil je weten?")} />
                <div className="flex flex-wrap items-center gap-3">
                    {foto ? <span className="relative"><img src={foto} alt={T("Schermafbeelding")} className="h-16 rounded-lg border border-stone-200 dark:border-stone-700" /><button type="button" aria-label={T("Weghalen")} onClick={() => setFoto('')} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-stone-900 text-white flex items-center justify-center"><Icon name="X" size={12} /></button></span>
                        : <label className="h-9 px-3 rounded-xl text-sm font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 flex items-center gap-2 cursor-pointer"><Icon name="Camera" size={16} />{T("Schermafbeelding toevoegen")}<input type="file" accept="image/*" className="hidden" onChange={kiesFoto} /></label>}
                    <div className="flex-1" />
                    <Button icon="Message" disabled={!tekst.trim() || busy} onClick={stuur}>{T("Versturen")}</Button>
                </div>
                <p className="text-xs text-stone-500">{T("We sturen ook mee welke versie en welk toestel je gebruikt, zodat we het probleem sneller vinden.")}</p>
            </Card>
            {lijst.length > 0 && (
                <section>
                    <SectionTitle>{T("Je vragen")}</SectionTitle>
                    <div className="space-y-3">{lijst.map(t => <Ticket key={t.id} t={t} openPhoto={openPhoto} />)}</div>
                </section>
            )}
        </div>
    );
}

function Ticket({ t, openPhoto, children }) {
    const s = SOORTEN[t.soort] || SOORTEN.vraag, [lbl, cls] = STATUS[t.status] || STATUS.open;
    return (
        <Card className="p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm">
                <Icon name={s.icon} size={15} className="text-stone-400" /><span className="font-semibold">{s.label}</span>
                <span className={cx('text-[11px] font-semibold px-1.5 py-0.5 rounded', cls)}>{lbl}</span>
                <span className="flex-1" /><span className="text-xs text-stone-400">{formatDateTime(t.op)}</span>
            </div>
            <p className="text-sm whitespace-pre-line break-words">{t.tekst}</p>
            {t.foto && <button type="button" onClick={() => openPhoto({ src: t.foto, title: T("Schermafbeelding") })}><img src={t.foto} alt={T("Schermafbeelding")} className="h-24 rounded-lg border border-stone-200 dark:border-stone-700" /></button>}
            {(t.antwoorden || []).map((a, i) => (
                <div key={i} className="rounded-xl bg-teal-50 dark:bg-teal-950/30 px-3 py-2 text-sm">
                    <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-200 mb-0.5">{T("Antwoord ·")} {formatDateTime(a.op)}</p>
                    <p className="whitespace-pre-line break-words">{a.tekst}</p>
                </div>
            ))}
            {children}
        </Card>
    );
}

// ---------- Beheer → Support ----------
export function SupportBeheer() {
    const { usersList, user, actions } = useStore();
    const { openPhoto } = useUi();
    const [lijst, setLijst] = useState(null);
    const [filter, setFilter] = useState('open');
    useEffect(() => db.collection('support').onSnapshot(s => setLijst(s.docs.map(d => ({ id: d.id, ...d.data() })).sort(sorteer)), () => setLijst([])), []);
    if (!lijst) return <div className="h-40 rounded-2xl bg-stone-200/60 dark:bg-stone-800/60 animate-pulse" />;
    const tel = (st) => lijst.filter(t => st === 'alle' || (st === 'open' ? t.status !== 'afgehandeld' : t.status === st)).length;
    const shown = lijst.filter(t => filter === 'alle' || (filter === 'open' ? t.status !== 'afgehandeld' : t.status === filter));
    return (
        <div className="space-y-4 max-w-3xl">
            <div className="flex flex-wrap gap-1.5">
                {[['open', 'Nog te doen'], ['afgehandeld', 'Afgehandeld'], ['alle', 'Alles']].map(([id, l]) => <Chip key={id} active={filter === id} onClick={() => setFilter(id)}>{l} · {tel(id)}</Chip>)}
            </div>
            {!shown.length && <Card className="p-5 text-sm text-stone-500">{T("Geen vragen.")}</Card>}
            {shown.map(t => <SupportItem key={t.id} t={t} u={usersList.find(x => x.id === t.userId)} me={user} actions={actions} openPhoto={openPhoto} />)}
        </div>
    );
}

function SupportItem({ t, u, me, actions, openPhoto }) {
    const [txt, setTxt] = useState('');
    const [busy, setBusy] = useState(false);
    const antwoord = async (afsluiten) => {
        setBusy(true);
        try {
            const patch = { status: afsluiten ? 'afgehandeld' : 'beantwoord', gelezenOp: null };
            if (txt.trim()) {
                patch.antwoorden = [...(t.antwoorden || []), { tekst: txt.trim(), op: new Date(), door: me.uid }];
                await sendMessage([t.userId], `Antwoord op je ${(SOORTEN[t.soort] || SOORTEN.vraag).label.toLowerCase()}:\n\n${txt.trim()}`, 'info', me);
            }
            await db.collection('support').doc(t.id).update(patch);
            setTxt(''); actions.notify(txt.trim() ? T("Antwoord verstuurd") : T("Afgehandeld"));
        } catch (e) { actions.notify(e.message, 'error'); }
        setBusy(false);
    };
    return (
        <Ticket t={t} openPhoto={openPhoto}>
            <p className="text-xs text-stone-500"><a className="font-semibold text-teal-700 dark:text-teal-300" href={`#/admin/dashboard/${t.userId}/voorraad`}>{(u && (u.displayName || u.email)) || t.email || T("Gebruiker")}</a>{t.info ? T(" · {0} · versie {1} · {2}", t.info.toestel || '', t.info.versie || '?', t.info.pakket || '') : ''}</p>
            {t.status !== 'afgehandeld' ? (<>
                <Textarea rows={2} value={txt} onChange={e => setTxt(e.target.value)} placeholder={T("Antwoord (komt als bericht in de app)")} />
                <div className="flex flex-wrap gap-2">
                    <Button size="sm" icon="Message" disabled={!txt.trim() || busy} onClick={() => antwoord(false)}>{T("Antwoorden")}</Button>
                    <Button size="sm" variant="secondary" icon="Check" disabled={busy} onClick={() => antwoord(true)}>{txt.trim() ? T("Antwoorden en afhandelen") : T("Afhandelen")}</Button>
                </div>
            </>) : <button type="button" className="text-xs font-semibold text-stone-500" onClick={() => db.collection('support').doc(t.id).update({ status: 'open' })}>{T("Terug openzetten")}</button>}
        </Ticket>
    );
}
