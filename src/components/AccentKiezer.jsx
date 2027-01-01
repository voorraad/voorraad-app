import React from 'react';
import Icon from '../lib/icons.jsx';
import { ACCENTEN } from '../lib/accent.js';
import { cx } from '../lib/utils.js';
import { t as T } from '../lib/i18n.js';

// Een rij bolletjes om de accentkleur van de app te kiezen
export function AccentKiezer({ value, onChange, disabled = false }) {
    const cur = value || 'teal';
    return (
        <div role="radiogroup" aria-label={T("Accentkleur")} className="flex flex-wrap gap-2">
            {ACCENTEN.map(a => (
                <button key={a.id} type="button" role="radio" aria-checked={cur === a.id} aria-label={a.naam} title={a.naam} disabled={disabled}
                    onClick={() => onChange(a.id)}
                    className={cx('w-9 h-9 rounded-full flex items-center justify-center text-white transition-transform disabled:opacity-40', cur === a.id ? 'ring-2 ring-offset-2 ring-stone-400 dark:ring-offset-stone-900 scale-105' : 'hover:scale-105')}
                    style={{ background: a.kleuren['600'] }}>
                    {cur === a.id && <Icon name="Check" size={16} strokeWidth={3} />}
                </button>
            ))}
        </div>
    );
}
