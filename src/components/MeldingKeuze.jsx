import React, { useEffect, useState } from 'react';
import Icon from '../lib/icons.jsx';
import { db } from '../lib/firebase.js';
import { useUi } from '../state/ui.jsx';
import { Toggle, Select, Chip } from './ui.jsx';
import { MELDING_SOORTEN, DAGEN, VERGRENDELD } from '../lib/meldingen.js';
import { sortLocaties, toDate, formatDateTime, cx } from '../lib/utils.js';
import { t as T } from '../lib/i18n.js';

// Locaties uit alle voorraden van deze gebruiker (eigen + gedeeld met hem/haar).
// owners: lijst van voorraad-id's (gewone gebruiker: uit de app zelf); zonder lijst zoekt de beheerder het op.
export function useLocatiesVan(uid, owners) {
    const [list, setList] = useState(null);
    useEffect(() => {
        if (!uid) return;
        let stop = false;
        (async () => {
            const set = new Set([uid, ...(owners || [])]);
            if (!owners) {
                const t = await db.collection('toegang').where('uid', '==', uid).get().catch(() => null);
                if (t) t.docs.forEach(d => set.add(d.data().ownerId));
            }
            const res = [];
            for (const o of set) {
                const v = await db.collection('vriezers').where('userId', '==', o).get().catch(() => null);
                if (v) v.docs.forEach(d => res.push({ id: d.id, ...d.data(), eigen: o === uid }));
            }
            if (!stop) setList(sortLocaties(res));
        })();
        return () => { stop = true; };
    }, [uid, (owners || []).join()]);
    return list;
}

