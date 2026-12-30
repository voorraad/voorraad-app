// Betalen via Mollie: eerste betaling (met mandaat), daarna een automatisch abonnement.
// Proefperiode voor nieuwe gebruikers en kortingscodes. Alles via de REST-API van Mollie (geen extra bibliotheek).
const API = 'https://api.mollie.com/v2';

export function maakBetalen({ db, FV, CFG, log, users, sendToUser, naarBeheerders, mailer }) {
    const key = process.env.MOLLIE_API_KEY || '';
    const aan = !!key;
    const test = key.startsWith('test_');
    const mollie = async (method, pad, body) => {
        const res = await fetch(API + pad, { method, headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
        const j = res.status === 204 ? {} : await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`Mollie ${res.status}: ${j.detail || j.title || 'fout'}`);
        return j;
    };
    const euro = (n) => (Math.round(Number(n) * 100) / 100).toFixed(2);
    const maanden = (interval) => interval === '12 months' ? 12 : interval === '3 months' ? 3 : 1;
    const plusMaanden = (vanaf, n) => { const d = new Date(vanaf); d.setMonth(d.getMonth() + n); return d; };
    const dag = (d) => new Date(d).toLocaleDateString('sv-SE');
    const pakketDoc = async () => (await db.collection('settings').doc('pakketten').get()).data() || {};
    const pakketById = (doc, id) => (doc.lijst || []).find(p => p.id === id);
    const userRef = (uid) => db.collection('users').doc(uid);

    // Volgnummer voor betalingsbewijzen (2026-0001, …)
    async function volgnummer() {
        const ref = db.collection('beheer').doc('teller');
        return db.runTransaction(async t => {
            const jaar = new Date().getFullYear();
            const d = (await t.get(ref)).data() || {};
            const n = (d.jaar === jaar ? d.n || 0 : 0) + 1;
            t.set(ref, { jaar, n }, { merge: true });
            return `${jaar}-${String(n).padStart(4, '0')}`;
        });
    }

    // ---------- Starten: eerste betaling ----------
    async function startBetaling(uid, pakketId) {
        if (!aan) throw Object.assign(new Error('Betalen staat nog niet aan op de server'), { code: 400 });
        if (!CFG.publicUrl) throw Object.assign(new Error('De server heeft geen publiek adres (PUBLIC_URL), Mollie kan hem niet bereiken'), { code: 400 });
        const doc = await pakketDoc(), p = pakketById(doc, pakketId);
        if (!p || !(Number(p.bedrag) > 0)) throw Object.assign(new Error('Dit pakket kan je niet kopen'), { code: 400 });
        const u = (await userRef(uid).get()).data() || {};
        if (u.abonnement && u.abonnement.status === 'actief') throw Object.assign(new Error('Je hebt al een lopend abonnement. Zet het eerst stop.'), { code: 400 });
        let klant = u.abonnement && u.abonnement.mollieKlant;
        if (!klant) klant = (await mollie('POST', '/customers', { name: u.displayName || u.email || uid, email: u.email || undefined, metadata: { uid } })).id;
        const korting = u.kortingscode && Number(u.kortingscode.procent) > 0 && (!u.kortingscode.pakket || u.kortingscode.pakket === p.id) ? Number(u.kortingscode.procent) : 0;
        const bedrag = euro(Number(p.bedrag) * (1 - korting / 100));
        const interval = p.interval || '1 month';
        const pay = await mollie('POST', '/payments', {
            amount: { currency: 'EUR', value: bedrag }, customerId: klant, sequenceType: 'first',
            description: `Voorraad. ${p.naam}${korting ? ` (-${korting}%)` : ''}`,
            redirectUrl: CFG.appUrl + '#/meer/pakket', webhookUrl: CFG.publicUrl + '/mollie',
            metadata: { uid, pakket: p.id, soort: 'eerste', interval, korting, code: korting ? u.kortingscode.code : null }
        });
        await userRef(uid).set({ abonnement: { ...(u.abonnement || {}), mollieKlant: klant, status: u.abonnement && u.abonnement.status === 'actief' ? 'actief' : 'wacht', wachtOp: pay.id } }, { merge: true });
        log('Betaling gestart', uid, p.id, bedrag, test ? '(test)' : '');
        return { checkoutUrl: pay._links.checkout.href };
    }

    // ---------- Webhook: Mollie meldt een wijziging; we vragen zelf de echte status op ----------
    async function webhook(id) {
        if (!aan || !/^tr_\w+$/.test(id || '')) return;
        const pay = await mollie('GET', '/payments/' + id);
        const md = pay.metadata || {};
        let uid = md.uid, pakketId = md.pakket;
        if (!uid && pay.subscriptionId) {
            const s = await db.collection('users').where('abonnement.mollieAbonnement', '==', pay.subscriptionId).limit(1).get();
            if (!s.empty) { uid = s.docs[0].id; pakketId = s.docs[0].data().abonnement.pakket; }
        }
        if (!uid) return log('Webhook zonder gebruiker', id);
        const betRef = db.collection('betalingen').doc(id);
        const vorige = (await betRef.get()).data();
        if (vorige && vorige.status === pay.status) return; // al verwerkt
        const doc = await pakketDoc(), p = pakketById(doc, pakketId) || { naam: pakketId };
        const u = (await userRef(uid).get()).data() || {};
        const ab = u.abonnement || {};
        const soort = md.soort === 'eerste' ? 'eerste' : 'herhaling';
        const bet = { userId: uid, email: u.email || '', bedrag: Number(pay.amount.value), status: pay.status, pakket: pakketId, pakketNaam: p.naam || pakketId, soort, mollieId: id, methode: pay.method || '', test: pay.mode === 'test', op: new Date(pay.paidAt || pay.createdAt) };
        if (pay.status === 'paid') {
            if (!vorige || !vorige.nummer) bet.nummer = await volgnummer();
            const interval = md.interval || ab.interval || p.interval || '1 month';
            const n = maanden(interval);
            const basis = u.pakketTot && u.pakket === pakketId && new Date(u.pakketTot) > new Date() ? new Date(u.pakketTot) : new Date();
            const tot = plusMaanden(basis, n); tot.setDate(tot.getDate() + 3); // 3 dagen speling voor de volgende betaling
            const patch = { pakket: pakketId, pakketTot: dag(tot), pakketSinds: u.pakket === pakketId ? (u.pakketSinds || new Date()) : new Date() };
            if (soort === 'eerste') {
                // Abonnement starten: volgende betaling na één periode
                const sub = await mollie('POST', `/customers/${pay.customerId}/subscriptions`, {
                    amount: { currency: 'EUR', value: pay.amount.value }, interval, description: `Voorraad. ${p.naam} (${uid.slice(0, 6)})`,
                    startDate: dag(plusMaanden(new Date(), n)), webhookUrl: CFG.publicUrl + '/mollie', metadata: { uid, pakket: pakketId }
                });
                patch.abonnement = { ...ab, status: 'actief', pakket: pakketId, bedrag: Number(pay.amount.value), interval, mollieKlant: pay.customerId, mollieAbonnement: sub.id, gestartOp: new Date(), volgendeBetaling: sub.nextPaymentDate || dag(plusMaanden(new Date(), n)), wachtOp: null, korting: md.korting || 0 };
                if (md.code) patch.kortingscode = null;
                if (u.aangebrachtDoor && !u.vriendBeloond && u.aangebrachtDoor !== uid) { patch.vriendBeloond = true; beloonVriend(u.aangebrachtDoor, u, pakketId).catch(e => log('Vriendbeloning mislukt', e.message)); }
                sendToUser(uid, { title: 'Welkom bij ' + p.naam + '!', body: 'Je betaling is gelukt. Alles van je nieuwe pakket staat meteen klaar.', url: CFG.appUrl + '#/meer/pakket', tag: 'betaling' });
                naarBeheerders({ title: 'Nieuwe klant: ' + (u.displayName || u.email), body: `${p.naam} · € ${pay.amount.value}${pay.mode === 'test' ? ' (test)' : ''}`, url: CFG.appUrl + '#/admin/omzet', tag: 'klant-' + uid });
            } else {
                patch.abonnement = { ...ab, status: 'actief', volgendeBetaling: dag(plusMaanden(new Date(), n)), mislukt: null };
            }
            await userRef(uid).set(patch, { merge: true });
            log('Betaald', uid, pakketId, pay.amount.value, soort);
        } else if (['failed', 'expired', 'canceled'].includes(pay.status)) {
            if (soort === 'herhaling') {
                await userRef(uid).set({ abonnement: { ...ab, status: 'mislukt', mislukt: new Date() } }, { merge: true });
                sendToUser(uid, { title: 'Betaling mislukt', body: `De betaling voor ${p.naam} is niet gelukt. Je pakket blijft nog enkele dagen actief. Kijk bij Mijn pakket.`, url: CFG.appUrl + '#/meer/pakket', tag: 'betaling' });
                naarBeheerders({ title: 'Betaling mislukt', body: `${u.displayName || u.email}: ${p.naam} € ${pay.amount.value}`, url: CFG.appUrl + '#/admin/omzet', tag: 'mislukt-' + uid });
            } else if (ab.wachtOp === id) {
                await userRef(uid).set({ abonnement: { ...ab, status: ab.mollieAbonnement ? ab.status : 'geen', wachtOp: null } }, { merge: true });
            }
        }
        await betRef.set(bet, { merge: true });
    }

    // ---------- Vrienden uitnodigen: een gratis maand voor wie een betalende vriend aanbracht ----------
    async function beloonVriend(refUid, vriend, vriendPakket) {
        const ref = userRef(refUid), r = (await ref.get()).data();
        if (!r || r.disabled) return;
        const ab = r.abonnement || {};
        const patch = { vriendenBetaald: (r.vriendenBetaald || 0) + 1, gratisMaanden: (r.gratisMaanden || 0) + 1 };
        const nu = new Date();
        if (ab.status === 'actief' && ab.mollieKlant && ab.mollieAbonnement) {
            // Lopend abonnement: de volgende betaling een maand later
            const sub = await mollie('GET', `/customers/${ab.mollieKlant}/subscriptions/${ab.mollieAbonnement}`);
            const volgende = plusMaanden(sub.nextPaymentDate || ab.volgendeBetaling || nu, 1);
            await mollie('PATCH', `/customers/${ab.mollieKlant}/subscriptions/${ab.mollieAbonnement}`, { startDate: dag(volgende) });
            patch.abonnement = { ...ab, volgendeBetaling: dag(volgende) };
            patch.pakketTot = dag(plusMaanden(r.pakketTot && new Date(r.pakketTot) > nu ? r.pakketTot : nu, 1));
        } else {
            // Geen abonnement: een maand van het pakket van de vriend (of langer van het eigen betaalde pakket)
            const lopend = r.pakket && r.pakketTot && new Date(r.pakketTot) > nu;
            patch.pakket = lopend ? r.pakket : vriendPakket;
            patch.pakketTot = dag(plusMaanden(lopend ? r.pakketTot : nu, 1));
            if (!lopend) patch.pakketSinds = nu;
        }
        await ref.set(patch, { merge: true });
        log('Vriendbeloning', refUid, 'voor', vriend.email || '');
        sendToUser(refUid, { title: 'Een gratis maand voor jou!', body: `${vriend.displayName || 'Een vriend'} gebruikt nu Voorraad. Bedankt om het door te geven.`, url: CFG.appUrl + '#/meer/vrienden', tag: 'vriend' });
        naarBeheerders({ title: 'Vriendbeloning', body: `${r.displayName || r.email} bracht ${vriend.displayName || vriend.email} aan: 1 maand gratis.`, url: CFG.appUrl + '#/admin/omzet', tag: 'vriend-' + refUid });
    }

    // ---------- Stopzetten ----------
    async function stop(uid) {
        const u = (await userRef(uid).get()).data() || {};
        const ab = u.abonnement || {};
        if (aan && ab.mollieKlant && ab.mollieAbonnement) await mollie('DELETE', `/customers/${ab.mollieKlant}/subscriptions/${ab.mollieAbonnement}`).catch(e => log('Stopzetten bij Mollie:', e.message));
        await userRef(uid).set({ abonnement: { ...ab, status: 'gestopt', gestoptOp: new Date(), volgendeBetaling: null } }, { merge: true });
        naarBeheerders({ title: 'Abonnement opgezegd', body: `${u.displayName || u.email}: ${ab.pakket || ''} (blijft tot ${u.pakketTot || '?'})`, url: CFG.appUrl + '#/admin/omzet', tag: 'stop-' + uid });
        log('Abonnement gestopt', uid);
        return { tot: u.pakketTot || null };
    }

    // ---------- Kortingscodes (beheer/codes) ----------
    async function code(uid, ingegeven) {
        const c = String(ingegeven || '').trim().toUpperCase();
        const ref = db.collection('beheer').doc('codes');
        return db.runTransaction(async t => {
            const d = (await t.get(ref)).data() || {};
            const lijst = d.lijst || [];
            const i = lijst.findIndex(x => (x.code || '').toUpperCase() === c);
            if (i < 0) throw Object.assign(new Error('Deze code bestaat niet.'), { code: 400 });
            const x = lijst[i];
            if (x.uit) throw Object.assign(new Error('Deze code is niet meer geldig.'), { code: 400 });
            if (x.geldigTot && x.geldigTot < dag(new Date())) throw Object.assign(new Error('Deze code is verlopen.'), { code: 400 });
            if (x.max && (x.gebruikt || 0) >= x.max) throw Object.assign(new Error('Deze code is al op.'), { code: 400 });
            if ((x.gebruikers || []).includes(uid)) throw Object.assign(new Error('Je gebruikte deze code al.'), { code: 400 });
            const uref = userRef(uid);
            const u = (await t.get(uref)).data() || {};
            let antwoord;
            if (x.soort === 'gratis') {
                const basis = u.pakket === x.pakket && u.pakketTot && new Date(u.pakketTot) > new Date() ? new Date(u.pakketTot) : new Date();
                const tot = dag(plusMaanden(basis, Number(x.maanden) || 1));
                t.set(uref, { pakket: x.pakket, pakketTot: tot, pakketSinds: new Date() }, { merge: true });
                antwoord = { soort: 'gratis', pakket: x.pakket, tot };
            } else {
                t.set(uref, { kortingscode: { code: x.code, procent: Number(x.procent) || 0, pakket: x.pakket || null } }, { merge: true });
                antwoord = { soort: 'korting', procent: Number(x.procent) || 0, pakket: x.pakket || null };
            }
            lijst[i] = { ...x, gebruikt: (x.gebruikt || 0) + 1, gebruikers: [...(x.gebruikers || []), uid] };
            t.set(ref, { lijst }, { merge: true });
            log('Code ingewisseld', uid, c);
            return antwoord;
        });
    }

    // ---------- Proefperiode (settings/pakketten.proef) ----------
    async function nieuweGebruiker(uid, u) {
        if (u.pakket || u.proefGehad) return;
        const t = u.aangemaaktOp && (u.aangemaaktOp.toDate ? u.aangemaaktOp.toDate() : new Date(u.aangemaaktOp));
        if (!t || Date.now() - t > 24 * 3600000) return; // enkel echt nieuwe accounts
        // Uitnodiging met pakket gaat voor
        if (u.email) { const inv = await db.collection('invites').doc(u.email.toLowerCase()).get().catch(() => null); if (inv && inv.exists && inv.data().pakket) { await userRef(uid).set({ pakket: inv.data().pakket, pakketSinds: new Date(), proefGehad: true }, { merge: true }); return; } }
        const pr = ((await pakketDoc()).proef) || {};
        if (!pr.actief || !pr.pakket || !(Number(pr.dagen) > 0)) return;
        const tot = new Date(); tot.setDate(tot.getDate() + Number(pr.dagen));
        await userRef(uid).set({ pakket: pr.pakket, pakketTot: dag(tot), pakketSinds: new Date(), proefGehad: true, proefTot: dag(tot) }, { merge: true });
        log('Proefperiode gestart', uid, pr.pakket, dag(tot));
    }
    // Herinnering 3 dagen en 1 dag voor het einde van de proef
    async function proefHerinneringen(state, saveState) {
        state.proefHerinnerd = state.proefHerinnerd || {};
        const doc = await pakketDoc();
        const mail = await mailer(process.env).catch(() => null);
        for (const [uid, u] of users) {
            if (!u.proefTot || u.pakketTot !== u.proefTot || (u.abonnement && u.abonnement.status === 'actief')) continue;
            const rest = Math.round((new Date(u.proefTot) - new Date(dag(new Date()))) / 86400000);
            if (![3, 1].includes(rest) || state.proefHerinnerd[uid + rest]) continue;
            state.proefHerinnerd[uid + rest] = true; saveState();
            const p = pakketById(doc, u.pakket) || { naam: u.pakket };
            const tekst = `Je proefperiode van ${p.naam} loopt ${rest === 1 ? 'morgen' : 'over 3 dagen'} af. Daarna heb je het gratis pakket. Wil je ${p.naam} houden? Kies het bij Mijn pakket.`;
            sendToUser(uid, { title: 'Je proefperiode loopt bijna af', body: tekst, url: CFG.appUrl + '#/meer/pakket', tag: 'proef' });
            if (mail && u.email) mail.sendMail({ from: process.env.MAIL_VAN || process.env.SMTP_USER, to: u.email, subject: 'Je proefperiode van Voorraad. loopt bijna af', text: tekst + '\n\n' + CFG.appUrl + '#/meer/pakket' }).catch(() => { });
        }
    }

    return { aan, test, startBetaling, webhook, stop, code, nieuweGebruiker, proefHerinneringen };
}
