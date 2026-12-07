import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCouponCode, computeCouponDiscount, couponErrorMessage } from './coupon.js';

const percent = (value, extra = {}) => ({ valid: true, code: 'FIESTAS10', discount_type: 'percent', discount_value: value, min_order: null, ...extra });
const fixed   = (value, extra = {}) => ({ valid: true, code: 'MENOS2000', discount_type: 'fixed',   discount_value: value, min_order: null, ...extra });

test('normalizes code: trims, uppercases, drops inner spaces', () => {
    assert.equal(normalizeCouponCode('  fiestas 10 '), 'FIESTAS10');
    assert.equal(normalizeCouponCode(''), '');
    assert.equal(normalizeCouponCode(null), '');
});

test('percent discount is rounded to whole pesos', () => {
    assert.deepEqual(computeCouponDiscount(percent(10), 15000), { discount: 1500, error: null });
    assert.deepEqual(computeCouponDiscount(percent(15), 9999), { discount: 1500, error: null });
});

test('percent 100 discounts the full subtotal', () => {
    assert.equal(computeCouponDiscount(percent(100), 8000).discount, 8000);
});

test('fixed discount subtracts the amount', () => {
    assert.deepEqual(computeCouponDiscount(fixed(2000), 15000), { discount: 2000, error: null });
});

test('fixed discount never exceeds the subtotal', () => {
    assert.equal(computeCouponDiscount(fixed(2000), 1500).discount, 1500);
});

test('minimum order not reached returns error with the amount', () => {
    const r = computeCouponDiscount(percent(10, { min_order: 20000 }), 15000);
    assert.equal(r.discount, 0);
    assert.equal(r.error, 'Monto mínimo $20.000');
});

test('minimum order exactly reached applies the discount', () => {
    assert.equal(computeCouponDiscount(fixed(1000, { min_order: 15000 }), 15000).discount, 1000);
});

test('invalid coupon gives zero discount', () => {
    assert.deepEqual(computeCouponDiscount({ valid: false, reason: 'expired' }, 15000), { discount: 0, error: 'Cupón vencido' });
    assert.equal(computeCouponDiscount(null, 15000).discount, 0);
});

test('error messages per reason', () => {
    assert.equal(couponErrorMessage('invalid'), 'Cupón inválido');
    assert.equal(couponErrorMessage('expired'), 'Cupón vencido');
    assert.equal(couponErrorMessage('exhausted'), 'Cupón agotado');
    assert.equal(couponErrorMessage('whatever'), 'Cupón inválido');
});

import { buildCouponPayload } from './coupon.js';
import { getBusinessDayRange } from './businessDay.js';

const form = (over = {}) => ({ code: 'fiestas10', discount_type: 'percent', discount_value: '10', min_order: '', max_uses: '', expires_on: '', ...over });

test('builds payload with normalized code and numbers', () => {
    const { payload, error } = buildCouponPayload(form({ min_order: '15000', max_uses: '50' }));
    assert.equal(error, null);
    assert.deepEqual(payload, {
        code: 'FIESTAS10', discount_type: 'percent', discount_value: 10,
        min_order: 15000, max_uses: 50, expires_at: null, active: true,
    });
});

test('empty optional fields become null', () => {
    const { payload } = buildCouponPayload(form({ discount_type: 'fixed', discount_value: '2000' }));
    assert.equal(payload.min_order, null);
    assert.equal(payload.max_uses, null);
    assert.equal(payload.expires_at, null);
});

test('expiry date covers the whole business day (until 05:59:59 next day)', () => {
    const { payload } = buildCouponPayload(form({ expires_on: '2026-12-31' }));
    assert.equal(payload.expires_at, getBusinessDayRange('2026-12-31').end.toISOString());
});

test('rejects bad codes', () => {
    assert.equal(buildCouponPayload(form({ code: 'ab' })).error, 'El código debe tener entre 3 y 30 caracteres');
    assert.equal(buildCouponPayload(form({ code: 'FIESTA$' })).error, 'El código solo puede tener letras, números y guiones');
});

test('rejects out-of-range discount values', () => {
    assert.equal(buildCouponPayload(form({ discount_value: '0' })).error, 'El porcentaje debe estar entre 1 y 100');
    assert.equal(buildCouponPayload(form({ discount_value: '101' })).error, 'El porcentaje debe estar entre 1 y 100');
    assert.equal(buildCouponPayload(form({ discount_type: 'fixed', discount_value: '0' })).error, 'El monto debe ser mayor a 0');
});

test('rejects invalid optional limits', () => {
    assert.equal(buildCouponPayload(form({ min_order: '-5' })).error, 'El monto mínimo debe ser mayor a 0');
    assert.equal(buildCouponPayload(form({ max_uses: '2.5' })).error, 'El límite de usos debe ser un número entero mayor a 0');
});
