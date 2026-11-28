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

const SUBPAGES = {
    locaties: { title: 'Locaties & lades', C: Locaties, right: 'locaties' },
    categorieen: { title: 'Categorieën', C: Categorieen, right: 'categorieen' },
    eenheden: { title: 'Eenheden', C: Eenheden, right: 'categorieen' },
    delen: { title: 'Delen', C: Delen, right: 'delen' },
    gezin: { title: 'Gezinsleden', C: Gezin },
    snelkoppelingen: { title: 'Snelkoppelingen', C: Snelkoppelingen },
    statistieken: { title: 'Statistieken', C: Statistieken, right: 'stats' },
    logboek: { title: 'Logboek', C: Logboek, right: 'logboek' },
    prullenbak: { title: 'Prullenbak', C: Prullenbak },
    pakket: { title: 'Mijn pakket', C: MijnPakket },
    meldingen: { title: 'Meldingen', C: Meldingen },
    privacy: { title: 'Privacy & account', C: Privacy },
    support: { title: 'Vraag of probleem', C: Support },
    export: { title: 'Exporteren & back-up', C: Exporteren, right: 'export' },
    gebruikers: { title: 'Gebruikers', C: Gebruikers, admin: true },
    dashboard: { title: 'Dashboard', C: Dashboard, admin: true },
    tour: { title: 'Rondleiding aanpassen', C: TourEditor, admin: true }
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
    const meldingUitleg = globalSettings.push && globalSettings.push.publicKey ? 'Op je gsm en per mail, kies zelf wat je krijgt' : 'Een seintje als er iets vervalt';

    return (
        <div className="max-w-5xl mx-auto space-y-5">
            {/* Profiel + pakket */}
            <Card className="p-4">
                <div className="flex items-center gap-4">
                    {user.photoURL ? <img src={user.photoURL} alt="" className="w-14 h-14 rounded-full object-cover" referrerPolicy="no-referrer" />
                        : <span className="w-14 h-14 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-xl font-bold">{(user.displayName || user.email || '?')[0].toUpperCase()}</span>}
                    <div className="min-w-0 flex-1">
                        <p className="font-bold text-lg text-stone-900 dark:text-white truncate">{user.displayName || 'Gebruiker'}</p>
                        <p className="text-sm text-stone-500 truncate">{user.email}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                        {isAdmin && <span className="text-xs font-bold px-2 py-1 rounded-lg bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300">Admin</span>}
                        <button type="button" onClick={actions.logout} className="h-8 px-2.5 -mr-1 rounded-lg text-sm font-medium text-stone-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1.5">
                            <Icon name="LogOut" size={15} />Uitloggen
                        </button>
                    </div>
                </div>
                <button type="button" onClick={() => go('meer/pakket')} className="mt-3 w-full rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 px-3 py-2.5 flex items-center gap-3 text-left hover:bg-amber-50 dark:hover:bg-amber-950/40">
                    <Icon name="Star" size={17} className="text-amber-500" />
                    <span className="flex-1 min-w-0"><span className="block text-sm font-semibold">Mijn pakket: {eigenPakket.naam}</span><span className="block text-xs text-stone-500 truncate">{eigenPakket.prijs || 'Wat zit erin en hoeveel ruimte heb je nog'}</span></span>
                    <Icon name="ChevronRight" size={16} className="text-stone-400" />
                </button>
            </Card>

            {/* Groepen: op een groot scherm netjes in twee kolommen */}
            <div className="lg:columns-2 lg:gap-5">
                {accounts.length > 1 && (
                    <Group title="Voorraad">
                        {accounts.map(a => (
                            <Row key={a.id} icon={a.id === user.uid ? 'Home' : 'Users'} title={a.label} subtitle={a.id === user.uid ? user.email : a.viaAdmin ? 'via admin' : 'gedeeld met jou'}
                                onClick={a.id === ownerId ? undefined : () => actions.switchAccount(a.id)}
                                right={a.id === ownerId ? <Icon name="Check" size={18} className="text-teal-600" /> : undefined} />
                        ))}
                    </Group>
                )}

                <Group title="Jouw app">
                    <Row icon="Bell" title="Meldingen" subtitle={meldingUitleg} onClick={() => go('meer/meldingen')} />
                    <div className="px-4 py-1">
                        <Toggle checked={!!me.darkMode} onChange={() => actions.toggleDark()} label="Donker thema" />
                        {canSee('balans') && <Toggle checked={!!me.showBalans} onChange={c => actions.setMine({ showBalans: c })} label="Controle-modus" description="Een Controle-knop bij elke lade om snel na te tellen" />}
                    </div>
                </Group>

                <Group title="Samen">
                    <Row icon="User" title="Gezinsleden" subtitle={me.gezinsleden && me.gezinsleden.length ? `${me.gezinsleden.length} personen op dit account` : 'Wie gebruikt dit account? Elk met eigen naam'} onClick={() => go('meer/gezin')} />
                    {canSee('delen') && <Row icon="Users" title="Delen" subtitle="Nodig iemand uit of maak een bekijk-link" onClick={() => go('meer/delen')} />}
                </Group>

                {(canSee('locaties') || canSee('categorieen')) && (
                    <Group title="Je voorraad inrichten">
                        {canSee('locaties') && <Row icon="Layers" title="Locaties & lades" subtitle="Vriezers, frigo's, kasten en hun lades" onClick={() => go('meer/locaties')} />}
                        {canSee('categorieen') && <Row icon="Tag" title="Categorieën" subtitle="Met kleur, voor overzicht en filters" onClick={() => go('meer/categorieen')} />}
                        {canSee('categorieen') && <Row icon="List" title="Eenheden" subtitle="Stuks, zak, pot…" onClick={() => go('meer/eenheden')} />}
                    </Group>
                )}

                <Group title="Gegevens">
                    {canSee('stats') && <Row icon="Chart" title="Statistieken" subtitle="Opgegeten, weggegooid en waarde" onClick={() => go('meer/statistieken')} />}
                    {canSee('logboek') && <Row icon="Log" title="Logboek" subtitle="Wie deed wat, en wanneer" onClick={() => go('meer/logboek')} />}
                    <Row icon="Trash" title="Prullenbak" subtitle="30 dagen terug te zetten" onClick={() => go('meer/prullenbak')} />
                    {kanExport && <Row icon="Download" title="Exporteren & back-up" subtitle="Excel, PDF, afdrukken, back-up" onClick={() => go('meer/export')} />}
                    <Row icon="Lock" title="Privacy & account" subtitle="Je gegevens downloaden of je account verwijderen" onClick={() => go('meer/privacy')} />
                </Group>

                <Group title="Hulp">
                    {globalSettings.tourSteps && globalSettings.tourSteps.length > 0 && <Row icon="Help" title="Rondleiding bekijken" onClick={() => setShowTour(true)} right={null} />}
                    <Row icon="Zap" title="Snelkoppelingen" subtitle="Scannen of toevoegen vanaf je beginscherm" onClick={() => go('meer/snelkoppelingen')} />
                    <Row icon="Sparkles" title="Wat is er nieuw" subtitle={`Versie ${APP_VERSION}`} onClick={() => setShowNews(true)} right={null} />
                    <Row icon="Message" title="Vraag of probleem melden" subtitle="Rechtstreeks naar de beheerder, met schermafbeelding" onClick={() => go('meer/support')} />
                </Group>

                {isAdmin && (
                    <Group title="Admin">
                        <Row icon="Dashboard" iconTone={purple} title="Beheerpagina" subtitle="Gebruikers, pakketten, server en meer" onClick={() => go('admin')} />
                        <Row icon="Users" iconTone={purple} title="Gebruikers" onClick={() => go('meer/gebruikers')} />
                        <Row icon="Edit" iconTone={purple} title="Rondleiding aanpassen" onClick={() => go('meer/tour')} />
                        <div className="px-4 py-1">
                            <Toggle checked={globalSettings.maintenance} onChange={c => actions.setGlobal('maintenance', { active: c })} label="Onderhoudsmodus" description="Blokkeert de app voor gewone gebruikers" />
                            <Toggle checked={globalSettings.onboardingActive} onChange={c => actions.setGlobal('onboarding', { isActive: c })} label="Rondleiding voor nieuwe gebruikers" />
                        </div>
                    </Group>
                )}
            </div>

            <p className="text-center text-xs text-stone-400 pb-4"><Merk className="font-semibold" /> · versie {APP_VERSION}</p>
        </div>
    );
}

