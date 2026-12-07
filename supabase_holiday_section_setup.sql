-- ============================================================
-- HOLIDAY SECTION SETUP — sección "Fiestas" en el menú
-- Ejecutar en Supabase Dashboard > SQL Editor
-- ANTES de deployar el código que usa is_holiday.
-- Aditivo: los productos existentes quedan en false y no cambia nada visible.
-- ============================================================

ALTER TABLE products
    ADD COLUMN IF NOT EXISTS is_holiday BOOLEAN NOT NULL DEFAULT false;

-- Verificación: debe devolver una fila con is_holiday | boolean | false
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'products' AND column_name = 'is_holiday';
