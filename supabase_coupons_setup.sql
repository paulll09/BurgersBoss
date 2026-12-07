-- NOTE: supabase_coupons_enforce.sql replaces the coupon functions in this file.
-- If you re-run this file, run supabase_coupons_enforce.sql again afterwards.

-- ============================================================
-- COUPONS SETUP — cupones de descuento (porcentaje y monto fijo)
-- Ejecutar en Supabase Dashboard > SQL Editor
-- ANTES de deployar el código que usa cupones.
-- Aditivo: no modifica datos existentes.
-- ============================================================

-- PASO 1: Tabla de cupones (sin lectura pública)
CREATE TABLE IF NOT EXISTS coupons (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id    TEXT NOT NULL,
    code           TEXT NOT NULL CHECK (code = upper(code) AND length(code) BETWEEN 3 AND 30),
    discount_type  TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    discount_value NUMERIC NOT NULL CHECK (discount_value > 0),
    min_order      NUMERIC CHECK (min_order IS NULL OR min_order > 0),
    max_uses       INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
    expires_at     TIMESTAMPTZ,
    active         BOOLEAN NOT NULL DEFAULT true,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (business_id, code),
    CHECK (discount_type <> 'percent' OR discount_value <= 100)
);

ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "coupons_admin" ON coupons;
-- Mismo criterio que products_write_admin. No hay política de lectura pública:
-- los clientes validan un código puntual con validate_coupon().
CREATE POLICY "coupons_admin" ON coupons
    FOR ALL
    USING (
        auth.uid() IS NOT NULL
        AND (
            (auth.jwt() -> 'user_metadata' ->> 'business_id') IS NULL
            OR business_id = (auth.jwt() -> 'user_metadata' ->> 'business_id')
        )
    )
    WITH CHECK (
        auth.uid() IS NOT NULL
        AND (
            (auth.jwt() -> 'user_metadata' ->> 'business_id') IS NULL
            OR business_id = (auth.jwt() -> 'user_metadata' ->> 'business_id')
        )
    );

-- PASO 2: Columnas en orders
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS coupon_code     TEXT,
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC NOT NULL DEFAULT 0;

-- PASO 3: Validación de un código (sin exponer la lista de cupones)
-- Devuelve { valid, reason?, code, discount_type, discount_value, min_order }.
-- El monto del descuento lo calcula el front con estos datos.
CREATE OR REPLACE FUNCTION validate_coupon(p_business_id TEXT, p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    c    coupons%ROWTYPE;
    used INTEGER;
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

    IF c.max_uses IS NOT NULL THEN
        SELECT count(*) INTO used
        FROM orders
        WHERE business_id::text = p_business_id
          AND coupon_code = c.code
          AND status IN ('confirmed', 'printed');
        IF used >= c.max_uses THEN
            RETURN jsonb_build_object('valid', false, 'reason', 'exhausted');
        END IF;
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

-- Verificación: debe devolver {"valid": false, "reason": "invalid"}
SELECT validate_coupon('no-existe', 'NOEXISTE');
