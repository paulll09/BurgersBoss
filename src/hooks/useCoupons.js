import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { BUSINESS_ID } from '../lib/config';
import { aggregateCouponUsage } from '../lib/coupon';

/* Statuses that can hold a coupon use; aggregateCouponUsage drops expired pending ones. */
const USE_STATUSES = ['pending', 'confirmed', 'printed'];

/* Admin coupons + usage stats (confirmed/printed orders plus unexpired pending ones). */
export function useCoupons() {
    const [coupons, setCoupons] = useState([]);
    const [usage, setUsage]     = useState({});   // { CODE: { uses, pending, discounted } }
    const [loading, setLoading] = useState(true);

    const fetch = useCallback(async () => {
        setLoading(true);
        const [{ data: couponRows }, { data: orderRows }] = await Promise.all([
            supabase.from('coupons').select('*')
                .eq('business_id', BUSINESS_ID)
                .order('created_at', { ascending: false }),
            supabase.from('orders').select('coupon_code, discount_amount, status, expires_at')
                .eq('business_id', BUSINESS_ID)
                .in('status', USE_STATUSES)
                .not('coupon_code', 'is', null),
        ]);

        setCoupons(couponRows ?? []);
        setUsage(aggregateCouponUsage(orderRows));
        setLoading(false);
    }, []);

    useEffect(() => { fetch(); }, [fetch]);

    const createCoupon = async (coupon) => {
        const { data, error } = await supabase
            .from('coupons')
            .insert({ ...coupon, business_id: BUSINESS_ID })
            .select()
            .single();
        if (!error) setCoupons(prev => [data, ...prev]);
        return { error };
    };

    const setActive = async (id, active) => {
        const { error } = await supabase.from('coupons').update({ active }).eq('id', id);
        if (!error) setCoupons(prev => prev.map(c => c.id === id ? { ...c, active } : c));
        return { error };
    };

    const deleteCoupon = async (id) => {
        const { error } = await supabase.from('coupons').delete().eq('id', id);
        if (!error) setCoupons(prev => prev.filter(c => c.id !== id));
        return { error };
    };

    return { coupons, usage, loading, refetch: fetch, createCoupon, setActive, deleteCoupon };
}