// Instellingen → Meldingen
function Meldingen() {
    return (
        <div className="max-w-2xl mx-auto">
            <Card className="px-4 py-2"><PushSettings /></Card>
        </div>
    );
}

// Instellingen → Exporteren & back-up
function Exporteren() {
    const { ownerId, items, locById, ladeById, actions } = useStore();
    const { go, confirm } = useUi();
    const fileRef = useRef(null);
    const run = async (fn, okMsg) => { try { await fn(); if (okMsg) actions.notify(okMsg); } catch (e) { actions.notify(e.message || 'Er ging iets mis', 'error'); } };
    const restore = async (e) => {
        const f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!f) return;
        if (!(await confirm({ title: 'Back-up herstellen?', message: 'De gegevens uit het bestand worden toegevoegd aan je huidige voorraad. Er wordt niets overschreven.', confirmLabel: 'Herstellen' }))) return;
        try { const r = await importBackup(f, ownerId); actions.notify(`Back-up hersteld (${r.items} producten)`); }
        catch (err) { actions.notify(err.message || 'Kon de back-up niet herstellen', 'error'); }
    };
    return (
        <div className="max-w-2xl mx-auto">
            <Group title="Exporteren">
                <Row icon="Download" title="Excel (CSV)" subtitle="Alle producten in een tabel" onClick={() => exportCSV(items, locById, ladeById)} right={null} />
                <Row icon="Download" title="PDF" subtitle="Overzicht om te bewaren of te delen" onClick={() => run(() => exportPDF(items, locById, ladeById))} right={null} />
                <Row icon="Printer" title="Afdrukken" subtitle="Je voorraad op papier" onClick={() => { go('voorraad'); setTimeout(() => window.print(), 400); }} right={null} />
            </Group>
            <Group title="Back-up">
                <Row icon="Download" title="Back-up maken" subtitle="Alles als bestand, om later terug te zetten" onClick={() => run(() => exportBackup(ownerId))} right={null} />
                <Row icon="Upload" title="Back-up herstellen" subtitle="Voegt toe, overschrijft niets" onClick={() => fileRef.current && fileRef.current.click()} right={null} />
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
