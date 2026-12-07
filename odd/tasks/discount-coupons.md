# Discount coupons
Objective: admin-managed discount coupons (percent and fixed amount) applied in the web cart.
Branch: feat/discount-coupons (from main) · Delivery: single PR, not deployed until client approves · Tests: node --test (src/lib/*.test.js)

## Specs
- S1. Coupon types: "los dos, porcentaje y monto fijo". Percent 1–100; fixed amount > 0, capped at the products subtotal.
- S2. Cart: field "¿Tenés un cupón?" + Aplicar; shows the discount in the total or a clear error ("Cupón vencido", "Cupón inválido", "Monto mínimo $X").
- S3. Coupon code and discount appear in the WhatsApp message and the printed ticket.
- S4. Admin "Cupones" screen: create code (e.g. `FIESTAS10`) with discount, expiry, optional minimum order, optional max uses; activate/deactivate; see uses and total discounted, counting only confirmed/printed orders.
- S5. Database: `coupons` table readable/writable only by admin; `validate_coupon` function validates one code without exposing the list; `orders.coupon_code` and `orders.discount_amount`.
- S6. Stored `orders.total` is already net of the discount, so Cierre de Caja and Ventas stay exact. Discount applies to products only, never to delivery.
- S7. No per-person limit (no customer accounts); only a global max uses.
- Assumption: discount is computed in the browser (same trust model as prices today); staff sees code and discount before confirming.

## Tasks
| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S5 | inline | done (SQL file; not run yet) | this commit |
| T2 | S1, S6 | inline (pure discount logic + tests) | done, RED→GREEN 24/24 | this commit |
| T3 | S2, S3, S6 | inline (cart + WhatsApp) | done, build ok, not browser-tested | this commit |
| T4 | S3 | inline (ticket + admin order card) | done, build ok, not browser-tested | this commit |
| T5 | S4 | inline (admin screen + route + dashboard card) | done, build ok, not browser-tested | this commit |

## Log
- L1 (2026-12-07, user): "la unica que me gusto fue la de cupones de descuento, como lo aplicamos"
- L2 (2026-12-07, user): "dale, los dos, porcentaje y monto fijo"
- L3: Web cart total excludes delivery; delivery_fee is added to orders.total when staff confirms (useOrders.js:95). Ticket derives subtotal = total - delivery_fee.
- L4: Coupon fields are only sent on the order insert when a discount applies, so plain orders keep working even if the SQL was not run. printTicket escapes coupon_code (it comes from the public insert). Expiry date = end of that business day (05:59:59 next morning).
- L5: Pending: run supabase_coupons_setup.sql, browser test (create coupon, apply in cart, confirm order, check ticket and usage stats). Not deployed: waiting for client approval.
- L6 (2026-12-07, user): "la card para ingresar el cupon se pone debajo y si el cliente no hace scroll no lo encuentra... cuando no hay cupones activos no deberería ocultarse para el usuario?" → "dale, implementalo así"
- L7: Coupon field moved right after the products, collapsed to one "¿Tenés un cupón? Agregar" line, hidden when has_active_coupons() is false (fails closed). New SQL: supabase_coupons_visibility.sql (must be run). Browser test of the coupon flow passed (user, 2026-12-07).
