/* Discount coupon helpers (pure, no Supabase).
   The coupon object is the JSON returned by the validate_coupon() RPC:
   { valid, reason?, code, discount_type: 'percent' | 'fixed', discount_value, min_order } */

import { getBusinessDayRange } from './businessDay.js';

const REASON_MESSAGES = {
    invalid:   'Cupón inválido',
    expired:   'Cupón vencido',
    exhausted: 'Cupón agotado',
};

export function normalizeCouponCode(raw) {
    return String(raw ?? '').replace(/\s+/g, '').toUpperCase();
}

export function couponErrorMessage(reason) {
    return REASON_MESSAGES[reason] ?? REASON_MESSAGES.invalid;
}

const formatPesos = n => `$${Number(n).toLocaleString('es-AR')}`;

/* Discount over the products subtotal (delivery is never discounted).
   Returns { discount, error } — discount is whole pesos, 0 when not applicable. */
export function computeCouponDiscount(coupon, subtotal) {
    if (!coupon) return { discount: 0, error: null };
    if (!coupon.valid) return { discount: 0, error: couponErrorMessage(coupon.reason) };

    const minOrder = Number(coupon.min_order) || 0;
    if (minOrder > 0 && subtotal < minOrder) {
        return { discount: 0, error: `Monto mínimo ${formatPesos(minOrder)}` };
    }

    const value = Number(coupon.discount_value) || 0;
    const raw = coupon.discount_type === 'percent'
        ? Math.round(subtotal * value / 100)
        : value;

    return { discount: Math.max(0, Math.min(raw, subtotal)), error: null };
}

/* Short human label: "10%" or "$2.000". */
export function couponValueLabel(coupon) {
    if (!coupon) return '';
    return coupon.discount_type === 'percent'
        ? `${Number(coupon.discount_value)}%`
        : formatPesos(coupon.discount_value);
}

const CODE_RE = /^[A-Z0-9-]+$/;

const blank = v => v === undefined || v === null || String(v).trim() === '';

/* Admin form → insert payload for the coupons table.
   form: { code, discount_type, discount_value, min_order, max_uses, expires_on: 'YYYY-MM-DD' | '' }
   Returns { payload, error } — exactly one of them is null. */
export function buildCouponPayload(form) {
    const fail = error => ({ payload: null, error });

    const code = normalizeCouponCode(form.code);
    if (code.length < 3 || code.length > 30) return fail('El código debe tener entre 3 y 30 caracteres');
    if (!CODE_RE.test(code)) return fail('El código solo puede tener letras, números y guiones');

    const isPercent = form.discount_type === 'percent';
    const value = Number(form.discount_value);
    if (isPercent && !(value >= 1 && value <= 100)) return fail('El porcentaje debe estar entre 1 y 100');
    if (!isPercent && !(value > 0)) return fail('El monto debe ser mayor a 0');

    let minOrder = null;
    if (!blank(form.min_order)) {
        minOrder = Number(form.min_order);
        if (!(minOrder > 0)) return fail('El monto mínimo debe ser mayor a 0');
    }

    let maxUses = null;
    if (!blank(form.max_uses)) {
        maxUses = Number(form.max_uses);
        if (!Number.isInteger(maxUses) || maxUses <= 0) return fail('El límite de usos debe ser un número entero mayor a 0');
    }

    // Valid through the whole business day of the chosen date (until 05:59:59 next morning)
    const expiresAt = blank(form.expires_on) ? null : getBusinessDayRange(form.expires_on).end.toISOString();

    return {
        payload: {
            code,
            discount_type:  isPercent ? 'percent' : 'fixed',
            discount_value: value,
            min_order:      minOrder,
            max_uses:       maxUses,
            expires_at:     expiresAt,
            active:         true,
        },
        error: null,
    };
}

/* A coupon use is taken by confirmed/printed orders and by pending orders that
   have not expired yet (pending orders expire after 90 min if nobody confirms them).
   Must match the predicate in supabase_coupons_enforce.sql. */
function reservesUse(order, now) {
    if (order.status === 'confirmed' || order.status === 'printed') return true;
    if (order.status !== 'pending') return false;
    return order.expires_at == null || new Date(order.expires_at) > now;
}

/** Rows: { coupon_code, discount_amount, status, expires_at } → { CODE: { uses, pending, discounted } } */
export function aggregateCouponUsage(rows, now = new Date()) {
    const stats = {};
    for (const o of rows ?? []) {
        if (!o.coupon_code || !reservesUse(o, now)) continue;
        const s = stats[o.coupon_code] ??= { uses: 0, pending: 0, discounted: 0 };
        s.uses++;
        if (o.status === 'pending') s.pending++;
        else s.discounted += Number(o.discount_amount) || 0;
    }
    return stats;
}

/** Reason when the database rejected an order because of its coupon, else null. */
export function couponRejectionReason(error) {
    const match = /COUPON_(INVALID|EXPIRED|EXHAUSTED)/.exec(error?.message ?? '');
    return match ? match[1].toLowerCase() : null;
}
