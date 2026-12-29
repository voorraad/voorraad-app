// Tabbladen onderaan: per tabblad kiezen of het in de balk onderaan staat. Wat uit staat, vind je nog in het menu linksboven.
import React from 'react';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { useUi } from '../../state/ui.jsx';
import { Card, Toggle, SectionTitle } from '../../components/ui.jsx';
import { t as T } from '../../lib/i18n.js';

export function Tabbladen() {
    const { me, types, canSee, actions } = useStore();
    const { go } = useUi();
    const verborgen = me.verborgenTabs || [];
    const extraAan = canSee('extraTabs') && me.extraInTabs !== false;
    const tabs = [
        ...types.filter(t => !t.extra || extraAan).map(t => ({ id: t.id, label: t.label, icon: t.icon })),
        ...(canSee('lijst') ? [{ id: 'lijst', label: T("Boodschappen"), icon: 'Cart' }] : [])
    ];
    const zet = (id, aan) => actions.setMine({ verborgenTabs: aan ? verborgen.filter(x => x !== id) : [...new Set([...verborgen, id])] });
    const extraBestaat = types.some(t => t.extra);
    return (
        <div className="space-y-5 max-w-2xl">
            <p className="text-sm text-stone-600 dark:text-stone-300">{T("Kies welke tabbladen in de balk onderaan staan. Wat je uitzet, vind je nog altijd in het menu linksboven.")}</p>
            <section>
                <SectionTitle>{T("Tabbladen onderaan")}</SectionTitle>
                <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                    {tabs.map(t => (
                        <div key={t.id} className="px-4 py-1 flex items-center gap-3">
                            <Icon name={t.icon} size={20} className="text-stone-400 flex-shrink-0" />
                            <div className="flex-1 min-w-0"><Toggle checked={!verborgen.includes(t.id)} onChange={c => zet(t.id, c)} label={t.label} /></div>
                        </div>
                    ))}
                </Card>
                {extraBestaat && !extraAan && canSee('extraTabs') && (
                    <button type="button" onClick={() => go('meer/soorten')} className="mt-2 text-sm text-teal-700 dark:text-teal-300 font-semibold">{T("Medicijnkast, huishouden… ook als tabblad? Zet het aan bij Soorten voorraad.")}</button>
                )}
            </section>
        </div>
    );
}
