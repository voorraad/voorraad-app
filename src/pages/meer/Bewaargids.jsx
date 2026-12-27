import React, { useState } from 'react';
import Icon from '../../lib/icons.jsx';
import { Card } from '../../components/ui.jsx';
import { BEWAARGIDS } from '../../lib/bewaargids.js';
import { normalize } from '../../lib/utils.js';
import { t as T } from '../../lib/i18n.js';

export function Bewaargids() {
    const [q, setQ] = useState('');
    const z = normalize(q);
    const lijst = BEWAARGIDS.filter(g => !z || normalize(g.naam).includes(z) || g.zoek.includes(z));
    return (
        <div className="space-y-4 max-w-3xl">
            <p className="text-sm text-stone-600 dark:text-stone-300">{T("Richtwaarden voor thuis. Twijfel je? Kijk, ruik en proef eerst, en volg altijd de datum op de verpakking.")}</p>
            <div className="relative">
                <Icon name="Search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
                <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={T("Zoek een product…")}
                    className="w-full h-11 pl-10 pr-3 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15" />
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
                {lijst.map(g => (
                    <Card key={g.naam} className="p-3.5">
                        <p className="font-semibold flex items-center gap-2"><span className="text-xl" aria-hidden="true">{g.emoji}</span>{g.naam}</p>
                        <div className="flex flex-wrap gap-1.5 mt-2 text-xs font-medium">
                            <span className={g.vriezer ? 'px-2 py-1 rounded-md bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200' : 'px-2 py-1 rounded-md bg-stone-100 text-stone-500 dark:bg-stone-800'}>
                                ❄️ {g.vriezer ? T("{0} maanden", g.vriezer) : T("niet invriezen")}
                            </span>
                            {g.frigo && <span className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">🧊 {T("frigo: {0} dagen", g.frigo)}</span>}
                            {g.kast && <span className="px-2 py-1 rounded-md bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">🗄️ {g.kast}</span>}
                        </div>
                        {g.tip && <p className="text-sm text-stone-600 dark:text-stone-300 mt-2">{g.tip}</p>}
                    </Card>
                ))}
            </div>
            {!lijst.length && <p className="text-sm text-stone-500">{T("Niets gevonden. Probeer een ander woord.")}</p>}
        </div>
    );
}
