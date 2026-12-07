import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCartStore } from '../../store/cartStore';
import { WHATSAPP_PHONE, BUSINESS_ID } from '../../lib/config';
import { supabase } from '../../lib/supabase';
import {
    Minus, Plus, Trash2, ArrowLeft, MessageCircle,
    User, MapPin, CreditCard, AlignLeft,
    Store, Truck, LocateFixed, Image as ImageIcon,
    ShoppingBag, TicketPercent, X,
} from 'lucide-react';
import { normalizeCouponCode, computeCouponDiscount, couponValueLabel, couponErrorMessage, couponRejectionReason } from '../../lib/coupon';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PREMIUM_EASE } from '../../lib/motion';

/* ── Design tokens ──────────────────── */
const G      = '#2d6a2d';
const G_DARK = '#1a4a1a';
const AMBER  = '#F59E0B';
const BONE   = '#F0EBE0';
const BLACK  = '#0f0f0f';
const MUTED  = '#555555';
const DIM    = '#777777';
const PAGE   = '#F5F0E8';
const CARD   = '#ffffff';
const CARD_SHADOW = '0 4px 24px rgba(0,0,0,0.07), 0 1px 4px rgba(0,0,0,0.04)';

const field = (err) =>
    `w-full border ${err ? 'border-red-400' : 'border-[rgba(0,0,0,0.12)]'} rounded-2xl bg-white px-4 py-3.5 text-[15px] text-[#0f0f0f] outline-none font-body transition-all focus:border-[#2d6a2d] focus:ring-2 focus:ring-[rgba(45,106,45,0.10)] placeholder:text-[#ccc]`;

const sanitize = (str) => str.trim().slice(0, 300).replace(/[\u0000-\u001F\u007F]/g, '');

const stagger = {
    visible: { transition: { staggerChildren: 0.07 } },
};
const itemAnim = {
    hidden:  { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: PREMIUM_EASE } },
    exit:    { opacity: 0, x: -20, transition: { duration: 0.2 } },
};

/* ── Form section — suscripción aislada a checkoutForm ──
   Evita re-render de items/sticky bar al tipear. */
