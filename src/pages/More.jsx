import React, { useRef, useState } from 'react';
import Icon from '../lib/icons.jsx';
import { useStore } from '../state/store.jsx';
import { useUi } from '../state/ui.jsx';
import { Card, Toggle, Row, Button, Merk } from '../components/ui.jsx';
import { APP_VERSION } from '../lib/constants.js';
import { cx } from '../lib/utils.js';
import { exportCSV, exportPDF, exportBackup, importBackup } from '../lib/exporters.js';
import { Locaties, Categorieen, Eenheden } from './meer/Beheer.jsx';
import { Delen } from './meer/Delen.jsx';
import { Statistieken, Logboek } from './meer/Inzicht.jsx';
import { Gebruikers, Dashboard, TourEditor } from './meer/Admin.jsx';
import { Gezin } from './meer/Gezin.jsx';
import { PushSettings } from '../components/PushSettings.jsx';
import { Snelkoppelingen } from './meer/Snelkoppelingen.jsx';
import { Prullenbak } from './meer/Prullenbak.jsx';
import { MijnPakket } from './meer/MijnPakket.jsx';
import { Privacy } from './meer/Privacy.jsx';
import { Support } from './meer/Support.jsx';
import { Gered } from './meer/Gered.jsx';
import { Budget } from './meer/Budget.jsx';
import { Bewaargids } from './meer/Bewaargids.jsx';
import { Soorten } from './meer/Soorten.jsx';
import { Tabbladen } from './meer/Tabbladen.jsx';
import { Jaaroverzicht, Seizoen } from './meer/Jaar.jsx';
import { Privacyverklaring, Voorwaarden } from './meer/Juridisch.jsx';
import { Vrienden } from './meer/Vrienden.jsx';
import { EXTRA_TYPES } from '../lib/constants.js';
import { AccentKiezer } from '../components/AccentKiezer.jsx';
import { t as T, taal, TALEN } from '../lib/i18n.js';

const SUBPAGES = {
    locaties: { title: T("Locaties & lades"), C: Locaties, right: 'locaties' },
    categorieen: { title: T("Categorieën"), C: Categorieen, right: 'categorieen' },
    eenheden: { title: T("Eenheden"), C: Eenheden, right: 'categorieen' },
    delen: { title: T("Delen"), C: Delen, right: 'delen' },
    gezin: { title: T("Gezinsleden"), C: Gezin },
    snelkoppelingen: { title: T("Snelkoppelingen"), C: Snelkoppelingen },
    statistieken: { title: T("Statistieken"), C: Statistieken, right: 'stats' },
    gered: { title: T("Bespaard & badges"), C: Gered, right: 'gered' },
    budget: { title: T("Budget"), C: Budget, right: 'budget' },
    bewaargids: { title: T("Bewaargids"), C: Bewaargids, right: 'bewaargids' },
    jaaroverzicht: { title: T("Jaaroverzicht"), C: Jaaroverzicht, right: 'jaaroverzicht' },
    seizoen: { title: T("Seizoenskalender"), C: Seizoen, right: 'seizoen' },
    vrienden: { title: T("Vrienden uitnodigen"), C: Vrienden, right: 'vriendUitnodigen' },
    privacyverklaring: { title: T("Privacyverklaring"), C: Privacyverklaring },
    voorwaarden: { title: T("Algemene voorwaarden"), C: Voorwaarden },
    soorten: { title: T("Soorten voorraad"), C: Soorten },
    tabbladen: { title: T("Tabbladen onderaan"), C: Tabbladen },
    logboek: { title: T("Logboek"), C: Logboek, right: 'logboek' },
    prullenbak: { title: T("Prullenbak"), C: Prullenbak },
    pakket: { title: T("Mijn pakket"), C: MijnPakket },
    meldingen: { title: T("Meldingen"), C: Meldingen },
    privacy: { title: T("Privacy & account"), C: Privacy },
    support: { title: T("Vraag of probleem"), C: Support },
    export: { title: T("Exporteren & back-up"), C: Exporteren, right: 'export' },
    gebruikers: { title: T("Gebruikers"), C: Gebruikers, admin: true },
    dashboard: { title: T("Dashboard"), C: Dashboard, admin: true },
    tour: { title: T("Rondleiding aanpassen"), C: TourEditor, admin: true }
};

