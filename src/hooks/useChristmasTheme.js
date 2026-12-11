import { useEffect } from 'react';
import { isChristmasThemeActive } from '../config/seasonal';
import { usePremium } from '../context/premiumCtx';
import { isPremiumActive } from '../lib/premium';

const CACHE_KEY = 'bb-christmas-theme';

function readCache() {
    try { return localStorage.getItem(CACHE_KEY) === '1'; } catch { return false; }
}

// Until the premium rows load (the loader runs first), the last known state is used,
// so returning visitors do not see the theme flip on every visit.
export function useChristmasTheme() {
    const { rows, loaded } = usePremium();
    const featureActive = loaded ? isPremiumActive(rows, 'christmas') : readCache();

    useEffect(() => {
        if (!loaded) return;
        try { localStorage.setItem(CACHE_KEY, featureActive ? '1' : '0'); } catch { /* storage blocked */ }
    }, [loaded, featureActive]);

    return isChristmasThemeActive(featureActive);
}
