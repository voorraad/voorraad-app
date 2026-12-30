// Tabbladen onderaan: per tabblad kiezen of het in de balk onderaan staat. Wat uit staat, vind je nog in het menu linksboven.
import React from 'react';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Toggle, SectionTitle } from '../../components/ui.jsx';
import { t as T } from '../../lib/i18n.js';
import { tabAan, tabPatch } from '../../lib/tabs.js';

export function Tabbladen() {
    const { me, types, canSee, actions } = useStore();
    const { go } = useUi();
    const tabs = [
        ...types.filter(t => !t.extra || canSee('extraTabs')).map(t => ({ id: t.id, label: t.label, icon: t.icon })),
        ...(canSee('lijst') ? [{ id: 'lijst', label: T("Boodschappen"), icon: 'Cart' }] : [])
    ];
    const zet = (id, aan) => actions.setMine(tabPatch(me, id, aan));
    return (
        <div className="space-y-5 max-w-2xl">
            <p className="text-sm text-stone-600 dark:text-stone-300">{T("Kies welke tabbladen in de balk onderaan staan. Wat je uitzet, vind je nog altijd in het menu linksboven.")}</p>
            {me.tabsVast && <p className="text-sm rounded-xl bg-stone-100 dark:bg-stone-800 px-3 py-2 flex items-center gap-2"><Icon name="Lock" size={15} />{T("Ingesteld door de beheerder. Vraag de beheerder als je iets anders wil.")}</p>}
            <section>
                <SectionTitle>{T("Tabbladen onderaan")}</SectionTitle>
                <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                    {tabs.map(t => (
                        <div key={t.id} className="px-4 py-1 flex items-center gap-3">
                            <Icon name={t.icon} size={20} className="text-stone-400 flex-shrink-0" />
                            <div className="flex-1 min-w-0"><Toggle checked={tabAan(me, t.id)} onChange={c => !me.tabsVast && zet(t.id, c)} disabled={!!me.tabsVast} label={t.label} /></div>
                        </div>
                    ))}
                </Card>
                <button type="button" onClick={() => go('meer/soorten')} className="mt-2 text-sm text-teal-700 dark:text-teal-300 font-semibold">{T("Medicijnkast, huishouden… aan- of uitzetten bij Soorten voorraad")}</button>
            </section>
        </div>
    );
}