export const subpageTitle = (sub) => (SUBPAGES[sub] ? SUBPAGES[sub].title : null);

export default function More() {
    const { route } = useUi();
    const { isAdmin, canSee } = useStore();
    const sp = SUBPAGES[route.sub];
    if (sp && (!sp.admin || isAdmin) && (!sp.right || canSee(sp.right))) return <sp.C />;
    if (route.sub) return <Redirect to="meer" />;
    return <MoreHome />;
}

function Redirect({ to }) {
    const { go } = useUi();
    React.useEffect(() => { go(to); }, []);
    return null;
}

function MoreHome() {
    const { user, me, isAdmin, accounts, ownerId, globalSettings, canSee, actions, eigenPakket } = useStore();
    const { go, setShowTour, setShowNews } = useUi();
    const purple = 'bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-300';
    const kanExport = canSee('export');
    const meldingUitleg = globalSettings.push && globalSettings.push.publicKey ? T("Op je gsm en per mail, kies zelf wat je krijgt") : T("Een seintje als er iets vervalt");

    return (
        <div className="max-w-5xl mx-auto space-y-5">
            {/* Profiel + pakket */}
            <Card className="p-4">
                <div className="flex items-center gap-4">
                    {user.photoURL ? <img src={user.photoURL} alt="" className="w-14 h-14 rounded-full object-cover" referrerPolicy="no-referrer" />
                        : <span className="w-14 h-14 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-xl font-bold">{(user.displayName || user.email || '?')[0].toUpperCase()}</span>}
                    <div className="min-w-0 flex-1">
                        <p className="font-bold text-lg text-stone-900 dark:text-white truncate">{user.displayName || T("Gebruiker")}</p>
                        <p className="text-sm text-stone-500 truncate">{user.email}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                        {isAdmin && <span className="text-xs font-bold px-2 py-1 rounded-lg bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300">{T("Admin")}</span>}
                        <button type="button" onClick={actions.logout} className="h-8 px-2.5 -mr-1 rounded-lg text-sm font-medium text-stone-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1.5">
                            <Icon name="LogOut" size={15} />{T("Uitloggen")}
                        </button>
                    </div>
                </div>
                <button type="button" onClick={() => go('meer/pakket')} className="mt-3 w-full rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 px-3 py-2.5 flex items-center gap-3 text-left hover:bg-amber-50 dark:hover:bg-amber-950/40">
                    <Icon name="Star" size={17} className="text-amber-500" />
                    <span className="flex-1 min-w-0"><span className="block text-sm font-semibold">{T("Mijn pakket:")} {T(eigenPakket.naam)}</span><span className="block text-xs text-stone-500 truncate">{(eigenPakket.prijs && T(eigenPakket.prijs)) || T("Wat zit erin en hoeveel ruimte heb je nog")}</span></span>
                    <Icon name="ChevronRight" size={16} className="text-stone-400" />
                </button>
            </Card>

            {/* Groepen: op een groot scherm netjes in twee kolommen */}
            <div className="lg:columns-2 lg:gap-5">
                {accounts.length > 1 && (
                    <Group title={T("Voorraad")}>
                        {accounts.map(a => (
                            <Row key={a.id} icon={a.id === user.uid ? 'Home' : 'Users'} title={a.label} subtitle={a.id === user.uid ? user.email : a.viaAdmin ? T("via admin") : T("gedeeld met jou")}
                                onClick={a.id === ownerId ? undefined : () => actions.switchAccount(a.id)}
                                right={a.id === ownerId ? <Icon name="Check" size={18} className="text-teal-600" /> : undefined} />
                        ))}
                    </Group>
                )}

                <Group title={T("Jouw app")}>
                    <Row icon="Bell" title={T("Meldingen")} subtitle={meldingUitleg} onClick={() => go('meer/meldingen')} />
                    <Row icon="Layers" title={T("Tabbladen onderaan")} subtitle={T("Kies welke tabbladen in de balk onderaan staan")} onClick={() => go('meer/tabbladen')} />
                    <div className="px-4 py-1">
                        <div className="flex items-center justify-between gap-3 py-2">
                            <span className="text-sm font-medium">{T("Taal")}</span>
                            {me.taalVast
                                ? <span className="text-right text-sm text-stone-500">{(TALEN.find(x => x.id === taal) || TALEN[0]).vlag} {(TALEN.find(x => x.id === taal) || TALEN[0]).naam}<span className="block text-[11px]">{T("Ingesteld door de beheerder")}</span></span>
                                : <select value={taal} onChange={e => actions.setTaal(e.target.value)} aria-label={T("Taal")} className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-sm">
                                    {TALEN.map(x => <option key={x.id} value={x.id}>{x.vlag} {x.naam}</option>)}
                                </select>}
                        </div>
                        <Toggle checked={!!me.darkMode} onChange={() => actions.toggleDark()} label={T("Donker thema")} />
                        {canSee('accentkleur') && <div className="py-2.5">
                            <p className="text-sm font-medium mb-2">{T("Accentkleur")}{me.accentVast && <span className="text-[11px] text-stone-500 font-normal ml-2">{T("Ingesteld door de beheerder")}</span>}</p>
                            <AccentKiezer value={me.accent} disabled={!!me.accentVast} onChange={id => actions.setMine({ accent: id })} />
                        </div>}
                        {canSee('balans') && <Toggle checked={!!me.showBalans} onChange={c => actions.setMine({ showBalans: c })} label={T("Controle-modus")} description={T("Een Controle-knop bij elke lade om snel na te tellen")} />}
                    </div>
                </Group>

                <Group title={T("Samen")}>
                    <Row icon="User" title={T("Gezinsleden")} subtitle={me.gezinsleden && me.gezinsleden.length ? T("{0} personen op dit account", me.gezinsleden.length) : T("Wie gebruikt dit account? Elk met eigen naam")} onClick={() => go('meer/gezin')} />
                    {canSee('vriendUitnodigen') && <Row icon="Gift" title={T("Vrienden uitnodigen")} subtitle={T("Een maand gratis per vriend die een pakket kiest")} onClick={() => go('meer/vrienden')} />}
                    {canSee('delen') && <Row icon="Users" title={T("Delen")} subtitle={T("Nodig iemand uit of maak een bekijk-link")} onClick={() => go('meer/delen')} />}
                </Group>

                {(canSee('locaties') || canSee('categorieen')) && (
                    <Group title={T("Je voorraad inrichten")}>
                        {canSee('locaties') && <Row icon="Layers" title={T("Locaties & lades")} subtitle={T("Vriezers, frigo's, kasten en hun lades")} onClick={() => go('meer/locaties')} />}
                        {canSee('categorieen') && <Row icon="Tag" title={T("Categorieën")} subtitle={T("Met kleur, voor overzicht en filters")} onClick={() => go('meer/categorieen')} />}
                        {canSee('categorieen') && <Row icon="List" title={T("Eenheden")} subtitle={T("Stuks, zak, pot…")} onClick={() => go('meer/eenheden')} />}
                    </Group>
                )}
                {(EXTRA_TYPES.some(t => canSee(t.id)) || canSee('moedermelk')) && (
                    <Group title={T("Meer dan eten")}>
                        <Row icon="Pill" title={T("Soorten voorraad")} subtitle={T("Medicijnkast, huishouden, dierenvoer, wijnkelder, moedermelk")} onClick={() => go('meer/soorten')} />
                    </Group>
                )}

                <Group title={T("Gegevens")}>
                    {canSee('stats') && <Row icon="Chart" title={T("Statistieken")} subtitle={T("Opgegeten, weggegooid en waarde")} onClick={() => go('meer/statistieken')} />}
                    {canSee('gered') && <Row icon="Trophy" title={T("Bespaard & badges")} subtitle={T("Wat je redde, badges en de uitdaging van de maand")} onClick={() => go('meer/gered')} />}
                    {canSee('jaaroverzicht') && <Row icon="Calendar" title={T("Jaaroverzicht")} subtitle={T("Je jaar in cijfers, om te delen")} onClick={() => go('meer/jaaroverzicht')} />}
                    {canSee('budget') && <Row icon="Wallet" title={T("Budget")} subtitle={T("Je uitgaven per maand, winkel en categorie")} onClick={() => go('meer/budget')} />}
                    {canSee('logboek') && <Row icon="Log" title={T("Logboek")} subtitle={T("Wie deed wat, en wanneer")} onClick={() => go('meer/logboek')} />}
                    <Row icon="Trash" title={T("Prullenbak")} subtitle={T("30 dagen terug te zetten")} onClick={() => go('meer/prullenbak')} />
                    {kanExport && <Row icon="Download" title={T("Exporteren & back-up")} subtitle={T("Excel, PDF, afdrukken, back-up")} onClick={() => go('meer/export')} />}
                    <Row icon="Lock" title={T("Privacy & account")} subtitle={T("Je gegevens downloaden of je account verwijderen")} onClick={() => go('meer/privacy')} />
                </Group>

                <Group title={T("Hulp")}>
                    {globalSettings.tourSteps && globalSettings.tourSteps.length > 0 && <Row icon="Help" title={T("Rondleiding bekijken")} onClick={() => setShowTour(true)} right={null} />}
                    {canSee('bewaargids') && <Row icon="Leaf" title={T("Bewaargids")} subtitle={T("Hoelang blijft iets goed, invriezen en ontdooien")} onClick={() => go('meer/bewaargids')} />}
                    {canSee('seizoen') && <Row icon="Leaf" title={T("Seizoenskalender")} subtitle={T("Welke groenten en fruit nu op hun best zijn")} onClick={() => go('meer/seizoen')} />}
                    <Row icon="Zap" title={T("Snelkoppelingen")} subtitle={T("Scannen of toevoegen vanaf je beginscherm")} onClick={() => go('meer/snelkoppelingen')} />
                    <Row icon="Sparkles" title={T("Wat is er nieuw")} subtitle={T("Versie {0}", APP_VERSION)} onClick={() => setShowNews(true)} right={null} />
                    <Row icon="Message" title={T("Vraag of probleem melden")} subtitle={T("Rechtstreeks naar de beheerder, met schermafbeelding")} onClick={() => go('meer/support')} />
                    <Row icon="FileText" title={T("Privacyverklaring")} onClick={() => go('meer/privacyverklaring')} />
                    <Row icon="FileText" title={T("Algemene voorwaarden")} onClick={() => go('meer/voorwaarden')} />
                </Group>

                {isAdmin && (
                    <Group title={T("Admin")}>
                        <Row icon="Dashboard" iconTone={purple} title={T("Beheerpagina")} subtitle={T("Gebruikers, pakketten, server en meer")} onClick={() => go('admin')} />
                        <Row icon="Users" iconTone={purple} title={T("Gebruikers")} onClick={() => go('meer/gebruikers')} />
                        <Row icon="Edit" iconTone={purple} title={T("Rondleiding aanpassen")} onClick={() => go('meer/tour')} />
                        <div className="px-4 py-1">
                            <Toggle checked={globalSettings.maintenance} onChange={c => actions.setGlobal('maintenance', { active: c })} label={T("Onderhoudsmodus")} description={T("Blokkeert de app voor gewone gebruikers")} />
                            <Toggle checked={globalSettings.onboardingActive} onChange={c => actions.setGlobal('onboarding', { isActive: c })} label={T("Rondleiding voor nieuwe gebruikers")} />
                        </div>
                    </Group>
                )}
            </div>

            <p className="text-center text-xs text-stone-400 pb-4"><Merk className="font-semibold" /> {T("· versie")} {APP_VERSION}</p>
        </div>
    );
}