const CartFormSection = memo(function CartFormSection({
    orderType, geoStatus, handleGetLocation, formErrors, clearFieldError,
}) {
    const checkoutForm    = useCartStore((s) => s.checkoutForm);
    const setCheckoutForm = useCartStore((s) => s.setCheckoutForm);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setCheckoutForm({ [name]: value });
        if (formErrors[name]) clearFieldError(name);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: PREMIUM_EASE }}
            className="rounded-2xl p-5 mb-8"
            style={{ background: CARD, boxShadow: CARD_SHADOW }}
        >
            <p className="font-display uppercase text-xl mb-5" style={{ color: BLACK }}>
                Tus datos
            </p>

            <div className="flex flex-col gap-6">
                {/* Nombre */}
                <div>
                    <label className="flex items-center gap-1.5 font-body text-[10px] font-bold uppercase tracking-[0.22em] mb-1" style={{ color: G }}>
                        <User className="w-3 h-3" style={{ color: G }} />
                        Nombre *
                    </label>
                    <input
                        type="text" name="name" value={checkoutForm.name} onChange={handleChange}
                        placeholder="Ej: Juan Pérez"
                        className={field(formErrors.name)}
                    />
                    {formErrors.name && (
                        <p className="font-body text-red-500 text-xs mt-1">Nombre es obligatorio</p>
                    )}
                </div>

                {/* Dirección */}
                {orderType === 'delivery' && (
                    <div className="flex flex-col gap-3 animate-fade-in">
                        <div>
                            <label className="flex items-center gap-1.5 font-body text-[10px] font-bold uppercase tracking-[0.22em] mb-1" style={{ color: G }}>
                                <MapPin className="w-3 h-3" style={{ color: G }} />
                                Dirección *
                            </label>
                            <input
                                type="text" name="address" value={checkoutForm.address} onChange={handleChange}
                                placeholder="Ej: Calle Paraguay 1234"
                                className={field(formErrors.address)}
                            />
                            {formErrors.address && (
                                <p className="font-body text-red-500 text-xs mt-1">Dirección es obligatoria para envío</p>
                            )}
                        </div>
                        <div>
                            <button
                                type="button" onClick={handleGetLocation} disabled={geoStatus === 'loading'}
                                className="cursor-pointer flex items-center justify-center gap-2 w-full py-3 rounded-xl font-body text-xs font-semibold uppercase tracking-widest transition-all"
                                style={
                                    geoStatus === 'granted' ? { background: 'rgba(45,106,45,0.08)', color: G, border: `1px solid rgba(45,106,45,0.25)` }
                                    : geoStatus === 'error'  ? { background: 'rgba(239,68,68,0.05)', color: '#dc2626', border: '1px solid rgba(239,68,68,0.25)' }
                                    : { background: CARD, color: MUTED, border: '1.5px solid rgba(45,106,45,0.30)' }
                                }
                            >
                                <LocateFixed className="w-3.5 h-3.5" />
                                {geoStatus === 'loading' ? 'Obteniendo…'
                                 : geoStatus === 'granted' ? 'Ubicación obtenida ✓'
                                 : geoStatus === 'error'   ? 'No se pudo obtener'
                                 : 'Compartir ubicación exacta (opcional)'}
                            </button>
                            {geoStatus === 'idle' && (
                                <p className="font-body text-[10px] mt-1.5 text-center" style={{ color: DIM }}>
                                    Tu ubicación GPS se enviará junto al pedido por WhatsApp
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* Pago */}
                <div>
                    <label className="flex items-center gap-1.5 font-body text-[10px] font-bold uppercase tracking-[0.22em] mb-3" style={{ color: G }}>
                        <CreditCard className="w-3 h-3" style={{ color: G }} />
                        Medio de pago
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                        {['efectivo', 'transferencia'].map((m) => (
                            <label
                                key={m}
                                className="cursor-pointer rounded-xl py-3 text-center transition-all font-body text-xs font-bold uppercase tracking-widest"
                                style={checkoutForm.paymentMethod === m
                                    ? { background: G, color: '#fff', border: `1.5px solid ${G}` }
                                    : { background: '#fff', color: MUTED, border: '1.5px solid rgba(45,106,45,0.25)' }
                                }
                            >
                                <input type="radio" name="paymentMethod" value={m} checked={checkoutForm.paymentMethod === m} onChange={handleChange} className="hidden" />
                                {m}
                            </label>
                        ))}
                    </div>
                </div>

                {/* Notas */}
                <div>
                    <label className="flex items-center gap-1.5 font-body text-[10px] font-bold uppercase tracking-[0.22em] mb-1" style={{ color: G }}>
                        <AlignLeft className="w-3 h-3" style={{ color: G }} />
                        Aclaraciones <span className="normal-case tracking-normal font-normal ml-1" style={{ color: DIM }}>(opcional)</span>
                    </label>
                    <textarea
                        name="notes" value={checkoutForm.notes} onChange={handleChange}
                        placeholder="Sin cebolla, sin mayonesa…" rows="2"
                        className={`${field(false)} resize-none`}
                    />
                </div>
            </div>
        </motion.div>
    );
});

