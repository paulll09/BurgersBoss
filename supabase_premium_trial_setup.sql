-- ============================================================
-- PREMIUM TRIAL SETUP — Christmas theme + coupons as paid features
-- Run once in the Supabase SQL editor, AFTER supabase_coupons_enforce.sql.
-- It replaces validate_coupon, has_active_coupons and enforce_order_coupon,
-- so run it again if supabase_coupons_enforce.sql is ever re-run.
--
-- Owners can only switch each feature on/off from the admin panel.
-- Only this SQL (the developer) can start a trial or mark a feature as paid.
-- ============================================================

-- PASO 1: Table, one row per business and feature
CREATE TABLE IF NOT EXISTS premium_features (
    business_id   TEXT        NOT NULL,
    feature       TEXT        NOT NULL CHECK (feature IN ('christmas', 'coupons')),
    enabled       BOOLEAN     NOT NULL DEFAULT true,
    paid          BOOLEAN     NOT NULL DEFAULT false,
    trial_ends_at TIMESTAMPTZ,
    PRIMARY KEY (business_id, feature)
);

ALTER TABLE premium_features ENABLE ROW LEVEL SECURITY;

-- PASO 2: Permissions. Everyone reads (the menu needs to know if the theme is on);
-- the admin can change ONLY the `enabled` column of their own business.
REVOKE ALL ON premium_features FROM anon, authenticated;
GRANT SELECT ON premium_features TO anon, authenticated;
GRANT UPDATE (enabled) ON premium_features TO authenticated;

DROP POLICY IF EXISTS "premium_read_public"  ON premium_features;
DROP POLICY IF EXISTS "premium_toggle_admin" ON premium_features;

CREATE POLICY "premium_read_public" ON premium_features
    FOR SELECT USING (true);

CREATE POLICY "premium_toggle_admin" ON premium_features
    FOR UPDATE
    USING (
        auth.uid() IS NOT NULL
        AND (
            (auth.jwt() -> 'user_metadata' ->> 'business_id') IS NULL
            OR business_id = (auth.jwt() -> 'user_metadata' ->> 'business_id')
        )
    );

-- PASO 3: Single definition of "feature active" (must match premiumStatus in src/lib/premium.js)
CREATE OR REPLACE FUNCTION premium_feature_active(p_business_id TEXT, p_feature TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM premium_features
        WHERE business_id = p_business_id
          AND feature = p_feature
          AND enabled
          AND (paid OR (trial_ends_at IS NOT NULL AND trial_ends_at > now()))
    );
$$;

REVOKE ALL ON FUNCTION premium_feature_active(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- PASO 4: Coupons are rejected while the feature is off or the trial ended
CREATE OR REPLACE FUNCTION validate_coupon(p_business_id TEXT, p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    c coupons%ROWTYPE;
BEGIN
    IF NOT premium_feature_active(p_business_id, 'coupons') THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'invalid');
    END IF;

    SELECT * INTO c
    FROM coupons
    WHERE business_id = p_business_id
      AND code = upper(trim(p_code));

    IF NOT FOUND OR NOT c.active THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'invalid');
    END IF;

    IF c.expires_at IS NOT NULL AND c.expires_at < now() THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'expired');
    END IF;

    IF c.max_uses IS NOT NULL AND coupon_uses(p_business_id, c.code) >= c.max_uses THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'exhausted');
    END IF;

    RETURN jsonb_build_object(
        'valid',          true,
        'code',           c.code,
        'discount_type',  c.discount_type,
        'discount_value', c.discount_value,
        'min_order',      c.min_order
    );
END;
$$;

REVOKE ALL ON FUNCTION validate_coupon(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION validate_coupon(TEXT, TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION has_active_coupons(p_business_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT premium_feature_active(p_business_id, 'coupons')
       AND EXISTS (
        SELECT 1
        FROM coupons c
        WHERE c.business_id = p_business_id
          AND c.active
          AND (c.expires_at IS NULL OR c.expires_at >= now())
          AND (c.max_uses IS NULL OR c.max_uses > coupon_uses(p_business_id, c.code))
    );
$$;

REVOKE ALL ON FUNCTION has_active_coupons(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION has_active_coupons(TEXT) TO anon, authenticated;

-- An order saved with a coupon after the trial ended gets COUPON_INVALID,
-- which the cart already shows to the customer (the order is not broken).
CREATE OR REPLACE FUNCTION enforce_order_coupon()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    c coupons%ROWTYPE;
BEGIN
    NEW.coupon_code := upper(trim(NEW.coupon_code));

    IF NOT premium_feature_active(NEW.business_id::text, 'coupons') THEN
        RAISE EXCEPTION 'COUPON_INVALID';
    END IF;

    SELECT * INTO c
    FROM coupons
    WHERE business_id = NEW.business_id::text
      AND code = NEW.coupon_code
    FOR UPDATE;

    IF NOT FOUND OR NOT c.active THEN
        RAISE EXCEPTION 'COUPON_INVALID';
    END IF;

    IF c.expires_at IS NOT NULL AND c.expires_at < now() THEN
        RAISE EXCEPTION 'COUPON_EXPIRED';
    END IF;

    IF c.max_uses IS NOT NULL AND coupon_uses(NEW.business_id::text, c.code) >= c.max_uses THEN
        RAISE EXCEPTION 'COUPON_EXHAUSTED';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION enforce_order_coupon() FROM PUBLIC, anon, authenticated;
-- The orders_enforce_coupon trigger from supabase_coupons_enforce.sql keeps pointing here.

-- PASO 5: Start the 5-day trial (both features switched on)
INSERT INTO premium_features (business_id, feature, enabled, paid, trial_ends_at) VALUES
    ('4be060e0-fb71-4fd2-a3b0-51c7d669cc5e', 'christmas', true, false, now() + interval '5 days'),
    ('4be060e0-fb71-4fd2-a3b0-51c7d669cc5e', 'coupons',   true, false, now() + interval '5 days')
ON CONFLICT (business_id, feature) DO NOTHING;

-- Verification: two rows with trial_ends_at 5 days ahead
SELECT feature, enabled, paid, trial_ends_at FROM premium_features
WHERE business_id = '4be060e0-fb71-4fd2-a3b0-51c7d669cc5e';


-- ============================================================
-- WHEN THE CLIENT PAYS (run per feature):
-- UPDATE premium_features SET paid = true
-- WHERE business_id = '4be060e0-fb71-4fd2-a3b0-51c7d669cc5e' AND feature = 'coupons';
--
-- EXTEND THE TRIAL (e.g. 3 more days):
-- UPDATE premium_features SET trial_ends_at = now() + interval '3 days'
-- WHERE business_id = '4be060e0-fb71-4fd2-a3b0-51c7d669cc5e';
-- ============================================================
