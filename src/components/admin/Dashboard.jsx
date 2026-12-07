import { Package, Flame, Clock, QrCode, Tag, ShoppingBag, TrendingUp, Receipt, Wallet, TicketPercent } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAdminStats } from '../../hooks/useAdminStats';
import { useSchedule } from '../../hooks/useSchedule';
import { useOrdersCount } from '../../hooks/useOrders';

const AMBER = '#F59E0B';

/* One accent per navigation group, so the eye can find a section by color */
const TONES = {
    operation: { color: '#2d6a2d', tile: 'rgba(45,106,45,0.10)' },
    menu:      { color: '#B45309', tile: 'rgba(180,83,9,0.10)' },
    settings:  { color: '#475569', tile: 'rgba(71,85,105,0.10)' },
};

function greeting(hour) {
    if (hour < 6)  return 'Buenas noches';
    if (hour < 13) return 'Buen día';
    if (hour < 20) return 'Buenas tardes';
    return 'Buenas noches';
}

function todayLabel(date) {
    const text = date.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ── Stat card ── */
function StatCard({ label, value, sub, loading }) {
    return (
        <div className="admin-card p-4 flex flex-col gap-1">
            {loading ? (
                <div className="h-8 w-16 rounded-lg bg-gray-200 animate-pulse" />
            ) : (
                <p className="font-display leading-none" style={{ fontSize: 'clamp(1.8rem, 5vw, 2.3rem)', color: '#111' }}>
                    {value}
                </p>
            )}
            <p className="admin-label">{label}</p>
            {sub && !loading && <p className="admin-sub">{sub}</p>}
        </div>
    );
}

/* ── Nav card ── */
function NavCard({ icon: Icon, tone, title, description, badge, loading, onClick }) {
    return (
        <div
            onClick={onClick}
            className="cursor-pointer flex items-center gap-4 p-4 admin-card transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] group"
        >
            <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
                style={{ background: tone.tile }}
            >
                <Icon className="w-5 h-5" style={{ color: tone.color }} />
            </div>
            <div className="flex-1 min-w-0">
                <p className="font-display uppercase text-lg leading-none mb-0.5" style={{ color: '#111' }}>
                    {title}
                </p>
                {loading
                    ? <div className="h-3 w-28 rounded-full bg-gray-200 animate-pulse mt-1" />
                    : <p className="admin-sub leading-snug">{description}</p>
                }
            </div>
            {badge !== undefined && (
                <span
                    className="text-[10px] font-bold min-w-[20px] h-[20px] flex items-center justify-center px-1 rounded-full shrink-0"
                    style={{ background: AMBER, color: '#000' }}
                >
                    {badge}
                </span>
            )}
            <svg className="w-4 h-4 shrink-0 opacity-25 group-hover:opacity-60 group-hover:translate-x-0.5 transition-all" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M9 18l6-6-6-6" />
            </svg>
        </div>
    );
}

/* ── Group of nav cards ── */
function NavGroup({ title, tone, children }) {
    return (
        <section className="mb-7">
            <div className="flex items-center gap-2 mb-3">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: tone.color }} />
                <p className="font-body text-[10px] font-bold uppercase tracking-[0.28em]" style={{ color: 'rgba(0,0,0,0.45)' }}>
                    {title}
                </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {children}
            </div>
        </section>
    );
}

