import React, { useEffect, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { Button, Toggle } from './ui.jsx';
import { meldingPrefs } from '../lib/meldingen.js';
import { MeldingKeuze } from './MeldingKeuze.jsx';
import { pushState, enablePush, disablePush, sendTest } from '../lib/push.js';
import { toDate } from '../lib/utils.js';
import { t as T } from '../lib/i18n.js';

// Instellingen → Meldingen: echte pushmeldingen via de eigen server, anders de gewone browsermelding.
export function PushSettings() {
    const { user, me, globalSettings, actions } = useStore();
    const push = globalSettings.push;
    const [st, setSt] = useState('laden');
    const [busy, setBusy] = useState(false);
    useEffect(() => { pushState().then(setSt).catch(() => setSt('unsupported')); }, []);
    const serverOk = push && push.publicKey && toDate(push.serverOp) && Date.now() - toDate(push.serverOp) < 30 * 60000;

    const run = async (fn) => {
        setBusy(true);
        try { await fn(); } catch (e) { actions.notify(e.message || T("Er ging iets mis"), 'error'); }
        setSt(await pushState().catch(() => 'unsupported'));
        setBusy(false);
    };

    if (!push || !push.publicKey) return <LocalNotifications />;
    const sub = st === 'on';
    return (
        <div className="py-2 space-y-2">
            <div className="flex items-center gap-3">
                <span className="flex-1"><span className="block text-[15px] font-medium">{T("Meldingen op dit toestel")}</span>
                    <span className="block text-xs text-stone-500">
                        {st === 'ios-home' ? T("iOS: zet de app eerst op je beginscherm (Safari → Deel → Zet op beginscherm) en open ze van daaruit.")
                            : st === 'unsupported' ? T("Deze browser ondersteunt geen pushmeldingen.")
                                : st === 'denied' ? T("Geblokkeerd. iOS: Instellingen → Meldingen → Voorraad. · Android: houd het app-icoon ingedrukt → App-info → Meldingen.")
                                    : sub ? T("Aan op dit toestel. Kies hieronder welke meldingen je wil.")
                                        : T("Krijg een melding als er iets vervalt, ook als de app dicht is.")}
                        {!serverOk && <span className="block text-amber-600">{T("De meldingsserver lijkt even offline.")}</span>}
                    </span>
                </span>
                {(st === 'off' || st === 'on') && (sub
                    ? <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(disablePush)}>{T("Uitzetten")}</Button>
                    : <Button size="sm" variant="soft" disabled={busy} onClick={() => run(() => enablePush(user.uid, push.publicKey))}>{T("Aanzetten")}</Button>)}
            </div>
            {sub && (
                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="ghost" icon="Bell" disabled={busy} onClick={() => run(async () => { await sendTest(user.uid, 'test'); actions.notify(T("Testmelding onderweg")); })}>{T("Testmelding")}</Button>
                    <Button size="sm" variant="ghost" icon="Alert" disabled={busy} onClick={() => run(async () => { await sendTest(user.uid, 'voorraad'); actions.notify(T("Voorbeeld van je meldingen onderweg")); })}>{T("Stuur nu een voorbeeld")}</Button>
                </div>
            )}
            <EigenMeldingen standaardUur={push.meldingUur || '08:00'} pushAan={sub} />
        </div>
    );
}

function LocalNotifications() {
    const { me, actions } = useStore();
    const [notif, setNotif] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
    const ask = async () => { const r = await Notification.requestPermission(); setNotif(r); if (r === 'granted') actions.setMine({ notificationsEnabled: true }); };
    if (notif === 'granted') return <Toggle checked={me.notificationsEnabled !== false} onChange={c => actions.setMine({ notificationsEnabled: c })} label={T("Meldingen")} description={T("Melding als er producten verlopen (wanneer je de app opent)")} />;
    if (notif === 'unsupported') return null;
    return (
        <div className="flex items-center gap-3 py-2">
            <span className="flex-1"><span className="block text-[15px] font-medium">{T("Meldingen")}</span><span className="block text-xs text-stone-500">{notif === 'denied' ? T("Geblokkeerd in je browserinstellingen") : T("Krijg een seintje als er iets verloopt")}</span></span>
            {notif !== 'denied' && <Button size="sm" variant="soft" onClick={ask}>{T("Inschakelen")}</Button>}
        </div>
    );
}

// Welke meldingen wil je krijgen, en hoe laat?
function EigenMeldingen({ standaardUur, pushAan }) {
    const { me, user, accounts, actions, isAdmin, usersList, eigenPakket } = useStore();
    // Wat niet in het pakket zit, tonen we niet (berichten en uitnodigingen blijven altijd).
    const verbergen = isAdmin ? [] : [...(eigenPakket.extras.meldingen ? [] : ['verlopen', 'bijna', 'lang', 'menu', 'lijst', 'week', 'wijziging']), ...(eigenPakket.extras.mail ? [] : ['mail'])];
    return (
        <div className="pt-2 mt-1 border-t border-stone-100 dark:border-stone-800">
            <p className="text-sm font-semibold mt-2">{T("Welke meldingen wil je?")}</p>
            {!pushAan && <p className="text-xs text-stone-500 mt-0.5">{T("Meldingen op je gsm staan op dit toestel uit; het dagrapport per mail werkt ook zonder.")}</p>}
            {verbergen.length > 0 && <p className="text-xs text-amber-700 mt-1">{T("Niet alle meldingen zitten in je pakket")} {eigenPakket.naam}{T(". Zie Instellingen → Mijn pakket.")}</p>}
            <MeldingKeuze verbergen={verbergen} prefs={meldingPrefs(me)} standaardUur={standaardUur} uid={user.uid} admin={isAdmin} isBeheerder={isAdmin} gebruikers={usersList}
                owners={accounts.filter(a => !a.viaAdmin).map(a => a.id)} verzoek={me.meldingVerzoek || {}}
                onSave={(m) => actions.setMine({ meldingen: m, notificationsEnabled: true })}
                onVraag={(id) => { actions.setMine({ meldingVerzoek: { [id]: new Date() } }); actions.notify(T("Gevraagd aan de beheerder")); }}
                email={me.email || user.email} laatsteMail={me.laatsteDagrapport}
                onTestMail={async () => { await sendTest(user.uid, 'dagrapport'); actions.notify(T("Testmail onderweg naar ") + (me.email || user.email)); }} />
        </div>
    );
}
