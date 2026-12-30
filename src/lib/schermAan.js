// Scherm aan laten (Screen Wake Lock API): handig tijdens het koken, zodat je gsm niet op slaap gaat.
// Na wisselen van app of vergrendelen geeft de browser het slot vrij; we vragen het dan opnieuw als je terugkomt.
import { useEffect, useRef, useState } from 'react';

export const schermAanMogelijk = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

export function useSchermAan() {
    const [aan, setAan] = useState(false);
    const slot = useRef(null);
    useEffect(() => {
        if (!aan || !schermAanMogelijk()) return;
        let weg = false;
        const vraag = async () => {
            try {
                if (document.visibilityState !== 'visible' || weg) return;
                slot.current = await navigator.wakeLock.request('screen');
            } catch (e) { setAan(false); }
        };
        const zichtbaar = () => { if (document.visibilityState === 'visible' && (!slot.current || slot.current.released)) vraag(); };
        vraag();
        document.addEventListener('visibilitychange', zichtbaar);
        return () => {
            weg = true;
            document.removeEventListener('visibilitychange', zichtbaar);
            if (slot.current) { slot.current.release().catch(() => { }); slot.current = null; }
        };
    }, [aan]);
    return [aan, setAan];
}
