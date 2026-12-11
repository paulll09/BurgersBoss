import { test } from 'node:test';
import assert from 'node:assert/strict';
import { premiumStatus, isPremiumActive, PREMIUM_FEATURES } from './premium.js';

const NOW = new Date('2026-12-11T12:00:00Z');
const row = (over = {}) => ({ enabled: true, paid: false, trial_ends_at: '2026-12-16T12:00:00Z', ...over });

test('features: christmas and coupons', () => {
    assert.deepEqual(PREMIUM_FEATURES, ['christmas', 'coupons']);
});

test('trial running: active, with days left rounded up', () => {
    assert.deepEqual(premiumStatus(row(), NOW), { state: 'trial', active: true, daysLeft: 5 });
    assert.equal(premiumStatus(row({ trial_ends_at: '2026-12-11T13:00:00Z' }), NOW).daysLeft, 1);
});

test('trial running but switched off by the owner: inactive', () => {
    assert.deepEqual(premiumStatus(row({ enabled: false }), NOW), { state: 'trial', active: false, daysLeft: 5 });
});

test('trial ended: inactive even when switched on', () => {
    assert.deepEqual(premiumStatus(row({ trial_ends_at: '2026-12-11T12:00:00Z' }), NOW), { state: 'expired', active: false, daysLeft: 0 });
});

test('paid: follows the switch, trial date ignored', () => {
    assert.deepEqual(premiumStatus(row({ paid: true, trial_ends_at: null }), NOW), { state: 'paid', active: true, daysLeft: null });
    assert.equal(premiumStatus(row({ paid: true, enabled: false, trial_ends_at: '2020-01-01' }), NOW).active, false);
});

test('missing row or no trial date: locked', () => {
    assert.deepEqual(premiumStatus(undefined, NOW), { state: 'locked', active: false, daysLeft: null });
    assert.deepEqual(premiumStatus(row({ trial_ends_at: null }), NOW), { state: 'locked', active: false, daysLeft: null });
});

test('isPremiumActive reads one feature from the rows map', () => {
    const rows = { christmas: row(), coupons: row({ enabled: false }) };
    assert.equal(isPremiumActive(rows, 'christmas', NOW), true);
    assert.equal(isPremiumActive(rows, 'coupons', NOW), false);
    assert.equal(isPremiumActive({}, 'christmas', NOW), false);
});
