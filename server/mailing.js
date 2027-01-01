// Beheer → Mail sturen: één mail naar een groep, een pakket, een taal of iedereen.
// De beheerder kiest de ontvangers in de app; de server controleert, slaat wie uitgeschreven is over en verstuurt één voor één.
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VOET = {
    nl: { open: 'Open Voorraad.', uit: 'Geen nieuws meer per mail? Zet het uit bij Instellingen → Meldingen.', belangrijk: 'Je krijgt deze mail omdat hij belangrijk is voor je account.' },
    fr: { open: 'Ouvrir Voorraad.', uit: 'Plus de nouvelles par e-mail ? Désactive-les dans Paramètres → Notifications.', belangrijk: 'Tu reçois cet e-mail car il est important pour ton compte.' },
    en: { open: 'Open Voorraad.', uit: 'No more news by email? Turn it off in Settings → Notifications.', belangrijk: 'You get this email because it is important for your account.' }
};

export async function stuurMailing({ db, users, mailer, log, appUrl, van, body }) {
    const onderwerp = body.onderwerp || {}, tekst = body.tekst || {};
    if (!(onderwerp.nl || '').trim() || !(tekst.nl || '').trim()) throw Object.assign(new Error('Onderwerp en tekst in het Nederlands zijn nodig'), { status: 400 });
    const mail = await mailer(process.env);
    if (!mail) throw Object.assign(new Error('De mail is niet ingesteld op de server (SMTP in .env)'), { status: 400 });
    const belangrijk = body.soort === 'belangrijk';
    const uids = body.test ? [van] : [...new Set(body.uids || [])].slice(0, 5000);
    const lijst = [], overgeslagen = { geenMail: 0, uitgeschreven: 0, geblokkeerd: 0 };
    for (const uid of uids) {
        const u = users.get(uid);
        if (!u || !u.email) { overgeslagen.geenMail++; continue; }
        if (!body.test && u.disabled) { overgeslagen.geblokkeerd++; continue; }
        if (!body.test && !belangrijk && u.nieuwsMailUit) { overgeslagen.uitgeschreven++; continue; }
        lijst.push({ uid, u });
    }
    const ref = body.test ? null : await db.collection('mailings').add({
        onderwerp: onderwerp.nl, soort: belangrijk ? 'belangrijk' : 'nieuws', doel: body.doel || '', door: van, op: new Date(),
        aantal: lijst.length, verstuurd: 0, mislukt: 0, overgeslagen, status: 'bezig'
    });
    const vul = (s, u) => String(s || '').replace(/\{naam\}/g, (u.displayName || '').split(' ')[0] || '');
    // Op de achtergrond versturen, een beetje gespreid zodat de mailserver niet blokkeert
    (async () => {
        let ok = 0, fout = 0;
        for (const { u } of lijst) {
            const taal = VOET[u.taal] ? u.taal : 'nl', v = VOET[taal];
            const ond = vul((onderwerp[taal] || '').trim() || onderwerp.nl, u), txt = vul((tekst[taal] || '').trim() || tekst.nl, u);
            const html = `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;color:#1c1917"><p style="font-size:22px;font-weight:800;margin:0 0 16px">Voorraad<span style="color:#0d9488">.</span></p>${esc(txt).split(/\n{2,}/).map(p => `<p style="line-height:1.55">${p.replace(/\n/g, '<br>')}</p>`).join('')}<p><a href="${appUrl}" style="display:inline-block;background:#0d9488;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">${v.open}</a></p><p style="font-size:12px;color:#78716c">${belangrijk ? v.belangrijk : v.uit}</p></div>`;
            try {
                await mail.sendMail({ from: process.env.MAIL_VAN || process.env.SMTP_USER, to: u.email, subject: (body.test ? '[Test] ' : '') + ond, text: `${txt}\n\n${v.open}: ${appUrl}\n\n${belangrijk ? v.belangrijk : v.uit}`, html });
                ok++;
            } catch (e) { fout++; log('Mailing mislukt', u.email, e.message); }
            if (ref && (ok + fout) % 10 === 0) ref.update({ verstuurd: ok, mislukt: fout }).catch(() => { });
            await new Promise(r => setTimeout(r, 400));
        }
        if (ref) ref.update({ verstuurd: ok, mislukt: fout, status: 'klaar', klaarOp: new Date() }).catch(() => { });
        log('Mailing', body.test ? '(test)' : '', onderwerp.nl, ok, 'verstuurd', fout, 'mislukt');
    })();
    return { aantal: lijst.length, overgeslagen, id: ref ? ref.id : null };
}
