import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    getBusinessDateStr,
    getBusinessDayRange,
    getCurrentBusinessDayStart,
    businessHourOrder,
} from './businessDay.js';

const at = (y, mo, d, h, mi = 0, s = 0, ms = 0) => new Date(y, mo - 1, d, h, mi, s, ms);

test('shift opening evening belongs to that day', () => {
    assert.equal(getBusinessDateStr(at(2026, 12, 5, 20, 30)), '2026-12-05');
    assert.equal(getBusinessDateStr(at(2026, 12, 5, 23, 59)), '2026-12-05');
});

test('after midnight still belongs to previous business day', () => {
    assert.equal(getBusinessDateStr(at(2026, 12, 6, 0, 0)), '2026-12-05');
    assert.equal(getBusinessDateStr(at(2026, 12, 6, 1, 30)), '2026-12-05');
    assert.equal(getBusinessDateStr(at(2026, 12, 6, 5, 59, 59)), '2026-12-05');
});

test('cutoff at 06:00 starts a new business day', () => {
    assert.equal(getBusinessDateStr(at(2026, 12, 6, 6, 0)), '2026-12-06');
});

test('crosses month and year boundaries', () => {
    assert.equal(getBusinessDateStr(at(2027, 1, 1, 2, 0)), '2026-12-31');
    assert.equal(getBusinessDateStr(at(2026, 12, 1, 3, 0)), '2026-11-30');
});

test('range covers 06:00 to next day 05:59:59.999', () => {
    const { start, end } = getBusinessDayRange('2026-12-05');
    assert.equal(start.getTime(), at(2026, 12, 5, 6).getTime());
    assert.equal(end.getTime(), at(2026, 12, 6, 5, 59, 59, 999).getTime());
});

test('range includes the whole 20:30 → 02:00 shift', () => {
    const { start, end } = getBusinessDayRange('2026-12-05');
    for (const t of [at(2026, 12, 5, 20, 30), at(2026, 12, 6, 0, 0), at(2026, 12, 6, 2, 0)]) {
        assert.ok(t >= start && t <= end, t.toString());
    }
});

test('range rejects malformed date', () => {
    assert.throws(() => getBusinessDayRange('05/12/2026'));
});

test('current business day start at 01:30 is previous day 06:00', () => {
    assert.equal(getCurrentBusinessDayStart(at(2026, 12, 6, 1, 30)).getTime(), at(2026, 12, 5, 6).getTime());
    assert.equal(getCurrentBusinessDayStart(at(2026, 12, 6, 21, 0)).getTime(), at(2026, 12, 6, 6).getTime());
});

test('hour order puts post-midnight hours after the evening', () => {
    const sorted = [0, 1, 20, 21, 23].sort((a, b) => businessHourOrder(a) - businessHourOrder(b));
    assert.deepEqual(sorted, [20, 21, 23, 0, 1]);
});
