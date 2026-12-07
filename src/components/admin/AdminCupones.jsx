import { useState } from 'react';
import { Plus, Trash2, TicketPercent } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCoupons } from '../../hooks/useCoupons';
import { buildCouponPayload, couponValueLabel } from '../../lib/coupon';
import { getBusinessDateStr } from '../../lib/businessDay';
import { useConfirm } from '../ui/ConfirmDialog';
import { inputCls } from '../../utils/styles';

const G = '#2d6a2d';

const EMPTY_FORM = { code: '', discount_type: 'percent', discount_value: '', min_order: '', max_uses: '', expires_on: '' };

const fmt = n => `$${Number(n).toLocaleString('es-AR')}`;

function couponStatus(coupon, uses) {
    if (!coupon.active) return { label: 'Inactivo', bg: 'rgba(0,0,0,0.06)', color: '#666' };
    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) return { label: 'Vencido', bg: 'rgba(239,68,68,0.10)', color: '#b91c1c' };
    if (coupon.max_uses && uses >= coupon.max_uses) return { label: 'Agotado', bg: 'rgba(245,158,11,0.15)', color: '#92400e' };
    return { label: 'Activo', bg: 'rgba(45,106,45,0.10)', color: G };
}

/* ── Create form ── */
function CouponForm({ onCreate }) {
    const [form, setForm]     = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const set = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }));
    const isPercent = form.discount_type === 'percent';

    const handleSubmit = async (e) => {
        e.preventDefault();
        const { payload, error } = buildCouponPayload(form);
        if (error) { toast.error(error); return; }
        setSaving(true);
        const { error: dbError } = await onCreate(payload);
        setSaving(false);
        if (dbError) {
            toast.error(dbError.code === '23505' ? 'Ya existe un cupón con ese código' : 'No se pudo crear el cupón');
            return;
        }
        toast.success(`Cupón ${payload.code} creado`);
        setForm(EMPTY_FORM);
    };

    const label = 'block text-xs font-semibold uppercase tracking-widest mb-1.5';

    return (
        <form onSubmit={handleSubmit} className="rounded-2xl p-5 mb-6 bg-white" style={{ border: '1px solid rgba(0,0,0,0.07)' }}>
            <p className="font-display uppercase text-xl mb-4" style={{ color: '#111' }}>Nuevo cupón</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                    <label htmlFor="cp-code" className={label} style={{ color: '#555' }}>Código *</label>
                    <input id="cp-code" value={form.code} onChange={set('code')} placeholder="Ej: FIESTAS10"
                        maxLength={30} autoComplete="off" className={`${inputCls} uppercase`} />
                </div>

                <div className="sm:col-span-2">
                    <span className={label} style={{ color: '#555' }}>Tipo de descuento *</span>
                    <div className="grid grid-cols-2 gap-2">
                        {[{ id: 'percent', text: 'Porcentaje (%)' }, { id: 'fixed', text: 'Monto fijo ($)' }].map(t => (
                            <button key={t.id} type="button"
                                onClick={() => setForm(p => ({ ...p, discount_type: t.id }))}
                                className="cursor-pointer py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all active:scale-95"
                                style={form.discount_type === t.id
                                    ? { background: G, color: '#fff', border: `2px solid ${G}` }
                                    : { background: 'transparent', color: 'rgba(0,0,0,0.50)', border: '2px solid rgba(0,0,0,0.10)' }}
                            >
                                {t.text}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label htmlFor="cp-value" className={label} style={{ color: '#555' }}>
                        {isPercent ? 'Porcentaje *' : 'Monto *'}
                    </label>
                    <input id="cp-value" type="number" inputMode="numeric" min="1" max={isPercent ? 100 : undefined}
                        value={form.discount_value} onChange={set('discount_value')}
                        placeholder={isPercent ? 'Ej: 10' : 'Ej: 2000'} className={inputCls} />
                </div>

                <div>
                    <label htmlFor="cp-expires" className={label} style={{ color: '#555' }}>Vence el (opcional)</label>
                    <input id="cp-expires" type="date" min={getBusinessDateStr()}
                        value={form.expires_on} onChange={set('expires_on')} className={inputCls} />
                </div>

                <div>
                    <label htmlFor="cp-min" className={label} style={{ color: '#555' }}>Compra mínima (opcional)</label>
                    <input id="cp-min" type="number" inputMode="numeric" min="1"
                        value={form.min_order} onChange={set('min_order')} placeholder="Ej: 15000" className={inputCls} />
                </div>

                <div>
                    <label htmlFor="cp-max" className={label} style={{ color: '#555' }}>Límite de usos (opcional)</label>
                    <input id="cp-max" type="number" inputMode="numeric" min="1" step="1"
                        value={form.max_uses} onChange={set('max_uses')} placeholder="Ej: 50" className={inputCls} />
                </div>
            </div>

            <p className="font-body text-[11px] mt-3" style={{ color: 'rgba(0,0,0,0.40)', fontStyle: 'italic' }}>
                El descuento se aplica sobre los productos, no sobre el envío. Un pedido pendiente reserva un uso; si se cancela o vence sin confirmar, el uso se libera.
            </p>

            <button type="submit" disabled={saving}
                className="cursor-pointer mt-4 w-full py-3 rounded-xl font-body text-sm font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60"
                style={{ background: G, color: '#fff' }}
            >
                <Plus className="w-4 h-4" />
                {saving ? 'Guardando…' : 'Crear cupón'}
            </button>
        </form>
    );
}

/* ── Coupon row ── */
function CouponRow({ coupon, stats, onToggle, onDelete }) {
    const uses   = stats?.uses ?? 0;
    const status = couponStatus(coupon, uses);
    const details = [
        coupon.min_order ? `mínimo ${fmt(coupon.min_order)}` : null,
        coupon.expires_at ? `vence ${new Date(coupon.expires_at).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : null,
    ].filter(Boolean).join(' · ');

    return (
        <div className="rounded-2xl p-4 bg-white" style={{ border: '1px solid rgba(0,0,0,0.07)' }}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-display text-xl leading-none" style={{ color: '#111' }}>{coupon.code}</p>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                            style={{ background: status.bg, color: status.color }}>
                            {status.label}
                        </span>
                    </div>
                    <p className="font-body text-sm font-semibold mt-1" style={{ color: G }}>
                        {couponValueLabel(coupon)} off
                    </p>
                    {details && <p className="font-body text-xs mt-0.5" style={{ color: '#666' }}>{details}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => onToggle(coupon)}
                        className="cursor-pointer px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all active:scale-95"
                        style={{ border: '1.5px solid rgba(0,0,0,0.12)', color: '#444' }}
                    >
                        {coupon.active ? 'Desactivar' : 'Activar'}
                    </button>
                    <button type="button" onClick={() => onDelete(coupon)} aria-label={`Eliminar ${coupon.code}`}
                        className="cursor-pointer p-2 rounded-lg transition-all active:scale-90" style={{ color: '#999' }}>
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="rounded-xl px-3 py-2" style={{ background: '#F5F0E8' }}>
                    <p className="font-body text-[10px] uppercase tracking-widest" style={{ color: '#666' }}>Usos</p>
                    <p className="font-display text-lg leading-none mt-0.5" style={{ color: '#111' }}>
                        {uses}{coupon.max_uses ? ` / ${coupon.max_uses}` : ''}
                    </p>
                    {stats?.pending > 0 && (
                        <p className="font-body text-[10px] mt-0.5" style={{ color: '#92400e' }}>
                            {stats.pending} pendiente{stats.pending > 1 ? 's' : ''}
                        </p>
                    )}
                </div>
                <div className="rounded-xl px-3 py-2" style={{ background: '#F5F0E8' }}>
                    <p className="font-body text-[10px] uppercase tracking-widest" style={{ color: '#666' }}>Descontado</p>
                    <p className="font-display text-lg leading-none mt-0.5" style={{ color: '#111' }}>{fmt(stats?.discounted ?? 0)}</p>
                </div>
            </div>
        </div>
    );
}

/* ════════════════════════════════════════════
   ADMIN CUPONES
════════════════════════════════════════════ */
export default function AdminCupones() {
    const confirm = useConfirm();
    const { coupons, usage, loading, createCoupon, setActive, deleteCoupon } = useCoupons();

    const handleToggle = async (coupon) => {
        const { error } = await setActive(coupon.id, !coupon.active);
        if (error) toast.error('No se pudo actualizar el cupón');
        else toast.success(coupon.active ? `${coupon.code} desactivado` : `${coupon.code} activado`);
    };

    const handleDelete = async (coupon) => {
        const ok = await confirm({
            title:       `¿Eliminar ${coupon.code}?`,
            message:     'El código deja de funcionar. Los pedidos que ya lo usaron no cambian. Si solo querés pausarlo, usá Desactivar.',
            confirmText: 'Eliminar',
        });
        if (!ok) return;
        const { error } = await deleteCoupon(coupon.id);
        if (error) toast.error('No se pudo eliminar el cupón');
        else toast.success('Cupón eliminado');
    };

    return (
        <div className="max-w-2xl mx-auto animate-fade-up pb-10">
            <div className="mb-6">
                <h1 className="font-display uppercase leading-none" style={{ fontSize: 'clamp(1.8rem, 5vw, 2.4rem)', color: '#111' }}>
                    Cupones
                </h1>
                <p className="font-body text-xs mt-0.5" style={{ color: '#555' }}>
                    Códigos de descuento para compartir en redes
                </p>
            </div>

            <CouponForm onCreate={createCoupon} />

            {loading ? (
                <div className="flex flex-col gap-3">
                    {[...Array(2)].map((_, i) => (
                        <div key={i} className="h-28 rounded-2xl animate-pulse" style={{ background: 'rgba(0,0,0,0.07)' }} />
                    ))}
                </div>
            ) : coupons.length === 0 ? (
                <div className="text-center py-10">
                    <TicketPercent className="w-8 h-8 mx-auto mb-2" style={{ color: 'rgba(0,0,0,0.25)' }} />
                    <p className="font-body text-sm" style={{ color: '#666' }}>Todavía no creaste cupones.</p>
                </div>
            ) : (
                <div className="flex flex-col gap-3">
                    {coupons.map(c => (
                        <CouponRow key={c.id} coupon={c} stats={usage[c.code]} onToggle={handleToggle} onDelete={handleDelete} />
                    ))}
                </div>
            )}
        </div>
    );
}