/* ── Coupon section ── */
function CouponSection({ coupon, discount, error, loading, onApply, onRemove }) {
    const [code, setCode] = useState('');
    const [open, setOpen] = useState(false);
    const applied = coupon?.valid && discount > 0;

    const submit = (e) => {
        e.preventDefault();
        onApply(code);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: PREMIUM_EASE }}
            className="rounded-2xl p-5 mb-4"
            style={{ background: CARD, boxShadow: CARD_SHADOW }}
        >
            {!applied && !open ? (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    aria-expanded={false}
                    className="cursor-pointer w-full flex items-center justify-between gap-3 font-body text-sm transition-opacity hover:opacity-70"
                    style={{ color: BLACK }}
                >
                    <span className="flex items-center gap-2">
                        <TicketPercent className="w-4 h-4" style={{ color: G }} />
                        ¿Tenés un cupón?
                    </span>
                    <span className="font-bold text-xs uppercase tracking-widest" style={{ color: G }}>Agregar</span>
                </button>
            ) : (
            <>
            <label htmlFor="coupon-code" className="flex items-center gap-1.5 font-body text-[10px] font-bold uppercase tracking-[0.22em] mb-2" style={{ color: G }}>
                <TicketPercent className="w-3 h-3" style={{ color: G }} />
                ¿Tenés un cupón?
            </label>

            {applied ? (
                <div
                    className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                    style={{ background: 'rgba(45,106,45,0.08)', border: '1px solid rgba(45,106,45,0.25)' }}
                >
                    <div className="min-w-0">
                        <p className="font-body text-sm font-bold truncate" style={{ color: G }}>
                            {coupon.code} · {couponValueLabel(coupon)} off
                        </p>
                        <p className="font-body text-xs" style={{ color: MUTED }}>
                            Ahorrás ${discount.toLocaleString('es-AR')}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => { setCode(''); onRemove(); }}
                        className="cursor-pointer flex items-center gap-1 font-body text-xs uppercase tracking-widest font-semibold transition-opacity hover:opacity-60 shrink-0"
                        style={{ color: DIM }}
                        aria-label="Quitar cupón"
                    >
                        <X className="w-3.5 h-3.5" />
                        Quitar
                    </button>
                </div>
            ) : (
                <form onSubmit={submit} className="flex gap-2">
                    <input
                        id="coupon-code"
                        type="text"
                        autoFocus
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Ej: FIESTAS10"
                        autoCapitalize="characters"
                        autoComplete="off"
                        maxLength={30}
                        className={`${field(!!error)} uppercase`}
                    />
                    <button
                        type="submit"
                        disabled={loading || !code.trim()}
                        className="cursor-pointer px-5 rounded-2xl font-body text-xs font-bold uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                        style={{ background: G, color: '#fff' }}
                    >
                        {loading ? '…' : 'Aplicar'}
                    </button>
                </form>
            )}

            {error && (
                <p className="font-body text-red-500 text-xs mt-1.5" role="alert">{error}</p>
            )}
            </>
            )}
        </motion.div>
    );
}

