-- NOTE: supabase_coupons_enforce.sql replaces the coupon functions in this file.
-- If you re-run this file, run supabase_coupons_enforce.sql again afterwards.

-- Coupon field visibility
-- Run once in the Supabase SQL editor, after supabase_coupons_setup.sql.
-- has_active_coupons() tells the public cart whether to show the coupon field.
-- It returns only true/false and never exposes any coupon code.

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
          AND (
              c.max_uses IS NULL
              OR c.max_uses > (
                  SELECT count(*)
                  FROM orders o
                  WHERE o.business_id::text = p_business_id
                    AND o.coupon_code = c.code
                    AND o.status IN ('confirmed', 'printed')
              )
          )
    );
$$;

REVOKE ALL ON FUNCTION has_active_coupons(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION has_active_coupons(TEXT) TO anon, authenticated;

-- Verification: must return false for a business that does not exist
SELECT has_active_coupons('no-existe');
