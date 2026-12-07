import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { BUSINESS_ID } from '../lib/config';
import { fetchExpensesTotal } from './useExpenses';
import {
    getBusinessDate,
    getBusinessDateStr,
    getBusinessDayRange,
    getCurrentBusinessDayStart,
    businessDayStartOf,

} from '../lib/businessDay';
import { buildTimeSeries, buildInsights, pctChange, netRevenue } from '../lib/salesStats';

const SALE_STATUSES = ['confirmed', 'printed'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const msBefore = d => new Date(d.getTime() - 1);

/* ── Date ranges per period (business days run 06:00 → 05:59 next day) ── */
function getRange(period) {
    const now = new Date();

    // Specific business date: "YYYY-MM-DD" → that day 06:00 → next day 05:59:59.999
    if (DATE_RE.test(period)) {
        const { start, end } = getBusinessDayRange(period);
        const prevStart = new Date(start); prevStart.setDate(prevStart.getDate() - 1);
        return { start, end, prevStart, prevEnd: msBefore(start) };
    }

    if (period === 'today') {
        const start     = getCurrentBusinessDayStart(now);
        const prevStart = new Date(start); prevStart.setDate(start.getDate() - 1);
        return { start, end: now, prevStart, prevEnd: msBefore(start) };
    }

    const bd = getBusinessDate(now);

    if (period === 'week') {
        const dow = bd.getDay();
        const daysFromMon = dow === 0 ? 6 : dow - 1;
        const start     = businessDayStartOf(bd.getFullYear(), bd.getMonth(), bd.getDate() - daysFromMon);
        const prevStart = new Date(start); prevStart.setDate(start.getDate() - 7);
        return { start, end: now, prevStart, prevEnd: msBefore(start) };
    }

    // month
    const start     = businessDayStartOf(bd.getFullYear(), bd.getMonth(), 1);
    const prevStart = businessDayStartOf(bd.getFullYear(), bd.getMonth() - 1, 1);
    return { start, end: now, prevStart, prevEnd: msBefore(start) };
}

/* ── Aggregate orders into metrics ── */
const SERIES_MODE = { today: 'hour', week: 'weekday', month: 'monthday' };

function aggregate(orders, previous, period, range) {
    const totalDelivery = orders.reduce((s, o) => s + Number(o.delivery_fee || 0), 0);
    const totalRevenue  = orders.reduce((s, o) => s + netRevenue(o), 0);
    const orderCount    = orders.length;
    const avgTicket     = orderCount > 0 ? totalRevenue / orderCount : 0;

    // Previous period, for the comparison in every KPI (delivery excluded)
    const prevRevenue   = previous.reduce((s, o) => s + netRevenue(o), 0);
    const prevCount     = previous.length;
    const prevAvgTicket = prevCount > 0 ? prevRevenue / prevCount : 0;

    // Products: all of them, the screen ranks by quantity or revenue
    const pMap = {};
    orders.forEach(o => {
        (o.items ?? []).forEach(item => {
            const key = item.variantName ? `${item.name} (${item.variantName})` : item.name;
            if (!pMap[key]) pMap[key] = { name: key, qty: 0, revenue: 0 };
            pMap[key].qty     += Number(item.quantity) || 1;
            pMap[key].revenue += (Number(item.price) || 0) * (Number(item.quantity) || 1);
        });
    });
    const products = Object.values(pMap);

    // Split
    const deliveryCount  = orders.filter(o => o.order_type === 'delivery').length;
    const efectivoCount  = orders.filter(o => o.payment_method === 'efectivo').length;

    const mode   = SERIES_MODE[period] ?? 'hour';
    const series = buildTimeSeries({ mode, current: orders, previous, start: range.start, prevStart: range.prevStart, now: range.end });

    return {
        totalRevenue, totalDelivery, orderCount, avgTicket, products, deliveryCount, efectivoCount,
        mode, series,
        insights: buildInsights({ mode, series, orders, products }),
        pct:          pctChange(totalRevenue, prevRevenue),
        pctOrders:    pctChange(orderCount, prevCount),
        pctAvgTicket: pctChange(avgTicket, prevAvgTicket),
        pRev: prevRevenue,
    };
}

/* ── Hook ── */
export function useVentas(period) {
    const [data, setData]   = useState(null);
    const [loading, setLoading] = useState(true);

    const fetch = useCallback(async () => {
        setLoading(true);
        const range = getRange(period);
        const { start, end, prevStart, prevEnd } = range;

        // Fecha de negocio para filtrar gastos (evita mezcla con día calendario)
        const businessDate = period === 'today'
            ? getBusinessDateStr()
            : DATE_RE.test(period) ? period : null;

        const [{ data: cur }, { data: prev }, totalExpenses] = await Promise.all([
            supabase.from('orders')
                .select('total, delivery_fee, items, order_type, payment_method, created_at')
                .eq('business_id', BUSINESS_ID).in('status', SALE_STATUSES)
                .gte('created_at', start.toISOString()).lte('created_at', end.toISOString()),
            supabase.from('orders').select('total, delivery_fee, created_at')
                .eq('business_id', BUSINESS_ID).in('status', SALE_STATUSES)
                .gte('created_at', prevStart.toISOString()).lte('created_at', prevEnd.toISOString()),
            fetchExpensesTotal(period, businessDate),
        ]);

        const agg = aggregate(cur ?? [], prev ?? [], period, range);
        setData({ ...agg, totalExpenses, netProfit: agg.totalRevenue - totalExpenses });
        setLoading(false);
    }, [period]);

    useEffect(() => { fetch(); }, [fetch]);

    return { data, loading, refetch: fetch };
}