export default function Cart() {
    /* Hydration guard — evita el flash de carrito vacío mientras Zustand
       lee el estado persistido del localStorage */
    const [hydrated, setHydrated] = useState(
        () => useCartStore.persist.hasHydrated()
    );
    useEffect(() => {
        if (!hydrated) {
            return useCartStore.persist.onFinishHydration(() => setHydrated(true));
        }
    }, [hydrated]);

    const items           = useCartStore((s) => s.items);
    const removeItem      = useCartStore((s) => s.removeItem);
    const updateQuantity  = useCartStore((s) => s.updateQuantity);
    const clearCart       = useCartStore((s) => s.clearCart);
    const orderType       = useCartStore((s) => s.orderType);
    const setOrderType    = useCartStore((s) => s.setOrderType);

    const subtotal = items.reduce((sum, i) => sum + (i.price * i.quantity), 0);

    /* Coupon: validated once via RPC, discount recomputed live as the cart changes */
    const [coupon, setCoupon]               = useState(null);
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponRpcError, setCouponRpcError] = useState('');
    const { discount, error: couponRuleError } = computeCouponDiscount(coupon, subtotal);
    const couponError = couponRpcError || couponRuleError;
    const totalPrice  = subtotal - discount;

    const applyCoupon = useCallback(async (raw) => {
        const code = normalizeCouponCode(raw);
        if (!code) return;
        setCouponLoading(true);
        setCouponRpcError('');
        const { data, error } = await supabase.rpc('validate_coupon', { p_business_id: BUSINESS_ID, p_code: code });
        setCouponLoading(false);
        if (error || !data) {
            setCoupon(null);
            setCouponRpcError('No se pudo validar el cupón. Probá de nuevo.');
            return;
        }
        setCoupon(data);
    }, []);

    /* Hide the coupon field entirely when the business has no usable coupon.
       Fails closed: on RPC error the field stays hidden. */
    const [couponsAvailable, setCouponsAvailable] = useState(false);
    useEffect(() => {
        let alive = true;
        supabase.rpc('has_active_coupons', { p_business_id: BUSINESS_ID })
            .then(({ data, error }) => { if (alive) setCouponsAvailable(!error && data === true); });
        return () => { alive = false; };
    }, []);

    const removeCoupon = useCallback(() => {
        setCoupon(null);
        setCouponRpcError('');
    }, []);

    const [formErrors, setFormErrors]     = useState({});
    const [geoLocation, setGeoLocation]   = useState(null);
    const [geoStatus, setGeoStatus]       = useState('idle');
    const [submitting, setSubmitting]     = useState(false);
    const cooldownRef = useRef(null);
    useEffect(() => () => { if (cooldownRef.current) clearTimeout(cooldownRef.current); }, []);

    const handleGetLocation = useCallback(() => {
        if (!navigator.geolocation) { setGeoStatus('error'); return; }
        setGeoStatus('loading');
        navigator.geolocation.getCurrentPosition(
            (p) => { setGeoLocation({ lat: p.coords.latitude, lng: p.coords.longitude }); setGeoStatus('granted'); },
            () => setGeoStatus('error'),
            { timeout: 8000 }
        );
    }, []);

    const clearFieldError = useCallback((name) => {
        setFormErrors(p => p[name] ? { ...p, [name]: '' } : p);
    }, []);

    const validate = (form) => {
        const errors = {};
        if (!form.name.trim()) errors.name = true;
        if (orderType === 'delivery' && !form.address.trim()) errors.address = true;
        setFormErrors(errors);
        return !Object.keys(errors).length;
    };

    const handleCheckout = async () => {
        if (submitting || !orderType) return;
        const checkoutForm = useCartStore.getState().checkoutForm;
        if (!validate(checkoutForm)) return;
        setSubmitting(true);


        const name    = sanitize(checkoutForm.name);
        const address = sanitize(checkoutForm.address);
        const notes   = sanitize(checkoutForm.notes);

        /* 1. Crear pedido en Supabase — 2 intentos antes de proceder sin número */
        let orderNumber = null;
        const orderItems = items.map(item => ({
            name:            item.name,
            variantName:     item.variantName     || null,
            comboOptionName: item.comboOptionName || null,
            quantity:        item.quantity,
            price:           item.price,
            extras:          (item.extras ?? []).map(e => ({ name: e.name })),
        }));
        const expiresAt = new Date(Date.now() + 90 * 60 * 1000).toISOString();
        const orderPayload = {
            business_id:    BUSINESS_ID,
            customer_name:  name,
            order_type:     orderType,
            items:          orderItems,
            total:          totalPrice,
            payment_method: checkoutForm.paymentMethod,
            address:        orderType === 'delivery' ? address || null : null,
            notes:          notes || null,
            source:         'web',
            status:         'pending',
            expires_at:     expiresAt,
            // Only sent when a coupon applies, so plain orders don't depend on the coupon columns
            ...(discount > 0 ? { coupon_code: coupon.code, discount_amount: discount } : {}),
        };

        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const { data, error: insertError } = await supabase
                    .from('orders')
                    .insert(orderPayload)
                    .select('order_number')
                    .single();
                if (insertError) throw insertError;
                if (data) { orderNumber = data.order_number; break; }
            } catch (err) {
                /* The database rejected the coupon (used up, expired or deactivated since it was applied):
                   stop here so the order is never sent with a discount it no longer has. */
                const rejection = couponRejectionReason(err);
                if (rejection) {
                    const message = `${couponErrorMessage(rejection)}. Quitamos el descuento: revisá el total y volvé a enviar.`;
                    setCoupon(null);
                    setCouponRpcError(message);
                    toast.error(message, { duration: 6000 });
                    setSubmitting(false);
                    return;
                }
                if (attempt === 2) {
                    console.error('[Order insert failed after 2 attempts]', err);
                    toast.error('Tu pedido se enviará por WhatsApp pero no quedó registrado en el sistema. Avisale al local.', { duration: 8000 });
                }
            }
        }

        /* 2. Construir mensaje WhatsApp (sin emojis: evita "?" en algunos Android) */
        const numStr = orderNumber ? ` (Ref: *#${String(orderNumber).padStart(4, '0')}*)` : '';
        let text = `Hola! Soy *${name}* y quiero hacer el siguiente pedido${numStr}:\n\n`;
        items.forEach(item => {
            const n = item.variantName ? `${item.name} (${item.variantName})` : item.name;
            const comboText  = item.comboOptionName ? `\n  > ${item.comboOptionName}` : '';
            const extrasText = item.extras?.length > 0
                ? `\n  + ${item.extras.map(e => e.name).join(', ')}`
                : '';
            text += `- ${item.quantity}x ${n}${comboText}${extrasText} -- $${(item.price * item.quantity).toLocaleString('es-AR')}\n`;
        });
        if (discount > 0) {
            text += `\nSubtotal: $${subtotal.toLocaleString('es-AR')}\n`;
            text += `Cupon ${coupon.code}: -$${discount.toLocaleString('es-AR')}\n`;
        }
        text += orderType === 'delivery'
            ? `\n*TOTAL: $${totalPrice.toLocaleString('es-AR')} + envio*\n\n`
            : `\n*TOTAL: $${totalPrice.toLocaleString('es-AR')}*\n\n`;
        text += `*Modalidad:* ${orderType === 'pickup' ? 'Retiro en el local' : 'Envio a domicilio'}\n`;
        if (orderType === 'delivery') {
            if (address) text += `*Direccion:* ${address}\n`;
            if (geoLocation) text += `*Ubicacion:* https://maps.google.com/?q=${geoLocation.lat},${geoLocation.lng}\n`;
        }
        text += `*Pago:* ${{ efectivo: 'Efectivo', transferencia: 'Transferencia' }[checkoutForm.paymentMethod]}\n`;
        if (notes) text += `*Aclaraciones:* ${notes}\n`;

        /* 3. Abrir WhatsApp — directo en móvil, wa.me en desktop */
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        const encoded  = encodeURIComponent(text);
        window.location.href = isMobile
            ? `whatsapp://send?phone=${WHATSAPP_PHONE}&text=${encoded}`
            : `https://wa.me/${WHATSAPP_PHONE}?text=${encoded}`;
        clearCart();

        /* 4. Cooldown 30s contra doble clic */
        cooldownRef.current = setTimeout(() => setSubmitting(false), 30000);
    };

    /* ══ HIDRATANDO ════════════════ */
    if (!hydrated) return <div style={{ minHeight: '100vh', background: PAGE }} />;

    /* ══ VACÍO ══════════════════════ */
    if (items.length === 0) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center px-6" style={{ background: PAGE }}>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: PREMIUM_EASE }}
                    className="w-full max-w-xs text-center"
                >
                    <div
                        className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
                        style={{ background: CARD }}
                    >
                        <ShoppingBag className="w-7 h-7" style={{ color: G }} />
                    </div>
                    <h2 className="font-display uppercase leading-none mb-3" style={{ fontSize: '3.5rem', color: BLACK }}>
                        Carrito<br />vacío
                    </h2>
                    <p className="font-body text-sm leading-relaxed mb-8" style={{ color: MUTED }}>
                        Todavía no sumaste nada. Explorá el menú.
                    </p>
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full font-body font-semibold text-xs uppercase tracking-widest transition-all hover:opacity-80 active:scale-95"
                        style={{ background: G, color: '#fff' }}
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Ver el menú
                    </Link>
                </motion.div>
            </div>
        );
    }

    /* ══ CON PRODUCTOS ══════════════ */
    return (
        <div className="min-h-screen" style={{ background: PAGE }}>

            {/* ── Top nav ──────────────────────── */}
            <div className="flex items-center px-5 sm:px-8 pt-6 pb-4 max-w-2xl mx-auto">
                <Link
                    to="/"
                    className="flex items-center gap-1.5 font-body text-xs uppercase tracking-widest font-semibold transition-opacity hover:opacity-50"
                    style={{ color: BLACK }}
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Menú
                </Link>
            </div>

            <div className="max-w-2xl mx-auto px-5 sm:px-8 pb-36 sm:pb-12">

                {/* ── Header ───────────────────── */}
                <div className="mb-8">
                    <h1
                        className="font-display uppercase leading-none"
                        style={{ fontSize: 'clamp(2.8rem, 13vw, 5rem)', color: BLACK, letterSpacing: '-0.01em' }}
                    >
                        Tu <span style={{ color: G }}>Pedido</span>
                    </h1>
                    <div className="flex items-center gap-2 mt-2">
                        <div style={{ width: '28px', height: '2px', background: G, borderRadius: '2px' }} />
                        <p className="font-body text-[10px] uppercase tracking-[0.28em]" style={{ color: DIM }}>
                            {items.length} {items.length === 1 ? 'producto' : 'productos'} · Burgers Boss
                        </p>
                    </div>
                </div>

                {/* ── Productos ────────────────── */}
                <div className="mb-2 flex items-center justify-between">
                    <p className="font-display uppercase text-xl" style={{ color: G }}>Productos</p>
                    <button
                        onClick={clearCart}
                        className="cursor-pointer font-body text-xs uppercase tracking-widest font-semibold transition-opacity hover:opacity-50 active:scale-95 flex items-center gap-1"
                        style={{ color: DIM }}
                    >
                        <Trash2 className="w-3 h-3" />
                        Vaciar
                    </button>
                </div>

                <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={stagger}
                    className="flex flex-col gap-3 mb-8"
                >
                    <AnimatePresence>
                        {items.map((item) => {
                            const key = item.cartKey || item.id;
                            return (
                                <motion.div
                                    key={key}
                                    variants={itemAnim}
                                    exit={itemAnim.exit}
                                    layout
                                    className="flex items-center gap-4 p-4 rounded-2xl"
                                    style={{ background: CARD, boxShadow: CARD_SHADOW }}
                                >
                                    {/* Thumb */}
                                    <div
                                        className="w-16 h-16 rounded-xl overflow-hidden shrink-0 flex items-center justify-center"
                                        style={{ background: BONE, minWidth: '64px' }}
                                    >
                                        {item.image_url
                                            ? <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                                            : <ImageIcon className="w-5 h-5" style={{ color: DIM }} />
                                        }
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 min-w-0">
                                        <p className="font-display uppercase text-lg leading-tight truncate" style={{ color: BLACK }}>
                                            {item.name}{item.variantName ? ` (${item.variantName})` : ''}
                                        </p>
                                        {item.comboOptionName && (
                                            <p className="font-body text-xs leading-snug mt-0.5" style={{ color: 'rgba(45,106,45,0.85)', fontWeight: 600 }}>
                                                {item.comboOptionName}
                                            </p>
                                        )}
                                        {item.extras?.length > 0 && (
                                            <div className="mt-0.5 flex flex-col gap-0">
                                                {item.extras.map(e => (
                                                    <p key={e.id} className="font-body text-xs leading-snug" style={{ color: 'rgba(45,106,45,0.75)' }}>
                                                        + {e.name}
                                                    </p>
                                                ))}
                                            </div>
                                        )}
                                        <p className="font-body text-sm font-semibold mt-1" style={{ color: G }}>
                                            ${item.price.toLocaleString('es-AR')}
                                        </p>
                                    </div>

                                    {/* Qty pill */}
                                    <div
                                        className="flex items-center shrink-0"
                                        style={{ background: '#F5F0E8', borderRadius: '999px', padding: '3px' }}
                                    >
                                        <button
                                            onClick={() => updateQuantity(key, item.quantity - 1)}
                                            className="cursor-pointer w-9 h-9 flex items-center justify-center rounded-full transition-all active:scale-90"
                                            style={{ color: MUTED, minWidth: '36px' }}
                                            aria-label={`Reducir ${item.name}`}
                                        >
                                            <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="w-6 text-center font-bold text-sm select-none" style={{ color: BLACK }}>
                                            {item.quantity}
                                        </span>
                                        <button
                                            onClick={() => updateQuantity(key, item.quantity + 1)}
                                            className="cursor-pointer w-9 h-9 flex items-center justify-center rounded-full transition-all active:scale-90"
                                            style={{ color: MUTED, minWidth: '36px' }}
                                            aria-label={`Aumentar ${item.name}`}
                                        >
                                            <Plus className="w-3 h-3" />
                                        </button>
                                    </div>

                                    {/* Delete */}
                                    <button
                                        onClick={() => removeItem(key)}
                                        className="cursor-pointer w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90 shrink-0"
                                        style={{ color: DIM }}
                                        aria-label={`Eliminar ${item.name}`}
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>

                </motion.div>

                {/* ── Cupón ────────────────────── */}
                {(couponsAvailable || coupon) && (
                    <CouponSection
                        coupon={coupon}
                        discount={discount}
                        error={couponError}
                        loading={couponLoading}
                        onApply={applyCoupon}
                        onRemove={removeCoupon}
                    />
                )}

                {/* ── Modalidad ────────────────── */}
                <div
                    className="rounded-2xl p-5 mb-4"
                    style={{ background: CARD, boxShadow: CARD_SHADOW }}
                >
                    <p className="font-display uppercase text-xl mb-4" style={{ color: BLACK }}>
                        ¿Cómo lo recibís?
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                        {[
                            { id: 'pickup',   label: 'Retiro en local',   Icon: Store },
                            { id: 'delivery', label: 'Envío a domicilio', Icon: Truck },
                        ].map(({ id, label, Icon }) => (
                            <button
                                key={id}
                                onClick={() => { setOrderType(id); if (id === 'pickup') { setGeoLocation(null); setGeoStatus('idle'); } }}
                                className="cursor-pointer flex flex-col items-center gap-2.5 py-5 rounded-2xl transition-all duration-200 active:scale-95"
                                style={orderType === id
                                    ? { background: G, color: '#fff', border: `1.5px solid ${G}` }
                                    : { background: '#fff', color: MUTED, border: '1.5px solid rgba(45,106,45,0.25)' }
                                }
                            >
                                <Icon className="w-5 h-5" />
                                <span className="font-body text-[11px] font-bold uppercase tracking-widest text-center leading-snug px-1">
                                    {label}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* ── Formulario ───────────────── */}
                {orderType && (
                    <CartFormSection
                        orderType={orderType}
                        geoStatus={geoStatus}
                        handleGetLocation={handleGetLocation}
                        formErrors={formErrors}
                        clearFieldError={clearFieldError}
                    />
                )}


                {/* ── Total + CTA — solo desktop ── */}
                {orderType && (
                    <motion.div
                        className="hidden sm:block"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2, duration: 0.4 }}
                    >
                        <div style={{ height: '1px', background: 'rgba(0,0,0,0.08)', margin: '8px 0 24px' }} />
                        <div className="flex items-baseline justify-between mb-6">
                            <span className="font-body text-sm uppercase tracking-widest font-semibold" style={{ color: MUTED }}>
                                Total
                            </span>
                            <span className="text-right">
                                {discount > 0 && (
                                    <span className="block font-body text-sm line-through" style={{ color: DIM }}>
                                        ${subtotal.toLocaleString('es-AR')}
                                    </span>
                                )}
                                <span className="font-display leading-none" style={{ fontSize: 'clamp(2.8rem, 10vw, 4rem)', color: BLACK }}>
                                    ${totalPrice.toLocaleString('es-AR')}
                                </span>
                            </span>
                        </div>
                        <button
                            onClick={handleCheckout}
                            disabled={submitting}
                            className="cursor-pointer w-full py-4 rounded-full font-body font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
                            style={{ background: G_DARK, color: '#fff', boxShadow: '0 4px 20px rgba(26,74,26,0.35)' }}
                        >
                            <MessageCircle className="w-5 h-5" />
                            {submitting ? 'Enviando…' : 'Pedir por WhatsApp'}
                        </button>
                        {orderType === 'delivery' && (
                            <p className="font-body text-[11px] text-center mt-3" style={{ color: DIM }}>
                                * El costo de envío se acuerda aparte.
                            </p>
                        )}
                    </motion.div>
                )}
            </div>

            {/* ── Sticky bar mobile ─────────────── */}
            {orderType && (
                <div
                    className="sm:hidden fixed bottom-0 left-0 right-0 z-[100]"
                    style={{
                        background: CARD,
                        boxShadow: '0 -4px 24px rgba(0,0,0,0.08)',
                        paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
                    }}
                >
                    <div className="flex items-center gap-4 px-5 pt-4 max-w-2xl mx-auto">
                        <div className="shrink-0">
                            <p className="font-body text-[9px] uppercase tracking-widest font-bold" style={{ color: DIM }}>
                                Total
                                {discount > 0 && (
                                    <span className="line-through normal-case tracking-normal font-normal ml-1.5">
                                        ${subtotal.toLocaleString('es-AR')}
                                    </span>
                                )}
                            </p>
                            <p className="font-display text-2xl leading-none" style={{ color: BLACK }}>
                                ${totalPrice.toLocaleString('es-AR')}
                            </p>
                            {orderType === 'delivery' && (
                                <p className="font-body text-[10px]" style={{ color: DIM }}>+ envío</p>
                            )}
                        </div>
                        <button
                            onClick={handleCheckout}
                            disabled={submitting}
                            className="cursor-pointer flex-1 py-3.5 rounded-full font-body font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed"
                            style={{ background: G_DARK, color: '#ffffff', boxShadow: '0 4px 14px rgba(26,74,26,0.30)' }}
                        >
                            <MessageCircle className="w-4 h-4" />
                            {submitting ? 'Enviando…' : 'Pedir por WhatsApp'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
