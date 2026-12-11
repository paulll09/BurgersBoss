import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { BUSINESS_ID } from '../lib/config';

const COLUMNS = 'feature, enabled, paid, trial_ends_at';

/* Loads premium_features rows for this business. The admin can only change `enabled`
   (enforced by a column grant in supabase_premium_trial_setup.sql). */
export function usePremiumFeatures() {
    const [rows, setRows]     = useState({});
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        let alive = true;
        supabase.from('premium_features')
            .select(COLUMNS)
            .eq('business_id', BUSINESS_ID)
            .then(({ data, error }) => {
                if (!alive) return;
                // On error rows stay empty: every paid feature stays off (fails closed).
                if (!error) setRows(Object.fromEntries((data ?? []).map(r => [r.feature, r])));
                setLoaded(true);
            });
        return () => { alive = false; };
    }, []);

    const setEnabled = useCallback(async (feature, enabled) => {
        const { data, error } = await supabase.from('premium_features')
            .update({ enabled })
            .eq('business_id', BUSINESS_ID)
            .eq('feature', feature)
            .select(COLUMNS);
        if (error) return { error };
        if (!data?.length) return { error: new Error('not updated') };
        setRows(prev => ({ ...prev, [feature]: data[0] }));
        return { error: null };
    }, []);

    return useMemo(() => ({ rows, loaded, setEnabled }), [rows, loaded, setEnabled]);
}
