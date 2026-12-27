// Bespaard & badges: wat je redde, badges en de uitdaging van de maand.
import React from 'react';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { Card, SectionTitle } from '../../components/ui.jsx';
import { cx, euro, todayKey } from '../../lib/utils.js';
import { t as T, locale } from '../../lib/i18n.js';

const maandNaam = (key) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(locale(), { month: 'long', year: 'numeric' }); };
const n = (x) => Math.max(0, Number(x) || 0);

// Uitdaging van de maand: wisselt elke maand.
export function uitdagingVan(key) {
    const [y, m] = key.split('-').map(Number);
    const soort = (y * 12 + m) % 3;
    if (soort === 0) return { id: 'red10', titel: T("Red 10 producten"), uitleg: T("Maak 10 producten op die eerst op moesten."), doel: 10, stand: (s) => n(s.gered) };
    if (soort === 1) return { id: 'vriezer15', titel: T("Vriezer-leeg-maand"), uitleg: T("Maak 15 producten uit de vriezer op."), doel: 15, stand: (s) => n(s.vriezer) };
    return { id: 'weinigweg', titel: T("Bijna niets weggooien"), uitleg: T("Maak 10 producten op en gooi er hoogstens 2 weg."), doel: 10, stand: (s) => n(s.wasted) <= 2 ? n(s.consumed) : 0 };
}

