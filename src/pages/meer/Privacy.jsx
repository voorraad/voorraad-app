import React, { useState } from 'react';
import Icon from '../../lib/icons.jsx';
import { db, auth, GoogleAuthProvider, OAuthProvider, EmailAuthProvider, runBatched } from '../../lib/firebase.js';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, Input } from '../../components/ui.jsx';
import { authFout } from '../../lib/authFout.js';
import { downloadBlob, todayKey } from '../../lib/utils.js';

const EIGEN = ['vriezers', 'lades', 'items', 'shoppingList', 'recepten', 'prullenbak'];
const plain = (k, v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v);

// Instellingen → Privacy & account: al je gegevens downloaden of je account verwijderen (GDPR).
export function Privacy() {
    const { user, me, actions, globalSettings } = useStore();
    const { confirm } = useUi();
    const [busy, setBusy] = useState('');
    const [stap, setStap] = useState(0);
    const [woord, setWoord] = useState('');
    const [pw, setPw] = useState('');
    const methode = ((user.providerData || [])[0] || {}).providerId || 'google.com';

    const download = async () => {
        setBusy('download');
        try {
            const uid = user.uid, q = (c, f = 'userId') => db.collection(c).where(f, '==', uid).get().then(s => s.docs.map(d => ({ id: d.id, ...d.data() }))).catch(() => []);
            const out = { app: 'Voorraad.', soort: 'al mijn gegevens', gemaaktOp: new Date().toISOString(), account: { uid, email: user.email, naam: user.displayName, loginMethode: methode }, profiel: me };
            for (const c of EIGEN) out[c] = await q(c);
            out.logboek = await q('logs', 'targetUserId');
            out.gedeeld = await q('shares', 'ownerId');
            out.berichten = await q('berichten');
            out.supportvragen = await q('support');
            out.betalingen = await q('betalingen');
            out.meldingToestellen = (await q('pushAbonnementen', 'uid')).map(x => ({ toestel: x.toestel, gemaaktOp: x.gemaaktOp }));
            downloadBlob(JSON.stringify(out, plain, 2), `voorraad-mijn-gegevens-${todayKey()}.json`, 'application/json');
        } catch (e) { actions.notify('Downloaden mislukt: ' + e.message, 'error'); }
        setBusy('');
    };

    const herInloggen = async () => {
        const u = auth.currentUser;
        if (methode === 'password') return u.reauthenticateWithCredential(EmailAuthProvider.credential(u.email, pw));
        return u.reauthenticateWithPopup(methode === 'microsoft.com' ? new OAuthProvider('microsoft.com') : new GoogleAuthProvider());
    };
    const verwijder = async () => {
        setBusy('weg');
        try {
            if (auth.currentUser.reauthenticateWithCredential || auth.currentUser.reauthenticateWithPopup) await herInloggen(); // eerst, zodat we niet half verwijderen
            const uid = user.uid;
            // Lopend abonnement eerst stopzetten
            const server = globalSettings.push && globalSettings.push.fotoUrl;
            if (server && me.abonnement && me.abonnement.status === 'actief') {
                const token = await auth.currentUser.getIdToken();
                await fetch(server.replace(/\/$/, '') + '/abonnement', { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } }).catch(() => { });
            }
            const docs = [];
            for (const c of EIGEN) (await db.collection(c).where('userId', '==', uid).get()).docs.forEach(d => docs.push(d.ref));
            (await db.collection('shares').where('ownerId', '==', uid).get()).docs.forEach(d => docs.push(d.ref));
            (await db.collection('pushAbonnementen').where('uid', '==', uid).get()).docs.forEach(d => docs.push(d.ref));
            await runBatched(docs.map(r => b => b.delete(r)));
            await db.collection('users').doc(uid).delete();
            await auth.currentUser.delete();
        } catch (e) { actions.notify(authFout(e), 'error'); setBusy(''); }
    };

    return (
        <div className="max-w-2xl mx-auto space-y-5">
            <Card className="p-4 space-y-2">
                <p className="font-semibold flex items-center gap-2"><Icon name="Download" size={17} className="text-teal-600" />Al je gegevens downloaden</p>
                <p className="text-sm text-stone-600 dark:text-stone-300">Een bestand met alles wat Voorraad. over jou bewaart: je profiel, voorraad, lijstjes, recepten, logboek, berichten, supportvragen en betalingen.</p>
                <Button variant="soft" icon="Download" disabled={!!busy} onClick={download}>{busy === 'download' ? 'Bezig…' : 'Download mijn gegevens'}</Button>
            </Card>
            <Card className="p-4 space-y-3 border-red-200 dark:border-red-900/60">
                <p className="font-semibold flex items-center gap-2 text-red-700 dark:text-red-300"><Icon name="Trash" size={17} />Account verwijderen</p>
                <p className="text-sm text-stone-600 dark:text-stone-300">Je account, je voorraad, lijstjes, recepten en toestellen worden definitief verwijderd. Een lopend abonnement wordt stopgezet. Voorraden die anderen met jou deelden, blijven gewoon van hen.</p>
                {stap === 0 ? <Button variant="danger-soft" icon="Trash" onClick={() => setStap(1)}>Account verwijderen…</Button> : (
                    <div className="space-y-2">
                        <p className="text-sm">Typ <b>VERWIJDER</b> om te bevestigen.{methode === 'password' ? ' Geef ook je wachtwoord in.' : ' Je moet daarna nog één keer inloggen ter bevestiging.'}</p>
                        <Input value={woord} onChange={e => setWoord(e.target.value)} placeholder="VERWIJDER" />
                        {methode === 'password' && <Input type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="Wachtwoord" autoComplete="current-password" />}
                        <div className="flex gap-2">
                            <Button variant="danger" disabled={woord.trim().toUpperCase() !== 'VERWIJDER' || (methode === 'password' && !pw) || !!busy}
                                onClick={async () => { if (await confirm({ title: 'Echt alles verwijderen?', message: 'Dit kan niet ongedaan gemaakt worden.', confirmLabel: 'Definitief verwijderen', danger: true })) verwijder(); }}>
                                {busy === 'weg' ? 'Bezig…' : 'Definitief verwijderen'}</Button>
                            <Button variant="ghost" onClick={() => { setStap(0); setWoord(''); setPw(''); }}>Annuleren</Button>
                        </div>
                    </div>
                )}
            </Card>
        </div>
    );
}
