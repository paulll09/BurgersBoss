import { createContext, useContext } from 'react';

/* Paid features state, loaded once in App.
   rows: { [feature]: premium_features row }, loaded: false until the first fetch ends. */
export const PremiumCtx = createContext({ rows: {}, loaded: false, setEnabled: async () => ({ error: null }) });
export const usePremium = () => useContext(PremiumCtx);
