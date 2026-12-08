import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeSeries, pctChange, topProductsBy, buildInsights, buildOrderList } from './salesStats.js';

const order = (y, mo, d, h, total, extra = {}) =>
    ({ created_at: new Date(y, mo, d, h, 15).toISOString(), total, delivery_fee: 0, ...extra });

test('hour series: union of current and previous hours, ordered across midnight, delivery excluded', () => {
    const start     = new Date(2026, 11, 7, 6);
    const prevStart = new Date(2026, 11, 6, 6);
    const series = buildTimeSeries({
        mode: 'hour', start, prevStart,
        current:  [order(2026, 11, 7, 21, 5000, { delivery_fee: 1000 }), order(2026, 11, 8, 1, 3000)],
        previous: [order(2026, 11, 6, 22, 2000)],
    });
    assert.deepEqual(series.map(b => [b.label, b.revenue, b.count, b.prevRevenue]), [
        ['21:00', 4000, 1, 0],
        ['22:00', 0, 0, 2000],
        ['1:00', 3000, 1, 0],
    ]);
});

test('week series: Monday to Sunday, previous week aligned by weekday, future days flagged', () => {
    const start     = new Date(2026, 11, 7, 6);   // Monday 7 Dec
    const prevStart = new Date(2026, 10, 30, 6);  // Monday 30 Nov
    const now       = new Date(2026, 11, 8, 23);  // Tuesday night
    const series = buildTimeSeries({
        mode: 'weekday', start, prevStart, now,
        current:  [order(2026, 11, 9, 1, 3000)],  // 01:00 Wednesday = Tuesday business day
        previous: [order(2026, 11, 1, 21, 2500)], // previous Tuesday
    });
    assert.equal(series.length, 7);
    assert.equal(series[0].label, 'Lun 7');
    assert.equal(series[6].label, 'Dom 13');
    assert.deepEqual([series[1].revenue, series[1].prevRevenue], [3000, 2500]);
    assert.deepEqual(series.map(b => b.future), [false, false, true, true, true, true, true]);
});

test('month series: day 1 to today, previous month aligned by day number', () => {
    const start     = new Date(2026, 11, 1, 6);
    const prevStart = new Date(2026, 10, 1, 6);
    const now       = new Date(2026, 11, 3, 12);
    const series = buildTimeSeries({
        mode: 'monthday', start, prevStart, now,
        current:  [order(2026, 11, 2, 20, 1000)],
        previous: [order(2026, 10, 2, 20, 700), order(2026, 10, 20, 20, 9999)],
    });
    assert.deepEqual(series.map(b => [b.label, b.revenue, b.prevRevenue]), [['1', 0, 0], ['2', 1000, 700], ['3', 0, 0]]);
});

test('pctChange: null without a previous value, signed percentage otherwise', () => {
    assert.equal(pctChange(100, 0), null);
    assert.equal(pctChange(150, 100), 50);
    assert.equal(pctChange(50, 100), -50);
});

test('top products can be ranked by quantity or by revenue', () => {
    const products = [
        { name: 'Simple', qty: 10, revenue: 50000 },
        { name: 'Doble',  qty: 4,  revenue: 60000 },
        { name: 'Papas',  qty: 7,  revenue: 14000 },
    ];
    assert.deepEqual(topProductsBy(products, 'qty', 2).map(p => p.name), ['Simple', 'Papas']);
    assert.deepEqual(topProductsBy(products, 'revenue', 2).map(p => p.name), ['Doble', 'Simple']);
});

test('insights: best day, peak hour and star product; empty data gives nothing', () => {
    const insights = buildInsights({
        mode: 'weekday',
        series: [{ label: 'Lun 7', revenue: 1000 }, { label: 'Sáb 12', revenue: 9000 }],
        orders: [order(2026, 11, 12, 21, 6000), order(2026, 11, 12, 21, 3000), order(2026, 11, 7, 20, 1000)],
        products: [{ name: 'Doble', qty: 2, revenue: 8000 }, { name: 'Simple', qty: 5, revenue: 2000 }],
    });
    assert.deepEqual(insights, [
        { label: 'Mejor día', value: 'Sáb 12', detail: 9000 },
        { label: 'Hora pico', value: '21 a 22 hs', detail: 9000 },
        { label: 'Producto estrella', value: 'Doble', detail: 8000 },
    ]);
    assert.deepEqual(buildInsights({ mode: 'hour', series: [], orders: [], products: [] }), []);
});

test('order list: newest first, net excludes delivery, totals match net revenue', () => {
    const list = buildOrderList([
        order(2026, 11, 7, 20, 10000, { id: 'a', order_number: 1, customer_name: 'Ana', delivery_fee: 1500, order_type: 'delivery', payment_method: 'efectivo', items: [{ name: 'Boss', quantity: 2, price: 4250 }] }),
        order(2026, 11, 7, 22, 6000,  { id: 'b', order_number: 2, customer_name: 'Beto', order_type: 'takeaway', payment_method: 'transferencia' }),
    ]);
    assert.deepEqual(list.rows.map(r => r.id), ['b', 'a']);
    assert.equal(list.rows[1].net, 8500);
    assert.equal(list.rows[1].deliveryFee, 1500);
    assert.deepEqual(list.rows[1].items, [{ name: 'Boss', quantity: 2, price: 4250 }]);
    assert.deepEqual(list.rows[0].items, []);
    assert.equal(list.total, 14500);
    assert.equal(list.count, 2);
});

test('order list: empty input', () => {
    assert.deepEqual(buildOrderList([]), { rows: [], total: 0, count: 0 });
});
