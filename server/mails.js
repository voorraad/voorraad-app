// Welkomstmails (dag 1, 3 en 7) en een herinnering na 14 dagen niet gebruikt.
// Aan/uit door de beheerder (beheer/mails), per gebruiker uit te zetten (meldingen) en via het recht 'tipsMail'.
const T = {
    nl: {
        d1: ['Welkom bij Voorraad.!', 'Fijn dat je er bent. Begin met je vriezer: tik op + en scan een paar producten, of spreek ze in met de microfoon. Zo weet je binnen een paar minuten wat er allemaal ligt.'],
        d3: ['Tip: laat Voorraad. je boodschappenlijstje maken', 'Wat bijna op is, zet je met één tik op je lijstje. In de winkel vink je af, en thuis gaat het meteen in je voorraad. Deel het lijstje met je gezin, dan doet iedereen mee.'],
        d7: ['Tip: kook met wat je al hebt', 'Bij Koken zie je welke recepten je nu al kan maken met wat in huis is. Wat het eerst vervalt, komt bovenaan. Zo gooi je minder weg en bespaar je geld.'],
        weg: ['We missen je bij Voorraad.', 'Je hebt de app al even niet geopend. Kijk snel of er iets bijna vervalt in je vriezer of frigo, dan kan je het nog op tijd opeten.'],
        open: 'Open Voorraad.', uit: 'Geen tips meer? Zet ze uit bij Instellingen → Meldingen.'
    },
    fr: {
        d1: ['Bienvenue sur Voorraad. !', 'Content de te voir. Commence par ton congélateur : touche + et scanne quelques produits, ou dicte-les avec le micro. En quelques minutes, tu sais tout ce qu\'il contient.'],
        d3: ['Astuce : laisse Voorraad. faire ta liste de courses', 'Ce qui est presque fini, tu le mets sur ta liste en une touche. Au magasin tu coches, et à la maison ça va directement dans ton stock. Partage la liste avec ta famille pour que tout le monde participe.'],
        d7: ['Astuce : cuisine avec ce que tu as déjà', 'Dans Cuisine, tu vois les recettes que tu peux faire maintenant avec ce qu\'il y a à la maison. Ce qui périme en premier apparaît en haut. Tu jettes moins et tu économises.'],
        weg: ['Tu nous manques sur Voorraad.', 'Tu n\'as plus ouvert l\'app depuis un moment. Vérifie vite si quelque chose va bientôt périmer dans ton congélateur ou ton frigo, pour le manger à temps.'],
        open: 'Ouvrir Voorraad.', uit: 'Plus d\'astuces ? Désactive-les dans Paramètres → Notifications.'
    },
    en: {
        d1: ['Welcome to Voorraad.!', 'Great to have you. Start with your freezer: tap + and scan a few products, or say them with the microphone. In a few minutes you know everything that\'s in there.'],
        d3: ['Tip: let Voorraad. make your shopping list', 'Put whatever is almost gone on your list with one tap. Tick it off in the shop, and at home it goes straight into your stock. Share the list with your family so everyone joins in.'],
        d7: ['Tip: cook with what you already have', 'Under Cooking you see which recipes you can make right now with what\'s in the house. What expires first comes first. You throw away less and save money.'],
        weg: ['We miss you at Voorraad.', 'You haven\'t opened the app for a while. Quickly check if anything in your freezer or fridge is about to expire, so you can still eat it in time.'],
        open: 'Open Voorraad.', uit: 'No more tips? Turn them off in Settings → Notifications.'
    }
};
const DAGEN = { d1: 1, d3: 3, d7: 7 };
const datum = (v) => (v ? (v.toDate ? v.toDate() : new Date(v)) : null);

export async function stuurTipsMails({ db, users, mailer, log, appUrl, sendToUser }) {
    const cfg = (await db.collection('beheer').doc('mails').get().catch(() => null));
    const c = (cfg && cfg.exists && cfg.data()) || {};
    if (c.tips === false && c.inactief === false) return;
    const mail = await mailer(process.env).catch(() => null);
    const nu = Date.now();
    // Hoeveel vrienden bracht iemand aan? (voor de pagina Vrienden uitnodigen)
    const aangebracht = {};
    for (const [, u] of users) if (u.aangebrachtDoor) aangebracht[u.aangebrachtDoor] = (aangebracht[u.aangebrachtDoor] || 0) + 1;
    for (const [uid, u] of users) {
        if ((aangebracht[uid] || 0) !== (u.vriendenAangemeld || 0)) db.collection('users').doc(uid).set({ vriendenAangemeld: aangebracht[uid] || 0 }, { merge: true }).catch(() => { });
        if (u.disabled || !u.email || u.tipsMailUit || (u.hiddenTabs || []).includes('tipsMail')) continue;
        const t = T[u.taal] || T.nl;
        const verstuurd = u.tipsMails || {};
        const sinds = datum(u.aangemaaktOp);
        let soort = null;
        if (c.tips !== false && sinds) {
            const dagen = (nu - sinds) / 86400000;
            // enkel de eerstvolgende die nog niet weg is, en niet meer dan 2 dagen te laat (geen inhaalrij bij de eerste start)
            for (const k of ['d1', 'd3', 'd7']) if (!verstuurd[k] && dagen >= DAGEN[k] && dagen < DAGEN[k] + 2) { soort = k; break; }
        }
        const gezien = datum(u.laatstGezien);
        if (!soort && c.inactief !== false && gezien && nu - gezien > 14 * 86400000 && nu - gezien < 90 * 86400000) {
            const vorige = datum(u.inactiefMailOp);
            if (!vorige || vorige < gezien) soort = 'weg';
        }
        if (!soort) continue;
        const [onderwerp, tekst] = t[soort];
        const patch = soort === 'weg' ? { inactiefMailOp: new Date() } : { tipsMails: { ...verstuurd, [soort]: new Date() } };
        await db.collection('users').doc(uid).set(patch, { merge: true }).catch(() => { });
        if (soort === 'weg' && sendToUser) sendToUser(uid, { title: onderwerp, body: tekst, url: appUrl, tag: 'weg' });
        if (!mail) continue;
        mail.sendMail({
            from: process.env.MAIL_VAN || process.env.SMTP_USER, to: u.email, subject: onderwerp,
            text: `${tekst}\n\n${t.open}: ${appUrl}\n\n${t.uit}`,
            html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#1c1917"><p style="font-size:22px;font-weight:800;margin:0 0 12px">Voorraad<span style="color:#0d9488">.</span></p><h2 style="font-size:18px">${onderwerp}</h2><p style="line-height:1.5">${tekst}</p><p><a href="${appUrl}" style="display:inline-block;background:#0d9488;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">${t.open}</a></p><p style="font-size:12px;color:#78716c">${t.uit}</p></div>`
        }).then(() => log('Tipsmail', soort, u.email)).catch(e => log('Tipsmail mislukt', u.email, e.message));
    }
}
