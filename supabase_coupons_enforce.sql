-- Coupon limit enforcement
-- Run once in the Supabase SQL editor, AFTER supabase_coupons_setup.sql and
-- supabase_coupons_visibility.sql. It replaces both functions, so run it again
-- if either of those files is ever re-run.
--
-- What changes:
--   1. A use is taken by confirmed/printed orders AND by pending orders that have
--      not expired yet (web orders expire after 90 min if nobody confirms them).
--      Cancelled and expired pending orders free the use.
--   2. The limit is re-checked by the database when the order is saved, so two
--      customers applying the last use at the same time cannot both get it.
--      Orders without a coupon skip the check entirely.

-- PASO 1: Single definition of "uses taken" (must match aggregateCouponUsage in src/lib/coupon.js)
CREATE OR REPLACE FUNCTION coupon_uses(p_business_id TEXT, p_code TEXT)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT count(*)::INTEGER
    FROM orders
    WHERE business_id::text = p_business_id
      AND coupon_code = p_code
      AND (
          status IN ('confirmed', 'printed')
          OR (status = 'pending' AND (expires_at IS NULL OR expires_at > now()))
      );
$$;

-- Internal helper: not callable from the browser
REVOKE ALL ON FUNCTION coupon_uses(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- PASO 2: validate_coupon now counts reserved uses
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

-- PASO 3: has_active_coupons now counts reserved uses
CREATE OR REPLACE FUNCTION has_active_coupons(p_business_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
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

-- PASO 4: Check the coupon again when the order is saved.
-- FOR UPDATE locks the coupon row, so simultaneous orders with the same coupon
-- are checked one after the other and the last use cannot be given twice.
-- The front reads the COUPON_* message to tell the customer what happened.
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

DROP TRIGGER IF EXISTS orders_enforce_coupon ON orders;
CREATE TRIGGER orders_enforce_coupon
    BEFORE INSERT ON orders
    FOR EACH ROW
    WHEN (NEW.coupon_code IS NOT NULL)
    EXECUTE FUNCTION enforce_order_coupon();

-- Verification: both must return the "no existe" answers, and the trigger must be listed
SELECT validate_coupon('no-existe', 'NOEXISTE') AS validate, has_active_coupons('no-existe') AS has_active;
SELECT tgname FROM pg_trigger WHERE tgname = 'orders_enforce_coupon';