/* ════════════════════════════════════════════
   DASHBOARD
════════════════════════════════════════════ */
export default function Dashboard() {
    const navigate             = useNavigate();
    const { stats, loading }   = useAdminStats();
    const { isOpen, schedule } = useSchedule();
    const ordersCount          = useOrdersCount();

    const now        = new Date();
    const todayKey   = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][now.getDay()];
    const todayHours = schedule?.[todayKey];
    const hasOrders  = ordersCount > 0;

    return (
        <div className="max-w-4xl mx-auto animate-fade-up">

            {/* Header */}
            <div className="mb-6">
                <p className="font-body text-[10px] uppercase tracking-[0.3em] mb-1" style={{ color: 'rgba(0,0,0,0.40)' }}>
                    Burgers Boss · Panel Admin
                </p>
                <h1 className="font-display uppercase leading-none" style={{ fontSize: 'clamp(2rem, 6vw, 3rem)', color: '#111' }}>
                    {greeting(now.getHours())}
                </h1>
                <p className="font-body text-sm mt-1" style={{ color: 'rgba(0,0,0,0.50)' }}>
                    {todayLabel(now)}
                </p>
            </div>

            {/* Hero: shop status + active orders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <div
                    className="rounded-2xl p-5 flex flex-col justify-between gap-4"
                    style={isOpen
                        ? { background: 'linear-gradient(135deg, #2d6a2d 0%, #1a4a1a 100%)', color: '#fff', boxShadow: '0 8px 24px rgba(26,74,26,0.25)' }
                        : { background: '#ffffff', color: '#111', border: '1px solid rgba(0,0,0,0.10)', boxShadow: '0 2px 10px rgba(0,0,0,0.07)' }
                    }
                >
                    <div className="flex items-center gap-2.5">
                        <span className="relative flex w-2.5 h-2.5">
                            {isOpen && <span className="absolute inline-flex w-full h-full rounded-full animate-ping" style={{ background: '#86efac', opacity: 0.7 }} />}
                            <span className="relative inline-flex w-2.5 h-2.5 rounded-full" style={{ background: isOpen ? '#86efac' : 'rgba(0,0,0,0.25)' }} />
                        </span>
                        <p className="font-body text-[11px] font-bold uppercase tracking-[0.2em]" style={{ opacity: isOpen ? 0.85 : 0.5 }}>
                            Estado del local
                        </p>
                    </div>
                    <div>
                        <p className="font-display uppercase leading-none" style={{ fontSize: 'clamp(1.8rem, 5vw, 2.3rem)' }}>
                            {isOpen ? 'Abierto ahora' : 'Cerrado'}
                        </p>
                        <p className="font-body text-xs mt-1" style={{ opacity: isOpen ? 0.75 : 0.5 }}>
                            {todayHours?.open ? `Hoy de ${todayHours.from} a ${todayHours.to}` : 'Hoy no abre'}
                        </p>
                    </div>
                </div>

                <div
                    className="rounded-2xl p-5 flex flex-col justify-between gap-4"
                    style={hasOrders
                        ? { background: 'linear-gradient(135deg, #FCD34D 0%, #F59E0B 100%)', color: '#111', boxShadow: '0 8px 24px rgba(245,158,11,0.30)' }
                        : { background: '#ffffff', color: '#111', border: '1px solid rgba(0,0,0,0.10)', boxShadow: '0 2px 10px rgba(0,0,0,0.07)' }
                    }
                >
                    <div className="flex items-center gap-2.5">
                        <ShoppingBag className="w-4 h-4" style={{ opacity: hasOrders ? 0.8 : 0.45 }} />
                        <p className="font-body text-[11px] font-bold uppercase tracking-[0.2em]" style={{ opacity: hasOrders ? 0.8 : 0.5 }}>
                            Pedidos activos
                        </p>
                    </div>
                    <div>
                        <p className="font-display leading-none" style={{ fontSize: 'clamp(2.4rem, 7vw, 3.2rem)' }}>
                            {ordersCount}
                        </p>
                        <p className="font-body text-xs mt-1" style={{ opacity: hasOrders ? 0.75 : 0.5 }}>
                            {hasOrders ? 'Esperando atención' : 'Sin pedidos por ahora'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
                <StatCard label="Productos" value={stats?.totalProducts} loading={loading} />
                <StatCard label="Visibles" value={stats?.visibleProducts} loading={loading}
                    sub={stats ? `${stats.hiddenProducts} ocultos` : undefined} />
                <StatCard label="Categorías" value={stats?.totalCategories} loading={loading} />
                <StatCard label="Extras" value={stats?.totalExtras} loading={loading} />
            </div>

            {/* Navigation, grouped by topic */}
            <NavGroup title="Operación del día" tone={TONES.operation}>
                <NavCard
                    icon={ShoppingBag}
                    tone={TONES.operation}
                    title="Pedidos"
                    description={hasOrders ? `${ordersCount} pedido${ordersCount > 1 ? 's' : ''} activo${ordersCount > 1 ? 's' : ''}` : 'Sin pedidos activos'}
                    badge={hasOrders ? ordersCount : undefined}
                    onClick={() => navigate('/admin/orders')}
                />
                <NavCard
                    icon={Wallet}
                    tone={TONES.operation}
                    title="Cierre de Caja"
                    description="Cerrá el turno y guardá el registro diario"
                    onClick={() => navigate('/admin/cierre')}
                />
                <NavCard
                    icon={TrendingUp}
                    tone={TONES.operation}
                    title="Ventas"
                    description="Facturación, productos y tendencias"
                    onClick={() => navigate('/admin/ventas')}
                />
                <NavCard
                    icon={Receipt}
                    tone={TONES.operation}
                    title="Gastos"
                    description="Registrá costos y calculá tu ganancia"
                    onClick={() => navigate('/admin/gastos')}
                />
            </NavGroup>

            <NavGroup title="Menú" tone={TONES.menu}>
                <NavCard
                    icon={Package}
                    tone={TONES.menu}
                    title="Productos"
                    description={`${stats?.totalProducts ?? 0} productos · ${stats?.visibleProducts ?? 0} visibles`}
                    loading={loading}
                    onClick={() => navigate('/admin/products')}
                />
                <NavCard
                    icon={Tag}
                    tone={TONES.menu}
                    title="Categorías"
                    description={`${stats?.totalCategories ?? 0} categorías configuradas`}
                    loading={loading}
                    onClick={() => navigate('/admin/categories')}
                />
                <NavCard
                    icon={Flame}
                    tone={TONES.menu}
                    title="Extras"
                    description={`${stats?.totalExtras ?? 0} extras disponibles`}
                    loading={loading}
                    onClick={() => navigate('/admin/extras')}
                />
                <NavCard
                    icon={TicketPercent}
                    tone={TONES.menu}
                    title="Cupones"
                    description="Códigos de descuento para tus promos"
                    onClick={() => navigate('/admin/cupones')}
                />
            </NavGroup>

            <NavGroup title="Configuración" tone={TONES.settings}>
                <NavCard
                    icon={Clock}
                    tone={TONES.settings}
                    title="Horarios"
                    description="Configurá días y horarios de apertura"
                    onClick={() => navigate('/admin/hours')}
                />
                <NavCard
                    icon={QrCode}
                    tone={TONES.settings}
                    title="Código QR"
                    description="Generá e imprimí el QR del menú"
                    onClick={() => navigate('/admin/qr')}
                />
            </NavGroup>
        </div>
    );
}