export function Gered() {
    const { stats } = useStore();
    const maanden = stats.maanden || {};
    const nu = todayKey().slice(0, 7);
    const dezeMaand = maanden[nu] || {};
    const vorige = Object.keys(maanden).filter(k => k < nu).sort();
    const u = uitdagingVan(nu);
    const stand = Math.min(u.doel, u.stand(dezeMaand));
    const gehaald = (k) => { const x = uitdagingVan(k); return x.stand(maanden[k] || {}) >= x.doel; };
    const totaalWeg = n(stats.wasted), totaalOp = n(stats.consumed);
    const badges = [
        { id: 'start', emoji: '🥄', titel: T("Eerste hapje"), uitleg: T("Iets opgegeten"), ok: totaalOp >= 1 },
        { id: 'op10', emoji: '🍽️', titel: T("Lekker bezig"), uitleg: T("10 producten opgegeten"), ok: totaalOp >= 10 },
        { id: 'op50', emoji: '🥘', titel: T("Thuiskok"), uitleg: T("50 producten opgegeten"), ok: totaalOp >= 50 },
        { id: 'op100', emoji: '👩‍🍳', titel: T("Chef"), uitleg: T("100 producten opgegeten"), ok: totaalOp >= 100 },
        { id: 'op500', emoji: '🏆', titel: T("Meesterchef"), uitleg: T("500 producten opgegeten"), ok: totaalOp >= 500 },
        { id: 'red10', emoji: '🦸', titel: T("Redder"), uitleg: T("10 producten gered die eerst op moesten"), ok: n(stats.gered) >= 10 },
        { id: 'red50', emoji: '🛟', titel: T("Superredder"), uitleg: T("50 producten gered"), ok: n(stats.gered) >= 50 },
        { id: 'euro10', emoji: '💶', titel: T("Een tientje"), uitleg: T("€ 10 aan eten gered"), ok: n(stats.geredValue) >= 10 },
        { id: 'euro50', emoji: '💰', titel: T("Spaarpot"), uitleg: T("€ 50 aan eten gered"), ok: n(stats.geredValue) >= 50 },
        { id: 'nul', emoji: '🌱', titel: T("Nul verspilling"), uitleg: T("Een hele maand niets weggegooid (en minstens 10 opgegeten)"), ok: vorige.some(k => n(maanden[k].wasted) === 0 && n(maanden[k].consumed) >= 10) },
        { id: 'uitdaging', emoji: '🎯', titel: T("Uitdaging gehaald"), uitleg: T("Een uitdaging van de maand gehaald"), ok: Object.keys(maanden).some(gehaald) },
        { id: 'drie', emoji: '🔥', titel: T("Op dreef"), uitleg: T("Drie uitdagingen gehaald"), ok: Object.keys(maanden).filter(gehaald).length >= 3 }
    ];
    const verdiend = badges.filter(b => b.ok).length;
    const pct = totaalOp + totaalWeg ? Math.round(totaalOp / (totaalOp + totaalWeg) * 100) : null;
    return (
        <div className="space-y-5 max-w-3xl">
            <Card className="p-5 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border-emerald-200/60 dark:border-emerald-900/60">
                <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">{T("Gered van de vuilbak")}</p>
                <p className="text-4xl font-extrabold tracking-tight mt-1 tabular-nums">{n(stats.gered)} <span className="text-lg font-semibold text-stone-500">{T("producten")}</span></p>
                <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
                    {n(stats.geredValue) > 0 ? T("Samen goed voor {0}, van de producten waar je een prijs bij zette.", euro(stats.geredValue)) : T("Geef je producten een prijs, dan zie je ook hoeveel euro je redde.")}
                </p>
                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                    <div className="rounded-xl bg-white/70 dark:bg-stone-900/50 py-2"><p className="text-xl font-bold tabular-nums">{n(dezeMaand.gered)}</p><p className="text-xs text-stone-500">{T("gered deze maand")}</p></div>
                    <div className="rounded-xl bg-white/70 dark:bg-stone-900/50 py-2"><p className="text-xl font-bold tabular-nums">{n(dezeMaand.consumed)}</p><p className="text-xs text-stone-500">{T("opgegeten deze maand")}</p></div>
                    <div className="rounded-xl bg-white/70 dark:bg-stone-900/50 py-2"><p className="text-xl font-bold tabular-nums">{pct === null ? '–' : pct + '%'}</p><p className="text-xs text-stone-500">{T("opgegeten i.p.v. weggegooid")}</p></div>
                </div>
            </Card>

            <section>
                <SectionTitle>{T("Uitdaging van")} {maandNaam(nu)}</SectionTitle>
                <Card className="p-4">
                    <div className="flex items-start gap-3">
                        <span className="text-3xl" aria-hidden="true">🎯</span>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold">{u.titel}</p>
                            <p className="text-sm text-stone-500">{u.uitleg}</p>
                            <div className="mt-3 h-2.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={u.doel} aria-valuenow={stand}>
                                <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: (stand / u.doel * 100) + '%' }} />
                            </div>
                            <p className="text-sm mt-1.5 tabular-nums">{stand >= u.doel ? <b className="text-teal-700 dark:text-teal-300">{T("Gehaald! Goed gedaan.")}</b> : T("{0} van {1}", stand, u.doel)}</p>
                        </div>
                    </div>
                </Card>
            </section>

            <section>
                <SectionTitle>{T("Badges")} · {verdiend}/{badges.length}</SectionTitle>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {badges.map(b => (
                        <div key={b.id} className={cx('rounded-2xl border p-3 flex items-center gap-3', b.ok ? 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800' : 'bg-stone-50 dark:bg-stone-900/40 border-dashed border-stone-200 dark:border-stone-800')}>
                            <span className={cx('text-3xl', !b.ok && 'grayscale opacity-40')} aria-hidden="true">{b.emoji}</span>
                            <div className="min-w-0">
                                <p className={cx('text-sm font-semibold leading-tight', !b.ok && 'text-stone-500')}>{b.titel}</p>
                                <p className="text-xs text-stone-500 leading-snug">{b.uitleg}</p>
                            </div>
                            {!b.ok && <Icon name="Lock" size={14} className="ml-auto text-stone-300 flex-shrink-0" />}
                        </div>
                    ))}
                </div>
            </section>

            {vorige.length > 0 && (
                <section>
                    <SectionTitle>{T("Vorige maanden")}</SectionTitle>
                    <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                        {vorige.slice(-6).reverse().map(k => {
                            const s = maanden[k];
                            return (
                                <div key={k} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                                    <span className="flex-1 capitalize">{maandNaam(k)}</span>
                                    <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">{n(s.consumed)} {T("op")}</span>
                                    <span className="text-red-600 tabular-nums">{n(s.wasted)} {T("weg")}</span>
                                    {gehaald(k) && <span title={T("Uitdaging gehaald")}>🎯</span>}
                                </div>
                            );
                        })}
                    </Card>
                </section>
            )}
            <p className="text-xs text-stone-400">{T("\"Gered\" telt wat je opat terwijl het verlopen was, binnenkort verviel of al lang ingevroren lag. Telt vanaf versie 14.")}</p>
        </div>
    );
}
