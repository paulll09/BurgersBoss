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
    businessHourOrder,
} from '../lib/businessDay';

const SALE_STATUSES = ['confirmed', 'printed'];
const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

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
function aggregate(orders, period) {
    const totalDelivery = orders.reduce((s, o) => s + Number(o.delivery_fee || 0), 0);
    const totalRevenue  = orders.reduce((s, o) => s + Number(o.total) - Number(o.delivery_fee || 0), 0);
    const orderCount    = orders.length;
    const avgTicket     = orderCount > 0 ? totalRevenue / orderCount : 0;

    // Top products
    const pMap = {};
    orders.forEach(o => {
        (o.items ?? []).forEach(item => {
            const key = item.variantName ? `${item.name} (${item.variantName})` : item.name;
            if (!pMap[key]) pMap[key] = { name: key, qty: 0, revenue: 0 };
            pMap[key].qty     += Number(item.quantity) || 1;
            pMap[key].revenue += (Number(item.price) || 0) * (Number(item.quantity) || 1);
        });
    });
    const topProducts = Object.values(pMap).sort((a, b) => b.qty - a.qty).slice(0, 8);

    // Split
    const deliveryCount  = orders.filter(o => o.order_type === 'delivery').length;
    const efectivoCount  = orders.filter(o => o.payment_method === 'efectivo').length;

    // By time
    let byTime = [];

    if (period === 'today' || DATE_RE.test(period)) {
        const hMap = {};
        orders.forEach(o => {
            const h = new Date(o.created_at).getHours();
            if (!hMap[h]) hMap[h] = { label: `${h}:00`, revenue: 0, count: 0 };
            hMap[h].revenue += Number(o.total) - Number(o.delivery_fee || 0);
            hMap[h].count++;
        });
        byTime = Object.values(hMap).sort((a, b) => businessHourOrder(parseInt(a.label)) - businessHourOrder(parseInt(b.label)));
    } else if (period === 'week') {
        const dMap = {};
        for (let i = 6; i >= 0; i--) {
            const d = getBusinessDate(); d.setDate(d.getDate() - i);
            const key = d.toDateString();
            dMap[key] = { label: `${DAY_NAMES[d.getDay()]} ${d.getDate()}`, revenue: 0, count: 0 };
        }
        orders.forEach(o => {
            const key = getBusinessDate(new Date(o.created_at)).toDateString();
            if (dMap[key]) { dMap[key].revenue += Number(o.total) - Number(o.delivery_fee || 0); dMap[key].count++; }
        });
        byTime = Object.values(dMap);
    } else {
        const bd      = getBusinessDate();
        const today   = bd.getDate();
        const daysInM = new Date(bd.getFullYear(), bd.getMonth() + 1, 0).getDate();
        const dMap    = {};
        for (let d = 1; d <= Math.min(today, daysInM); d++) {
            dMap[d] = { label: String(d), revenue: 0, count: 0 };
        }
        orders.forEach(o => {
            const d = getBusinessDate(new Date(o.created_at)).getDate();
            if (dMap[d]) { dMap[d].revenue += Number(o.total) - Number(o.delivery_fee || 0); dMap[d].count++; }
        });
        byTime = Object.values(dMap);
    }

    return { totalRevenue, totalDelivery, orderCount, avgTicket, topProducts, deliveryCount, efectivoCount, byTime };
}

/* ── Hook ── */
export function useVentas(period) {
    const [data, setData]   = useState(null);
    const [loading, setLoading] = useState(true);

    const fetch = useCallback(async () => {
        setLoading(true);
        const { start, end, prevStart, prevEnd } = getRange(period);

        // Fecha de negocio para filtrar gastos (evita mezcla con día calendario)
        const businessDate = period === 'today'
            ? getBusinessDateStr()
            : DATE_RE.test(period) ? period : null;

        const [{ data: cur }, { data: prev }, totalExpenses] = await Promise.all([
            supabase.from('orders')
                .select('total, delivery_fee, items, order_type, payment_method, created_at')
                .eq('business_id', BUSINESS_ID).in('status', SALE_STATUSES)
                .gte('created_at', start.toISOString()).lte('created_at', end.toISOString()),
            supabase.from('orders').select('total, delivery_fee')
                .eq('business_id', BUSINESS_ID).in('status', SALE_STATUSES)
                .gte('created_at', prevStart.toISOString()).lte('created_at', prevEnd.toISOString()),
            fetchExpensesTotal(period, businessDate),
        ]);

        const agg  = aggregate(cur ?? [], period);
        // Comparación vs período anterior también excluye delivery
        const pRev = (prev ?? []).reduce((s, o) => s + Number(o.total) - Number(o.delivery_fee || 0), 0);
        const pct  = pRev > 0 ? ((agg.totalRevenue - pRev) / pRev) * 100 : null;

        setData({ ...agg, pct, pRev, totalExpenses, netProfit: agg.totalRevenue - totalExpenses });
        setLoading(false);
    }, [period]);

    useEffect(() => { fetch(); }, [fetch]);

    return { data, loading, refetch: fetch };
}
