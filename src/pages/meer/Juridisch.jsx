import React, { useEffect, useState } from 'react';
import { db } from '../../lib/firebase.js';
import { useStore } from '../../state/store.jsx';
import { Card, Sheet } from '../../components/ui.jsx';
import { juridischeTekst, BIJGEWERKT } from '../../lib/juridisch.js';
import { t as T, taal } from '../../lib/i18n.js';

// Gegevens van de onderneming: uit de store als je ingelogd bent, anders rechtstreeks (settings is openbaar leesbaar).
function useBedrijf() {
    const st = useStore() || {};
    const uitStore = st.globalSettings && st.globalSettings.bedrijf;
    const [b, setB] = useState(uitStore || null);
    useEffect(() => {
        if (uitStore) { setB(uitStore); return; }
        db.collection('settings').doc('bedrijf').get().then(d => setB(d.exists ? d.data() : {})).catch(() => setB({}));
    }, [uitStore]);
    return b || {};
}

export function JuridischeTekst({ soort }) {
    const b = useBedrijf();
    const delen = juridischeTekst(soort, b);
    const datum = new Date(BIJGEWERKT).toLocaleDateString(taal === 'en' ? 'en-GB' : taal === 'fr' ? 'fr-BE' : 'nl-BE', { day: 'numeric', month: 'long', year: 'numeric' });
    return (
        <div className="space-y-4 text-sm leading-relaxed">
            {delen.map(([kop, tekst]) => (
                <section key={kop}>
                    <h3 className="font-bold text-stone-900 dark:text-white mb-1">{kop}</h3>
                    <p className="text-stone-600 dark:text-stone-300">{tekst}</p>
                </section>
            ))}
            <p className="text-xs text-stone-400">{T("Laatst bijgewerkt op {0}", datum)}</p>
        </div>
    );
}

export function Privacyverklaring() {
    return <div className="max-w-2xl mx-auto"><Card className="p-5"><JuridischeTekst soort="privacy" /></Card></div>;
}
export function Voorwaarden() {
    return <div className="max-w-2xl mx-auto"><Card className="p-5"><JuridischeTekst soort="voorwaarden" /></Card></div>;
}

// Voor het inlogscherm: links die de tekst in een venster openen
export function JuridischeLinks({ className = '' }) {
    const [open, setOpen] = useState(() => { try { const l = new URLSearchParams(location.search).get('lees'); return l === 'privacy' || l === 'voorwaarden' ? l : null; } catch (e) { return null; } });
    const knop = 'underline underline-offset-2 hover:text-teal-700';
    return (
        <>
            <p className={'text-xs text-stone-400 ' + className}>
                <button type="button" className={knop} onClick={() => setOpen('privacy')}>{T("Privacyverklaring")}</button>
                {' · '}
                <button type="button" className={knop} onClick={() => setOpen('voorwaarden')}>{T("Algemene voorwaarden")}</button>
            </p>
            <Sheet open={!!open} onClose={() => setOpen(null)} title={open === 'voorwaarden' ? T("Algemene voorwaarden") : T("Privacyverklaring")} size="lg">
                {open && <JuridischeTekst soort={open} />}
            </Sheet>
        </>
    );
}