// Keuzelijst voor meldingen. admin = beheerder past de instellingen van iemand anders aan (niets vergrendeld).
export function MeldingKeuze({ prefs: p, onSave, standaardUur, uid, owners, admin = false, verbergen = [], isBeheerder = false, gebruikers = [], verzoek = {}, onVraag, email, laatsteMail, onTestMail }) {
    const { confirm } = useUi();
    const locs = useLocatiesVan(p.wijziging ? uid : null, owners);
    const save = (patch) => onSave({ ...p, ...patch });
    const uren = Array.from({ length: 16 }, (_, i) => String(6 + i).padStart(2, '0') + ':00');
    const zet = async (id, c) => {
        if (!admin && !c && VERGRENDELD.includes(id)) {
            const ok = await confirm({
                title: T("Vraag het aan de beheerder"),
                message: T("Berichten en uitnodigingen staan altijd aan, zodat je niets belangrijks mist. Alleen de beheerder kan ze uitzetten. Wil je het vragen?"),
                confirmLabel: T("Vraag aan beheerder")
            });
            if (ok && onVraag) onVraag(id);
            return;
        }
        save({ [id]: c });
    };
    let groep = null;
    return (
        <div>
            <label className="flex items-center gap-3 mt-2">
                <span className="flex-1 text-sm text-stone-600 dark:text-stone-300">{T("Dagelijkse meldingen om")}</span>
                <Select className="h-9 w-32 text-sm" value={p.tijd || ''} onChange={e => save({ tijd: e.target.value })}>
                    <option value="">{standaardUur} {T("(standaard)")}</option>
                    {uren.filter(u => u !== standaardUur).map(u => <option key={u} value={u}>{u}</option>)}
                </Select>
            </label>
            {MELDING_SOORTEN.filter(m => (!m.alleenAdmin || isBeheerder) && !verbergen.includes(m.id)).map(m => {
                const kop = m.groep !== groep ? (groep = m.groep) : null;
                const slot = VERGRENDELD.includes(m.id);
                const gevraagd = verzoek[m.id] && p[m.id];
                return (
                    <React.Fragment key={m.id}>
                        {kop && <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 mt-4 mb-1">{kop}</p>}
                        <div className="flex items-start gap-3 py-1.5">
                            <Icon name={m.icon} size={18} className={m.tone + ' mt-2.5 flex-shrink-0'} />
                            <div className="flex-1 min-w-0">
                                <Toggle checked={!!p[m.id]} onChange={c => zet(m.id, c)} label={<span className="inline-flex items-center gap-1.5">{m.label}{slot && <Icon name="Lock" size={13} className="text-stone-400" />}</span>}
                                    description={m.uitleg + (slot && !admin ? T(" Uitzetten kan enkel de beheerder.") : '')} />
                                {gevraagd && <p className={'text-xs -mt-1 mb-1 ' + (admin ? 'text-amber-700 dark:text-amber-300 font-semibold' : 'text-amber-600')}>
                                    <Icon name="Clock" size={12} className="inline -mt-0.5 mr-1" />{admin ? T("Vraagt om dit uit te zetten") : T("Gevraagd aan de beheerder")} ({formatDateTime(toDate(verzoek[m.id]))})</p>}
                                {m.id === 'lijst' && p.lijst && (
                                    <label className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300 -mt-1 mb-1">
                                        {T("Op")}
                                        <Select className="h-9 w-36 text-sm" value={p.lijstDag} onChange={e => save({ lijstDag: Number(e.target.value) })}>
                                            {[1, 2, 3, 4, 5, 6, 0].map(d => <option key={d} value={d}>{DAGEN[d]}</option>)}
                                        </Select>
                                    </label>
                                )}
                                {m.id === 'mail' && p.mail && (
                                    <div className="-mt-1 mb-1 space-y-1.5">
                                        <label className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
                                            {T("Om")}
                                            <Select className="h-9 w-28 text-sm" value={p.mailUur || '20:00'} onChange={e => save({ mailUur: e.target.value })}>
                                                {Array.from({ length: 18 }, (_, i) => String(6 + i).padStart(2, '0') + ':00').map(u => <option key={u} value={u}>{u}</option>)}
                                            </Select>
                                            {email && <span className="text-xs text-stone-500 truncate">{T("naar")} {email}</span>}
                                        </label>
                                        {onTestMail && <button type="button" onClick={onTestMail} className="text-xs font-semibold text-teal-700 dark:text-teal-300">{T("Stuur nu een testmail")}</button>}
                                        {laatsteMail && <p className={cx('text-xs', laatsteMail.ok ? 'text-stone-500' : 'text-red-600')}>{laatsteMail.test ? T("Test") : T("Laatste")} {formatDateTime(toDate(laatsteMail.op))}: {laatsteMail.ok ? (laatsteMail.leeg ? T("niets te melden, geen mail nodig") : T("verstuurd")) : laatsteMail.fout}</p>}
                                    </div>
                                )}
                                {m.id === 'activiteit' && p.activiteit && (
                                    <div className="-mt-1 mb-1">
                                        <p className="text-xs text-stone-500 mb-1">{T("Van wie?")} {(p.activiteitVan || []).length ? '' : T("(niets gekozen = iedereen)")}</p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {gebruikers.filter(g => g.id !== uid).map(g => {
                                                const on = (p.activiteitVan || []).includes(g.id);
                                                return <Chip key={g.id} active={on} onClick={() => save({ activiteitVan: on ? p.activiteitVan.filter(x => x !== g.id) : [...(p.activiteitVan || []), g.id] })}>{g.displayName || (g.email || '').split('@')[0]}</Chip>;
                                            })}
                                        </div>
                                    </div>
                                )}
                                {m.id === 'wijziging' && p.wijziging && uid && (
                                    <div className="-mt-1 mb-1 space-y-1.5">
                                        <div className="flex flex-wrap gap-1.5">
                                            <Chip active={!!p.alleLocaties} onClick={() => save({ alleLocaties: !p.alleLocaties })}>{T("Alle locaties, ook nieuwe")}</Chip>
                                            <Chip active={!p.alleLocaties} onClick={() => save({ alleLocaties: false })}>{T("Enkel deze:")}</Chip>
                                        </div>
                                        {p.alleLocaties ? <p className="text-xs text-stone-500">{T("Je krijgt een melding bij elke wijziging in je eigen en gedeelde voorraden, ook in locaties die iemand later maakt.")}</p>
                                            : !locs ? <p className="text-xs text-stone-400">{T("Locaties laden…")}</p>
                                                : !locs.length ? <p className="text-xs text-stone-500">{T("Nog geen locaties.")}</p>
                                                    : <div className="flex flex-wrap gap-1.5">
                                                        {locs.map(l => {
                                                            const on = (p.locaties || []).includes(l.id);
                                                            return <Chip key={l.id} active={on} onClick={() => save({ locaties: on ? p.locaties.filter(x => x !== l.id) : [...(p.locaties || []), l.id] })}>{l.naam}{!l.eigen && <span className="opacity-60"> {T("· gedeeld")}</span>}</Chip>;
                                                        })}
                                                    </div>}
                                        {!p.alleLocaties && locs && locs.length > 0 && !(p.locaties || []).length && <p className="text-xs text-amber-600 mt-1">{T("Kies minstens één locatie, of kies Alle locaties.")}</p>}
                                        {isBeheerder && !admin && <div className="mt-2 rounded-xl bg-teal-50 dark:bg-teal-950/40 px-3 py-2 text-xs text-teal-900 dark:text-teal-100">
                                            Dit gaat over je eigen voorraad en voorraden die met jou gedeeld zijn. Wat <b>alle andere gebruikers</b> in hun eigen voorraad doen, krijg je met "Alles wat gebruikers doen" hieronder, bij Beheer.
                                            {!p.activiteit && <button type="button" onClick={() => save({ activiteit: true })} className="block mt-1 font-semibold underline">Zet het nu aan</button>}
                                        </div>}
                                    </div>
                                )}
                            </div>
                        </div>
                    </React.Fragment>
                );
            })}
        </div>
    );
}
