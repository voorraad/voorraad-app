import React, { useState } from 'react';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Button, Textarea } from '../../components/ui.jsx';
import { RIGHTS, DOT } from '../../lib/constants.js';
import { LIMIETEN, EXTRAS, allePakketten, limiet } from '../../lib/pakketten.js';
import { cx, formatDate, isMenuEntry } from '../../lib/utils.js';

// Instellingen → Mijn pakket: wat zit erin, hoeveel ruimte gebruik je, en een ander pakket vragen.
export function MijnPakket() {
    const { eigenPakket: p, me, vriezers, allItems, outgoingShares, gezinsleden, globalSettings, actions, isOwnAccount } = useStore();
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
        actions.notify('Gevraagd aan de beheerder');
    };
    return (
        <div className="space-y-4 max-w-2xl">
            <Card className="p-5">
                <div className="flex items-center gap-3">
                    <span className={cx('w-12 h-12 rounded-2xl flex items-center justify-center text-white', DOT[p.kleur] || DOT.teal)}><Icon name="Star" size={22} /></span>
                    <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">Je pakket</p>
                        <p className="text-xl font-bold">{p.naam}</p>
                        <p className="text-sm text-stone-500">{p.prijs ? p.prijs + ' · ' : ''}{me.pakketTot ? `geldig tot ${formatDate(me.pakketTot)}` : p.verlopen ? 'verlopen' : 'zonder einddatum'}</p>
                    </div>
                </div>
                {p.beschrijving && <p className="text-sm text-stone-600 dark:text-stone-300 mt-3">{p.beschrijving}</p>}
                {p.verlopen && <p className="text-sm text-red-600 mt-2">Je vorige pakket is verlopen. Je hebt nu het standaardpakket.</p>}
            </Card>

            {LIMIETEN.some(l => limiet(p, l.id) !== Infinity) && (
                <Card className="p-4 space-y-3">
                    <p className="font-semibold">Je ruimte</p>
                    {LIMIETEN.map(l => {
                        const max = limiet(p, l.id), nu = gebruik[l.id];
                        return (
                            <div key={l.id}>
                                <div className="flex justify-between text-sm"><span className="flex items-center gap-1.5"><Icon name={l.icon} size={14} className="text-stone-400" />{l.label}</span>
                                    <span className="tabular-nums text-stone-500">{max === Infinity ? 'onbeperkt' : max === 0 ? 'niet inbegrepen' : nu === null ? `max. ${max}` : `${nu} van ${max}`}</span></div>
                                {max !== Infinity && max > 0 && nu !== null && <div className="h-2 mt-1 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden"><div className={cx('h-full rounded-full', nu >= max ? 'bg-red-500' : nu / max > 0.8 ? 'bg-amber-500' : 'bg-teal-500')} style={{ width: Math.min(100, max ? nu / max * 100 : 100) + '%' }} /></div>}
                            </div>
                        );
                    })}
                    {LIMIETEN.some(l => gebruik[l.id] !== null && limiet(p, l.id) !== Infinity && gebruik[l.id] > limiet(p, l.id)) && <p className="text-xs text-amber-700">Je zit boven de limiet: wat er al staat, blijft gewoon, maar je kan er niets meer bij zetten.</p>}
                    {!isOwnAccount && <p className="text-xs text-stone-500">Je bekijkt nu een gedeelde voorraad: daar geldt het pakket van de eigenaar.</p>}
                </Card>
            )}

            <Card className="p-4">
                <p className="font-semibold mb-2">Wat zit erin?</p>
                <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
                    {[...RIGHTS.map(r => ({ id: r.id, label: r.label, icon: r.icon, in: !p.verborgen.includes(r.id) })), ...EXTRAS.map(x => ({ id: x.id, label: x.label, icon: x.icon, in: p.extras[x.id] !== false }))].map(x => (
                        <li key={x.id} className={cx('flex items-center gap-2 text-sm', !x.in && 'text-stone-400')}>
                            <Icon name={x.in ? 'Check' : 'X'} size={15} className={x.in ? 'text-emerald-600' : 'text-stone-300'} />{x.label}
                        </li>
                    ))}
                </ul>
            </Card>

            {andere.length > 0 && (
                <Card className="p-4 space-y-3">
                    <p className="font-semibold">Ander pakket?</p>
                    {vraag && <p className="text-sm text-amber-700 dark:text-amber-300 flex items-center gap-1.5"><Icon name="Clock" size={14} />Je vroeg {vraag.naam} aan. De beheerder bekijkt het.</p>}
                    <div className="grid sm:grid-cols-2 gap-2">
                        {andere.map(x => (
                            <button key={x.id} type="button" onClick={() => setKies(x.id)} className={cx('text-left rounded-2xl border-2 p-3', kies === x.id ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40' : 'border-stone-200 dark:border-stone-700')}>
                                <span className="flex items-center gap-2 font-semibold"><span className={cx('w-2.5 h-2.5 rounded-full', DOT[x.kleur] || DOT.gray)} />{x.naam}</span>
                                {x.prijs && <span className="block text-sm text-stone-500">{x.prijs}</span>}
                                {x.beschrijving && <span className="block text-xs text-stone-500 mt-1">{x.beschrijving}</span>}
                            </button>
                        ))}
                    </div>
                    {kies && <>
                        <Textarea rows={2} value={bericht} onChange={e => setBericht(e.target.value)} placeholder="Wil je er iets bij zeggen? (optioneel)" />
                        <Button icon="Message" onClick={stuur}>Vraag {andere.find(x => x.id === kies).naam} aan</Button>
                    </>}
                    <p className="text-xs text-stone-500">Betalen in de app komt later. Nu bekijkt de beheerder je vraag.</p>
                </Card>
            )}
        </div>
    );
}
