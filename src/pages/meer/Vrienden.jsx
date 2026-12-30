import React from 'react';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { Card, Button } from '../../components/ui.jsx';
import { t as T } from '../../lib/i18n.js';

// Instellingen → Vrienden uitnodigen: een persoonlijke link; per vriend die betaalt een maand gratis.
export function Vrienden() {
    const { user, me, actions } = useStore();
    const link = `${location.origin}${location.pathname}?ref=${user.uid}&start=nieuw`;
    const tekst = T("Ik gebruik Voorraad. om bij te houden wat er in mijn vriezer, frigo en kast ligt. Probeer het ook:");
    const kopieer = async () => {
        try { await navigator.clipboard.writeText(link); actions.notify(T("Link gekopieerd")); }
        catch (e) { window.prompt(T("Kopieer deze link"), link); }
    };
    const deel = async () => {
        if (navigator.share) { try { await navigator.share({ title: 'Voorraad.', text: tekst, url: link }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        window.open('https://wa.me/?text=' + encodeURIComponent(tekst + ' ' + link), '_blank', 'noopener');
    };
    const cijfer = (n, label) => (
        <div className="flex-1 rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3 text-center">
            <p className="text-2xl font-extrabold text-stone-900 dark:text-white">{n || 0}</p>
            <p className="text-xs text-stone-500">{label}</p>
        </div>
    );
    return (
        <div className="max-w-2xl mx-auto space-y-4">
            <Card className="p-5 space-y-4">
                <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300 flex items-center justify-center flex-none"><Icon name="Gift" size={22} /></span>
                    <div>
                        <p className="font-bold text-stone-900 dark:text-white">{T("Een maand gratis per vriend")}</p>
                        <p className="text-sm text-stone-500">{T("Stuur je persoonlijke link. Kiest je vriend een betaald pakket, dan krijg jij een maand gratis. Heb je een abonnement, dan schuift je volgende betaling een maand op.")}</p>
                    </div>
                </div>
                <div className="rounded-xl border border-stone-200 dark:border-stone-700 px-3 py-2 text-sm break-all text-stone-600 dark:text-stone-300 select-all">{link}</div>
                <div className="flex gap-2">
                    <Button icon="Share" onClick={deel} className="flex-1">{T("Delen")}</Button>
                    <Button variant="secondary" icon="Copy" onClick={kopieer} className="flex-1">{T("Kopiëren")}</Button>
                </div>
            </Card>
            <Card className="p-4">
                <div className="flex gap-2">
                    {cijfer(me.vriendenAangemeld, T("vrienden aangemeld"))}
                    {cijfer(me.vriendenBetaald, T("vrienden betalen"))}
                    {cijfer(me.gratisMaanden, T("gratis maanden"))}
                </div>
                <p className="text-xs text-stone-400 mt-3">{T("Je vriend moet een nieuw account maken via jouw link. De teller wordt één keer per dag bijgewerkt.")}</p>
            </Card>
        </div>
    );
}
