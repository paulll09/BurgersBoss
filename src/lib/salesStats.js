/* Pure sales calculations for the Ventas screen: time series with the previous
   period aligned bucket by bucket, period-over-period change, rankings and the
   one-line insights. No I/O, timezone-independent (uses local time like the app). */
import { getBusinessDate, businessHourOrder } from './businessDay.js';

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DAY_MS = 24 * 60 * 60 * 1000;

/** Product revenue of an order: delivery is not a sale. */
export const netRevenue = (o) => Number(o.total) - Number(o.delivery_fee || 0);

const daysBetween = (from, to) => Math.round((getBusinessDate(to) - getBusinessDate(from)) / DAY_MS);

/* Bucket key of an order. hour → clock hour; weekday → days since the range
   start (0 = Monday); monthday → business day of the month. */
function bucketKey(order, mode, rangeStart) {
    const at = new Date(order.created_at);
    if (mode === 'hour')    return at.getHours();
    if (mode === 'weekday') return daysBetween(rangeStart, at);
    return getBusinessDate(at).getDate();
}

function sumByKey(orders, mode, rangeStart) {
    const map = new Map();
    for (const o of orders ?? []) {
        const key = bucketKey(o, mode, rangeStart);
        const b = map.get(key) ?? { revenue: 0, count: 0 };
        b.revenue += netRevenue(o);
        b.count++;
        map.set(key, b);
    }
    return map;
}

function bucketKeys(mode, cur, prev, start, now) {
    if (mode === 'hour') {
        return [...new Set([...cur.keys(), ...prev.keys()])]
            .sort((a, b) => businessHourOrder(a) - businessHourOrder(b));
    }
    if (mode === 'weekday') return [0, 1, 2, 3, 4, 5, 6];
    const lastDay = getBusinessDate(now).getDate();
    return Array.from({ length: lastDay }, (_, i) => i + 1);
}

function bucketLabel(mode, key, start) {
    if (mode === 'hour') return `${key}:00`;
    if (mode === 'weekday') {
        const d = getBusinessDate(start);
        d.setDate(d.getDate() + key);
        return `${DAY_NAMES[d.getDay()]} ${d.getDate()}`;
    }
    return String(key);
}

/**
 * [{ key, label, revenue, count, prevRevenue, prevCount, future }]
 * mode: 'hour' (one business day) | 'weekday' (Monday→Sunday) | 'monthday' (1→today)
 */
export function buildTimeSeries({ mode, current, previous, start, prevStart, now = new Date() }) {
    const cur  = sumByKey(current, mode, start);
    const prev = sumByKey(previous, mode, prevStart);
    const todayIndex = mode === 'weekday' ? daysBetween(start, now) : Infinity;

    return bucketKeys(mode, cur, prev, start, now).map(key => ({
        key,
        label:       bucketLabel(mode, key, start),
        revenue:     cur.get(key)?.revenue ?? 0,
        count:       cur.get(key)?.count ?? 0,
        prevRevenue: prev.get(key)?.revenue ?? 0,
        prevCount:   prev.get(key)?.count ?? 0,
        future:      key > todayIndex,
    }));
}

/** Percentage change, or null when there is nothing to compare against. */
export function pctChange(current, previous) {
    if (!previous) return null;
    return ((current - previous) / previous) * 100;
}

/** Top n products ranked by 'qty' or 'revenue'. */
export function topProductsBy(products, by, n = 8) {
    return [...(products ?? [])].sort((a, b) => b[by] - a[by]).slice(0, n);
}

const maxBy = (items, value) =>
    items.reduce((best, item) => (value(item) > (best ? value(best) : 0) ? item : best), null);

/** Up to three one-line highlights; buckets or products without sales are skipped. */
export function buildInsights({ mode, series, orders, products }) {
    const insights = [];

    if (mode !== 'hour') {
        const best = maxBy(series ?? [], b => b.revenue);
        if (best) insights.push({ label: 'Mejor día', value: best.label, detail: best.revenue });
    }

    const byHour = sumByKey(orders, 'hour');
    const peak = maxBy([...byHour.entries()], ([, b]) => b.revenue);
    if (peak) {
        const [h, b] = peak;
        insights.push({ label: 'Hora pico', value: `${h} a ${(h + 1) % 24} hs`, detail: b.revenue });
    }

    const star = maxBy(products ?? [], p => p.revenue);
    if (star) insights.push({ label: 'Producto estrella', value: star.name, detail: star.revenue });

    return insights;
}

/* Per-order rows for a single day, newest first. `net` excludes delivery so the
   list total always matches the revenue KPI. */
export function buildOrderList(orders) {
    const rows = orders
        .map(o => ({
            id:            o.id,
            orderNumber:   o.order_number,
            customerName:  o.customer_name,
            createdAt:     o.created_at,
            orderType:     o.order_type,
            paymentMethod: o.payment_method,
            deliveryFee:   Number(o.delivery_fee || 0),
            net:           netRevenue(o),
            items:         o.items ?? [],
        }))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { rows, total: rows.reduce((s, r) => s + r.net, 0), count: rows.length };
}
