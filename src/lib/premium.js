/* Paid features with a free trial.
   One row per feature in the `premium_features` table:
     enabled        owner switch (the only column the admin can change)
     paid           set by the developer once the client pays
     trial_ends_at  set by the developer when the trial starts
   Must match premium_feature_active() in supabase_premium_trial_setup.sql.
   The browser uses this only for display; coupons are enforced by the database. */

export const PREMIUM_FEATURES = ['christmas', 'coupons'];

const DAY_MS = 24 * 60 * 60 * 1000;

/** { state: 'paid' | 'trial' | 'expired' | 'locked', active, daysLeft } for one feature row. */
export function premiumStatus(row, now = new Date()) {
    if (!row) return { state: 'locked', active: false, daysLeft: null };
    const enabled = row.enabled === true;
    if (row.paid === true) return { state: 'paid', active: enabled, daysLeft: null };
    if (!row.trial_ends_at) return { state: 'locked', active: false, daysLeft: null };

    const msLeft = new Date(row.trial_ends_at).getTime() - now.getTime();
    if (!(msLeft > 0)) return { state: 'expired', active: false, daysLeft: 0 };
    return { state: 'trial', active: enabled, daysLeft: Math.ceil(msLeft / DAY_MS) };
}

/** rows: { [feature]: row } */
export function isPremiumActive(rows, feature, now = new Date()) {
    return premiumStatus(rows?.[feature], now).active;
}
