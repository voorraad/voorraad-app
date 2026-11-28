import React, { useEffect, useState } from 'react';
import { db } from '../../lib/firebase.js';
import { serverApi, betalingsbewijs } from '../../lib/serverApi.js';
import { Input } from '../../components/ui.jsx';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, Textarea } from '../../components/ui.jsx';
import { RIGHTS, DOT } from '../../lib/constants.js';
import { LIMIETEN, EXTRAS, allePakketten, limiet } from '../../lib/pakketten.js';
import { cx, formatDate, isMenuEntry } from '../../lib/utils.js';
import { t as T } from '../../lib/i18n.js';

// Instellingen → Mijn pakket: wat zit erin, hoeveel ruimte gebruik je, en een ander pakket vragen.
export function MijnPakket() {
    const { eigenPakket: p, me, user, vriezers, allItems, outgoingShares, gezinsleden, globalSettings, actions, isOwnAccount } = useStore();
    const server = globalSettings.push && globalSettings.push.fotoUrl;
    const st = (globalSettings.push && globalSettings.push.status) || {};
    const kanBetalen = !!(server && st.mollie);
    const ab = me.abonnement || {};
    const [busy, setBusy] = useState('');
    const [codeTxt, setCodeTxt] = useState('');
    const [betalingen, setBetalingen] = useState([]);
    useEffect(() => db.collection('betalingen').where('userId', '==', user.uid).onSnapshot(s => setBetalingen(s.docs.map(d => ({ id: d.id, ...d.data() })).filter(b => b.status === 'paid').sort((a, b) => (b.op && b.op.seconds || 0) - (a.op && a.op.seconds || 0))), () => { }), [user.uid]);
    const koop = async (x) => { setBusy('koop'); try { const r = await serverApi(server, '/betalen', 'POST', { pakket: x.id }); location.href = r.checkoutUrl; } catch (e) { actions.notify(e.message, 'error'); setBusy(''); } };
    const stop = async () => {
        if (!(await confirm({ title: T("Abonnement stopzetten?"), message: T("Je betaalt niets meer. Je houdt {0} tot {1}, daarna krijg je het standaardpakket.", T(p.naam), me.pakketTot ? formatDate(me.pakketTot) : T("het einde van de periode")), confirmLabel: T("Stopzetten"), danger: true }))) return;
        setBusy('stop'); try { await serverApi(server, '/abonnement', 'DELETE'); actions.notify(T("Abonnement stopgezet")); } catch (e) { actions.notify(e.message, 'error'); } setBusy('');
    };
    const wissel = async () => {
        if (!codeTxt.trim()) return;
        setBusy('code');
        try { const r = await serverApi(server, '/code', 'POST', { code: codeTxt }); setCodeTxt(''); actions.notify(r.soort === 'gratis' ? T("Gelukt! Je hebt nu {0} tot {1}.", (allePakketten(globalSettings.pakketten).find(x => x.id === r.pakket) || {}).naam || r.pakket, formatDate(r.tot)) : T("Gelukt! Je krijgt {0}% korting als je een pakket kiest.", r.procent)); }
        catch (e) { actions.notify(e.message, 'error'); }
        setBusy('');
    };
    const { confirm } = useUi();
    const [kies, setKies] = useState(null);
    const [bericht, setBericht] = useState('');
    const gebruik = {
        locaties: isOwnAccount ? vriezers.length : null,
        producten: isOwnAccount ? allItems.filter(i => !isMenuEntry(i)).length : null,
        delen: outgoingShares.filter(s => s.status !== 'declined').length,
        gezinsleden: gezinsleden.length
    };
    const andere = allePakketten(globalSettings.pakketten).filter(x => !x.ingebouwd && x.id !== p.id);
    const vraag = me.pakketVraag && me.pakketVraag.pakket ? allePakketten(globalSettings.pakketten).find(x => x.id === me.pakketVraag.pakket) : null;
    const stuur = async () => {
        await actions.setMine({ pakketVraag: { pakket: kies, op: new Date(), bericht: bericht.trim() } });
        setKies(null); setBericht('');
        actions.notify(T("Gevraagd aan de beheerder"));
    };
    return (
        <div className="space-y-4 max-w-2xl">
            <Card className="p-5">
                <div className="flex items-center gap-3">
                    <span className={cx('w-12 h-12 rounded-2xl flex items-center justify-center text-white', DOT[p.kleur] || DOT.teal)}><Icon name="Star" size={22} /></span>
                    <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">{T("Je pakket")}</p>
                        <p className="text-xl font-bold">{T(p.naam)}</p>
                        <p className="text-sm text-stone-500">{p.prijs ? T(p.prijs) + ' · ' : ''}{me.pakketTot ? T("geldig tot {0}", formatDate(me.pakketTot)) : p.verlopen ? T("verlopen") : T("zonder einddatum")}</p>
                    </div>
                </div>
                {p.beschrijving && <p className="text-sm text-stone-600 dark:text-stone-300 mt-3">{T(p.beschrijving)}</p>}
                {p.verlopen && <p className="text-sm text-red-600 mt-2">{T("Je vorige pakket is verlopen. Je hebt nu het standaardpakket.")}</p>}
                {me.proefTot && me.pakketTot === me.proefTot && !p.verlopen && <p className="text-sm text-teal-700 dark:text-teal-300 mt-2 flex items-center gap-1.5"><Icon name="Sparkles" size={14} />{T("Proefperiode tot")} {formatDate(me.proefTot)}{T(". Daarna krijg je het gratis pakket, tenzij je er een kiest.")}</p>}
                {ab.status && ab.status !== 'geen' && ab.status !== 'wacht' && (
                    <div className="mt-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 px-3 py-2.5 text-sm space-y-1">
                        <p className="flex items-center gap-2"><Icon name={ab.status === 'actief' ? 'Check' : ab.status === 'mislukt' ? 'Alert' : 'X'} size={15} className={ab.status === 'actief' ? 'text-emerald-600' : ab.status === 'mislukt' ? 'text-red-600' : 'text-stone-400'} />
                            {ab.status === 'actief' ? T("Abonnement loopt · € {0} {1}", Number(ab.bedrag || 0).toFixed(2).replace('.', ','), ab.interval === '12 months' ? T("per jaar") : T("per maand")) : ab.status === 'mislukt' ? T("De laatste betaling is mislukt") : T("Abonnement stopgezet{0}", me.pakketTot ? ', je houdt je pakket tot ' + formatDate(me.pakketTot) : '')}</p>
                        {ab.status === 'actief' && ab.volgendeBetaling && <p className="text-xs text-stone-500 pl-6">{T("Volgende betaling op")} {formatDate(ab.volgendeBetaling)}{T(", automatisch via domiciliëring of je kaart.")}</p>}
                        {ab.status === 'mislukt' && <p className="text-xs text-red-600 pl-6">{T("Zorg dat er geld op je rekening staat, of kies je pakket opnieuw hieronder. Je pakket blijft nog enkele dagen actief.")}</p>}
                        {(ab.status === 'actief' || ab.status === 'mislukt') && kanBetalen && <button type="button" disabled={!!busy} onClick={stop} className="text-xs font-semibold text-red-600 pl-6">{T("Abonnement stopzetten")}</button>}
                    </div>
                )}
            </Card>

            {LIMIETEN.some(l => limiet(p, l.id) !== Infinity) && (
                <Card className="p-4 space-y-3">
                    <p className="font-semibold">{T("Je ruimte")}</p>
                    {LIMIETEN.map(l => {
                        const max = limiet(p, l.id), nu = gebruik[l.id];
                        return (
                            <div key={l.id}>
                                <div className="flex justify-between text-sm"><span className="flex items-center gap-1.5"><Icon name={l.icon} size={14} className="text-stone-400" />{l.label}</span>
                                    <span className="tabular-nums text-stone-500">{max === Infinity ? T("onbeperkt") : max === 0 ? T("niet inbegrepen") : nu === null ? T("max. {0}", max) : T("{0} van {1}", nu, max)}</span></div>
                                {max !== Infinity && max > 0 && nu !== null && <div className="h-2 mt-1 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden"><div className={cx('h-full rounded-full', nu >= max ? 'bg-red-500' : nu / max > 0.8 ? 'bg-amber-500' : 'bg-teal-500')} style={{ width: Math.min(100, max ? nu / max * 100 : 100) + '%' }} /></div>}
                            </div>
                        );
                    })}
                    {LIMIETEN.some(l => gebruik[l.id] !== null && limiet(p, l.id) !== Infinity && gebruik[l.id] > limiet(p, l.id)) && <p className="text-xs text-amber-700">{T("Je zit boven de limiet: wat er al staat, blijft gewoon, maar je kan er niets meer bij zetten.")}</p>}
                    {!isOwnAccount && <p className="text-xs text-stone-500">{T("Je bekijkt nu een gedeelde voorraad: daar geldt het pakket van de eigenaar.")}</p>}
                </Card>
            )}

            <Card className="p-4">
                <p className="font-semibold mb-2">{T("Wat zit erin?")}</p>
                <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
                    {[...RIGHTS.map(r => ({ id: r.id, label: T(r.label), icon: r.icon, in: !p.verborgen.includes(r.id) })), ...EXTRAS.map(x => ({ id: x.id, label: T(x.label), icon: x.icon, in: p.extras[x.id] !== false }))].map(x => (
                        <li key={x.id} className={cx('flex items-center gap-2 text-sm', !x.in && 'text-stone-400')}>
                            <Icon name={x.in ? 'Check' : 'X'} size={15} className={x.in ? 'text-emerald-600' : 'text-stone-300'} />{x.label}
                        </li>
                    ))}
                </ul>
            </Card>

            {andere.length > 0 && (
                <Card className="p-4 space-y-3">
                    <p className="font-semibold">{T("Ander pakket?")}</p>
                    {vraag && <p className="text-sm text-amber-700 dark:text-amber-300 flex items-center gap-1.5"><Icon name="Clock" size={14} />{T("Je vroeg")} {T(vraag.naam)} {T("aan. De beheerder bekijkt het.")}</p>}
                    <div className="grid sm:grid-cols-2 gap-2">
                        {andere.map(x => (
                            <button key={x.id} type="button" onClick={() => setKies(x.id)} aria-pressed={kies === x.id} className={cx('text-left rounded-2xl border-2 p-3', kies === x.id ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40' : 'border-stone-200 dark:border-stone-700')}>
                                <span className="flex items-center gap-2 font-semibold"><span className={cx('w-2.5 h-2.5 rounded-full', DOT[x.kleur] || DOT.gray)} />{T(x.naam)}</span>
                                {x.prijs && <span className="block text-sm text-stone-500">{T(x.prijs)}</span>}
                                {x.beschrijving && <span className="block text-xs text-stone-500 mt-1">{T(x.beschrijving)}</span>}
                            </button>
                        ))}
                    </div>
                    {kies && (() => {
                        const x = andere.find(y => y.id === kies);
                        const betaal = kanBetalen && Number(x.bedrag) > 0 && ab.status !== 'actief';
                        const korting = me.kortingscode && (!me.kortingscode.pakket || me.kortingscode.pakket === x.id) ? Number(me.kortingscode.procent) || 0 : 0;
                        return betaal ? (
                            <div className="space-y-1.5">
                                <Button icon="Check" disabled={!!busy} onClick={() => koop(x)}>{busy === 'koop' ? T("Even geduld…") : T("Kies {0} · € {1} {2}", x.naam, (Number(x.bedrag) * (1 - korting / 100)).toFixed(2).replace('.', ','), x.interval === '12 months' ? T("per jaar") : T("per maand"))}</Button>
                                {korting > 0 && <p className="text-xs text-emerald-700">{T("Met je kortingscode (")}{korting}{T("% korting).")}</p>}
                                <p className="text-xs text-stone-500">{T("Je betaalt veilig via Mollie (Bancontact, kaart…). Daarna gebeurt het automatisch; je kan op elk moment stopzetten.")}{st.mollieTest ? T(" (Testmodus: er wordt niets echt betaald.)") : ''}</p>
                            </div>
                        ) : (<>
                            <Textarea rows={2} value={bericht} onChange={e => setBericht(e.target.value)} placeholder={T("Wil je er iets bij zeggen? (optioneel)")} />
                            <Button icon="Message" onClick={stuur}>{T("Vraag {0} aan", T(x.naam))}</Button>
                            <p className="text-xs text-stone-500">{ab.status === 'actief' ? T("Wil je van pakket wisselen? Dat regelt de beheerder voor je.") : T("De beheerder bekijkt je vraag.")}</p>
                        </>);
                    })()}
                </Card>
            )}

            {kanBetalen && (
                <Card className="p-4 space-y-2">
                    <p className="font-semibold">{T("Heb je een code?")}</p>
                    <div className="flex gap-2">
                        <Input value={codeTxt} onChange={e => setCodeTxt(e.target.value.toUpperCase())} placeholder={T("Bv. WELKOM")} onKeyDown={e => e.key === 'Enter' && wissel()} />
                        <Button variant="secondary" disabled={!codeTxt.trim() || !!busy} onClick={wissel}>{T("Inwisselen")}</Button>
                    </div>
                    {me.kortingscode && me.kortingscode.procent > 0 && <p className="text-xs text-emerald-700">{T("Code")} {me.kortingscode.code}: {me.kortingscode.procent}{T("% korting op je volgende pakket.")}</p>}
                </Card>
            )}

            {betalingen.length > 0 && (
                <Card className="overflow-hidden">
                    <p className="font-semibold px-4 pt-4 pb-2">{T("Betalingen")}</p>
                    <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                        {betalingen.map(b => (
                            <li key={b.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                                <span className="flex-1 min-w-0"><span className="block font-medium">{b.pakketNaam || b.pakket}{b.test ? T(" (test)") : ''}</span><span className="block text-xs text-stone-500">{formatDate(b.op)} · € {Number(b.bedrag).toFixed(2).replace('.', ',')}</span></span>
                                <button type="button" onClick={() => betalingsbewijs(b, globalSettings.bedrijf || {}, { displayName: user.displayName, email: user.email })} className="text-xs font-semibold text-teal-700 dark:text-teal-300">{T("Bewijs")}</button>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}
        </div>
    );
}