// Instellingen → Meldingen
function Meldingen() {
    const { me, canSee, actions } = useStore();
    return (
        <div className="max-w-2xl mx-auto space-y-4">
            <Card className="px-4 py-2"><PushSettings /></Card>
            <Card className="px-4 py-1">
                <Toggle checked={!me.nieuwsMailUit} onChange={c => actions.setMine({ nieuwsMailUit: !c })} label={T("Nieuws van Voorraad. per mail")} description={T("Af en toe een mail over nieuwe functies of aanbiedingen. Belangrijke berichten over je account krijg je altijd.")} />
            </Card>
            {canSee('tipsMail') && <Card className="px-4 py-1">
                <Toggle checked={!me.tipsMailUit} onChange={c => actions.setMine({ tipsMailUit: !c })} label={T("Tips per mail")} description={T("Een paar mails met tips in je eerste week, en een seintje als je de app lang niet opende")} />
            </Card>}
        </div>
    );
}

// Instellingen → Exporteren & back-up
function Exporteren() {
    const { ownerId, items, locById, ladeById, actions } = useStore();
    const { go, confirm } = useUi();
    const fileRef = useRef(null);
    const run = async (fn, okMsg) => { try { await fn(); if (okMsg) actions.notify(okMsg); } catch (e) { actions.notify(e.message || T("Er ging iets mis"), 'error'); } };
    const restore = async (e) => {
        const f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!f) return;
        if (!(await confirm({ title: T("Back-up herstellen?"), message: T("De gegevens uit het bestand worden toegevoegd aan je huidige voorraad. Er wordt niets overschreven."), confirmLabel: T("Herstellen") }))) return;
        try { const r = await importBackup(f, ownerId); actions.notify(T("Back-up hersteld ({0} producten)", r.items)); }
        catch (err) { actions.notify(err.message || T("Kon de back-up niet herstellen"), 'error'); }
    };
    return (
        <div className="max-w-2xl mx-auto">
            <Group title={T("Exporteren")}>
                <Row icon="Download" title={T("Excel (CSV)")} subtitle={T("Alle producten in een tabel")} onClick={() => exportCSV(items, locById, ladeById)} right={null} />
                <Row icon="Download" title={T("PDF")} subtitle={T("Overzicht om te bewaren of te delen")} onClick={() => run(() => exportPDF(items, locById, ladeById))} right={null} />
                <Row icon="Printer" title={T("Afdrukken")} subtitle={T("Je voorraad op papier")} onClick={() => { go('voorraad'); setTimeout(() => window.print(), 400); }} right={null} />
            </Group>
            <Group title={T("Back-up")}>
                <Row icon="Download" title={T("Back-up maken")} subtitle={T("Alles als bestand, om later terug te zetten")} onClick={() => run(() => exportBackup(ownerId))} right={null} />
                <Row icon="Upload" title={T("Back-up herstellen")} subtitle={T("Voegt toe, overschrijft niets")} onClick={() => fileRef.current && fileRef.current.click()} right={null} />
            </Group>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={restore} />
        </div>
    );
}

export function Group({ title, children }) {
    return (
        <section className="break-inside-avoid mb-5">
            <h3 className="text-[13px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400 mb-2 px-1">{title}</h3>
            <Card className="overflow-hidden divide-y divide-stone-100 dark:divide-stone-800">{children}</Card>
        </section>
    );
}
