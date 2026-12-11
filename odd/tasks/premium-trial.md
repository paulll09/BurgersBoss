# Premium trial (Christmas theme + coupons)
Objective: 5-day trial of the paid features, toggled by the owners from the admin panel, enforced by the database.
Branch: test/fiestas-cupones (uncommitted, mixed with the theme work) · Delivery: not deployed until the SQL runs · Tests: node --test (src/lib/*.test.js)

## Specs
- S1. "pensaba en un prueba por unos días que ellos puedan activarla en el panel o descartivarla es decir el tema de navidad y lo de los cupones" — two features: `christmas` (theme + "Fiestas" section) and `coupons`; owners toggle each one from the admin panel.
- S2. "le damos una prueba de 5 dias" — trial ends 5 days after the SQL is run; after that the feature stays off until paid.
- S3. "luego si ellos quieren tenerlo siempre me deben pagar" — only the developer can mark a feature as paid or change the trial end (SQL); owners can change only on/off.
- S4. "recorda la seccion fiestas" — the "Fiestas" menu section follows the Christmas feature.
- S5. Coupons are enforced by the database: when the feature is off or the trial ended, `validate_coupon`, `has_active_coupons` and the order trigger reject coupons; an order in progress is rejected with the existing `COUPON_INVALID` flow, never broken.
- Assumption: the theme no longer depends on the Dec 1–Jan 6 dates; the owner switch decides. `?navidad=1|0` preview stays.

## Tasks
| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S2, S3 | inline (pure entitlement logic + tests) | done, RED→GREEN 7/7, suite 43/43 | uncommitted |
| T2 | S3, S5 | inline (SQL: table, column grant, coupon functions) | written, not run in Supabase; verifier: no blockers, S1–S5 pass | uncommitted |
| T3 | S1, S4 | inline (premium context, theme hook, Fiestas rail) | done, build ok, not browser-tested | uncommitted |
| T4 | S1, S2 | inline (admin page "Premium" + nav + route) | done, build ok, not browser-tested | uncommitted |

## Log
- L1 (2026-12-11, user): "tengo una duda, te acordas que cambiamos el tema a navideño y agregamos la funcion de cupones, puedo darle una prueba a los dueños para ver si quieren pagar por ella? pensaba en un prueba por unos días que ellos puedan activarla en el panel o descartivarla es decir el tema de navidad y lo de los cupones, luego si ellos quieren tenerlo siempre me deben pagar que opinas?"
- L2 (2026-12-11, user): "si quiero que ellos puedan controlarlo, le damos una prueba de 5 dias"
- L3 (2026-12-11, user): "recorda la seccion fiestas"
- L4: no commits — the branch holds the user's uncommitted theme and ventas work; committing would mix it in.
- L5: lint error 'motion' unused in SpotlightStrip.jsx already exists at HEAD (not caused here).
- L6: verifier advisory — run the SQL before deploying the frontend, otherwise the theme turns off (coupons keep working with the old functions).
- L7 (2026-12-11, user): "listo ya corri el sql en supabase" — trial clock started; frontend not deployed yet.
- L8 (2026-12-11, user): "no me gusta el " primium"prefiero novedades o algo así, y que aparezca arriba como para que el admin lo vea" — renamed to Novedades (/admin/novedades), moved right under Panel.
