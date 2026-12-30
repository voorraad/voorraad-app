// Soorten voorraad: extra soorten (medicijnkast, huishouden, dierenvoer, wijnkelder) en moedermelk aanzetten.
import React from 'react';
import Icon from '../../lib/icons.jsx';
import { useStore } from '../../state/store.jsx';
import { Card, Toggle, SectionTitle } from '../../components/ui.jsx';
import { EXTRA_TYPES } from '../../lib/constants.js';
import { t as T } from '../../lib/i18n.js';
import { tabAan, tabPatch } from '../../lib/tabs.js';

const UITLEG = {
    medicijnen: T("Medicijnen en EHBO, met vervaldatum. Je krijgt een seintje als iets vervalt."),
    huishouden: T("Poetsproducten, wasmiddel, toiletpapier en verzorging. Met een minimum komt het vanzelf op je lijstje."),
    dieren: T("Voer en snoepjes voor je huisdieren, zodat je nooit zonder zit."),
    wijn: T("Je wijnen, bieren en sterke drank, per rek of kast.")
};

export function Soorten() {
    const { me, vriezers, canSee, actions, isOwnAccount } = useStore();
    const aan = me.extraTypes || [];
    const uit = me.extraTypesUit || [];
    const zet = async (t, on) => {
        await actions.setMine(on
            ? { extraTypes: [...new Set([...aan, t.id])], extraTypesUit: uit.filter(x => x !== t.id) }
            : { extraTypes: aan.filter(x => x !== t.id), extraTypesUit: [...new Set([...uit, t.id])] });
        // Eerste locatie meteen klaarzetten
        if (on && isOwnAccount && canSee('locaties') && !vriezers.some(v => v.type === t.id)) await actions.addLocatie({ naam: t.label, type: t.id, color: 'gray', locatieGroep: 'Thuis' });
    };
    const zichtbaar = EXTRA_TYPES.filter(t => canSee(t.id));
    return (
        <div className="space-y-5 max-w-2xl">
            <p className="text-sm text-stone-600 dark:text-stone-300">{T("Voorraad is meer dan eten. Zet aan wat je wil bijhouden; het verschijnt in het menu linksboven, met eigen categorieën en eenheden.")}</p>
            {zichtbaar.length > 0 && (
                <section>
                    <SectionTitle>{T("Soorten voorraad")}</SectionTitle>
                    <Card className="divide-y divide-stone-100 dark:divide-stone-800">
                        {zichtbaar.map(t => {
                            const heeft = vriezers.some(v => v.type === t.id);
                            const actief = !uit.includes(t.id) && (aan.includes(t.id) || heeft);
                            return (
                                <div key={t.id} className="px-4 py-1">
                                    <div className="flex items-center gap-3">
                                        <Icon name={t.icon} size={20} className="text-stone-400 flex-shrink-0" />
                                        <div className="flex-1 min-w-0"><Toggle checked={actief} onChange={on => zet(t, on)} label={t.label} description={UITLEG[t.id] + (heeft && uit.includes(t.id) ? ' ' + T("Uit: wat erin zit blijft bewaard en komt terug als je het weer aanzet.") : '')} /></div>
                                    </div>
                                    {actief && canSee('extraTabs') && (
                                        <div className="ml-8 mb-2 rounded-xl bg-stone-50 dark:bg-stone-800/60 px-3">
                                            <Toggle checked={tabAan(me, t.id)} onChange={c => !me.tabsVast && actions.setMine(tabPatch(me, t.id, c))} disabled={!!me.tabsVast} label={T("Tabblad onderaan")}
                                                description={me.tabsVast ? T("Ingesteld door de beheerder") : tabAan(me, t.id) ? T("Staat naast Stock in de balk onderaan.") : T("Enkel in het menu linksboven.")} />
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </Card>
                </section>
            )}
            {canSee('moedermelk') && (
                <section>
                    <SectionTitle>{T("Voor jonge ouders")}</SectionTitle>
                    <Card className="px-4 py-1">
                        <Toggle checked={!!me.moedermelk} onChange={c => actions.setMine({ moedermelk: c })} label={'🍼 ' + T("Moedermelk bijhouden")}
                            description={T("Een knop in de vriezer en de frigo: hoeveel ml, datum en uur. De oudste staat altijd eerst, en ontdooien doe je met één tik.")} />
                    </Card>
                </section>
            )}
        </div>
    );
}
