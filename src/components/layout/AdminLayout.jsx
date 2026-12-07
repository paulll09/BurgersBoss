import { useState, useContext } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    LayoutDashboard, Package, ShoppingBag,
    Tag, Flame, Clock, QrCode, TrendingUp, Receipt, Wallet, TicketPercent,
    LogOut, MoreHorizontal, X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useOrdersCount } from '../../hooks/useOrders';
import { BarCtx } from '../../context/barCtx';
import SubscriptionBanner from '../admin/SubscriptionBanner';

/* ── Design tokens ── */
const SIDEBAR_BG   = 'linear-gradient(180deg, #1f5a1f 0%, #1a4a1a 55%, #143a14 100%)';
const TOPBAR_BG    = '#1a4a1a';
const SIDEBAR_TEXT = 'rgba(255,255,255,0.62)';
const CONTENT_BG   = '#dedad4';

/* Group accents: same groups and hues as the dashboard.
   `light` reads on the dark sidebar, `dark` on white surfaces. */
const TONES = {
    home:      { light: '#ffffff', dark: '#2d6a2d', tile: 'rgba(45,106,45,0.10)' },
    operation: { light: '#86efac', dark: '#2d6a2d', tile: 'rgba(45,106,45,0.10)' },
    menu:      { light: '#fdba74', dark: '#B45309', tile: 'rgba(180,83,9,0.10)' },
    settings:  { light: '#cbd5e1', dark: '#475569', tile: 'rgba(71,85,105,0.10)' },
};

/* ── Navigation, grouped like the dashboard ── */
const NAV_GROUPS = [
    { title: null, tone: TONES.home, items: [
        { path: '/admin/dashboard',  label: 'Panel',      icon: LayoutDashboard },
    ] },
    { title: 'Operación del día', tone: TONES.operation, items: [
        { path: '/admin/orders',     label: 'Pedidos',    icon: ShoppingBag, badge: 0 },
        { path: '/admin/cierre',     label: 'Cierre',     icon: Wallet },
        { path: '/admin/ventas',     label: 'Ventas',     icon: TrendingUp },
        { path: '/admin/gastos',     label: 'Gastos',     icon: Receipt },
    ] },
    { title: 'Menú', tone: TONES.menu, items: [
        { path: '/admin/products',   label: 'Productos',  icon: Package },
        { path: '/admin/categories', label: 'Categorías', icon: Tag },
        { path: '/admin/extras',     label: 'Extras',     icon: Flame },
        { path: '/admin/cupones',    label: 'Cupones',    icon: TicketPercent },
    ] },
    { title: 'Configuración', tone: TONES.settings, items: [
        { path: '/admin/hours',      label: 'Horarios',   icon: Clock },
        { path: '/admin/qr',         label: 'QR',         icon: QrCode },
    ] },
];

const NAV_ITEMS = NAV_GROUPS.flatMap(g => g.items.map(item => ({ ...item, tone: g.tone })));
const byPath    = (path) => NAV_ITEMS.find(i => i.path === path);

/* Bottom tabs keep their previous order; everything else goes to "Más", grouped */
const BOTTOM_PRIMARY_PATHS = ['/admin/dashboard', '/admin/products', '/admin/orders', '/admin/categories'];
const BOTTOM_PRIMARY = BOTTOM_PRIMARY_PATHS.map(byPath);
const BOTTOM_MORE_GROUPS = NAV_GROUPS
    .map(g => ({ ...g, items: g.items.filter(i => !BOTTOM_PRIMARY_PATHS.includes(i.path)) }))
    .filter(g => g.items.length > 0);
const BOTTOM_MORE = BOTTOM_MORE_GROUPS.flatMap(g => g.items);

const isActivePath = (pathname, path) =>
    pathname === path || (path !== '/admin/dashboard' && pathname.startsWith(path));

/* ── Sidebar nav item ── */
function SidebarItem({ item, tone, pathname }) {
    const Icon     = item.icon;
    const isActive = isActivePath(pathname, item.path);

    return (
        <Link
            to={item.path}
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all relative select-none hover:bg-white/[0.07]"
            style={isActive
                ? { background: 'rgba(255,255,255,0.14)', color: '#ffffff', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)' }
                : { color: SIDEBAR_TEXT }
            }
        >
            {isActive && (
                <span
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full"
                    style={{ background: tone.light }}
                />
            )}
            <Icon className="w-[18px] h-[18px] shrink-0" style={{ color: isActive ? tone.light : undefined }} />
            <span className="font-body font-semibold text-[13px] flex-1">{item.label}</span>
            {item.badge !== undefined && (
                <span
                    className="text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full"
                    style={{ background: '#F59E0B', color: '#000' }}
                >
                    {item.badge}
                </span>
            )}
        </Link>
    );
}

/* ── Bottom tab item ── */
function BottomTab({ item, pathname, onClick }) {
    const Icon     = item.icon;
    const isActive = isActivePath(pathname, item.path);

    return (
        <Link
            to={item.path}
            onClick={onClick}
            className="flex flex-col items-center gap-0.5 flex-1 py-2 transition-all active:scale-90 relative"
            style={{ color: isActive ? '#2d6a2d' : 'rgba(0,0,0,0.35)' }}
        >
            {item.badge !== undefined && item.badge > 0 && (
                <span
                    className="absolute top-1.5 right-[calc(50%-16px)] text-[9px] font-bold min-w-[14px] h-[14px] flex items-center justify-center px-0.5 rounded-full"
                    style={{ background: '#F59E0B', color: '#000' }}
                >
                    {item.badge}
                </span>
            )}
            <Icon className="w-5 h-5" />
            <span className="font-body text-[10px] font-semibold">{item.label}</span>
        </Link>
    );
}

/* ── Open / closed pill under the brand ── */
function ShopStatus({ isOpen }) {
    return (
        <div
            className="inline-flex items-center gap-2 mt-3 px-2.5 py-1 rounded-full"
            style={{ background: isOpen ? 'rgba(134,239,172,0.12)' : 'rgba(255,255,255,0.06)', border: `1px solid ${isOpen ? 'rgba(134,239,172,0.25)' : 'rgba(255,255,255,0.10)'}` }}
        >
            <span className="relative flex w-2 h-2">
                {isOpen && <span className="absolute inline-flex w-full h-full rounded-full animate-ping" style={{ background: '#86efac', opacity: 0.7 }} />}
                <span className="relative inline-flex w-2 h-2 rounded-full" style={{ background: isOpen ? '#86efac' : 'rgba(255,255,255,0.35)' }} />
            </span>
            <span className="font-body text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: isOpen ? '#bbf7d0' : 'rgba(255,255,255,0.50)' }}>
                {isOpen ? 'Abierto' : 'Cerrado'}
            </span>
        </div>
    );
}

/* ════════════════════════════════════════════════
   ADMIN LAYOUT
════════════════════════════════════════════════ */
export default function AdminLayout() {
    const { pathname }  = useLocation();
    const navigate      = useNavigate();
    const [moreOpen, setMoreOpen] = useState(false);
    const ordersCount   = useOrdersCount();
    const { isOpen }    = useContext(BarCtx);

    const withBadge = (item) => item.path === '/admin/orders' ? { ...item, badge: ordersCount } : item;

    const handleLogout = async () => {
        await supabase.auth.signOut();
        navigate('/admin');
    };

    return (
        <div style={{ background: CONTENT_BG }}>

            {/* ══ SIDEBAR — desktop only ══════════════════════ */}
            <aside
                className="hidden sm:flex flex-col w-60 fixed top-0 left-0 bottom-0 z-20"
                style={{ background: SIDEBAR_BG, boxShadow: '4px 0 24px rgba(0,0,0,0.10)' }}
            >
                {/* Brand */}
                <div className="px-5 pt-6 pb-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                    <div className="flex items-center gap-3">
                        <img
                            src="/LogoBurgersBossSinFondo.webp"
                            alt="Burgers Boss"
                            className="w-10 h-10 object-contain shrink-0"
                        />
                        <div>
                            <p className="font-display text-white uppercase leading-none text-lg tracking-wide">
                                Burgers Boss
                            </p>
                            <p className="font-body text-[10px] uppercase tracking-[0.22em] mt-0.5" style={{ color: 'rgba(255,255,255,0.40)' }}>
                                Panel Admin
                            </p>
                        </div>
                    </div>
                    <ShopStatus isOpen={isOpen} />
                </div>

                {/* Nav groups */}
                <nav className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-4">
                    {NAV_GROUPS.map((group, gi) => (
                        <div key={group.title ?? gi} className="flex flex-col gap-0.5">
                            {group.title && (
                                <div className="flex items-center gap-2 px-4 mb-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: group.tone.light }} />
                                    <p className="font-body text-[9px] font-bold uppercase tracking-[0.26em]" style={{ color: 'rgba(255,255,255,0.38)' }}>
                                        {group.title}
                                    </p>
                                </div>
                            )}
                            {group.items.map(item => (
                                <SidebarItem
                                    key={item.path}
                                    item={withBadge(item)}
                                    tone={group.tone}
                                    pathname={pathname}
                                />
                            ))}
                        </div>
                    ))}
                </nav>

                {/* Logout */}
                <div className="px-3 pb-5 border-t pt-4" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                    <button
                        onClick={handleLogout}
                        className="cursor-pointer flex items-center gap-3 px-4 py-2.5 rounded-xl w-full transition-all hover:bg-white/[0.07]"
                        style={{ color: 'rgba(255,255,255,0.45)' }}
                    >
                        <LogOut className="w-[18px] h-[18px] shrink-0" />
                        <span className="font-body font-semibold text-[13px]">Cerrar sesión</span>
                    </button>
                </div>
            </aside>

            {/* ══ MAIN CONTENT ════════════════════════════════ */}
            <main className="sm:ml-60 min-w-0 overflow-x-hidden min-h-screen">
                {/* Mobile top bar */}
                <div
                    className="sm:hidden flex items-center justify-between px-4 py-3.5 sticky top-0 z-20"
                    style={{ background: TOPBAR_BG }}
                >
                    <div className="flex items-center gap-2.5">
                        <img src="/LogoBurgersBossSinFondo.webp" alt="" className="w-7 h-7 object-contain" />
                        <span className="font-display text-white uppercase text-base tracking-wide leading-none">
                            Burgers Boss
                        </span>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="cursor-pointer flex items-center gap-1.5 font-body text-xs font-semibold px-3 py-1.5 rounded-lg transition-all active:scale-95"
                        style={{ color: 'rgba(255,255,255,0.65)', border: '1px solid rgba(255,255,255,0.15)' }}
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        Salir
                    </button>
                </div>

                {/* Page content */}
                <div className="px-4 sm:px-8 py-6 pb-28 sm:pb-10">
                    <SubscriptionBanner />
                    <Outlet />
                </div>
            </main>

            {/* ══ BOTTOM TABS — mobile only ═══════════════════ */}
            <nav
                className="sm:hidden fixed bottom-0 left-0 right-0 z-30 flex items-stretch bg-white border-t"
                style={{
                    borderColor: 'rgba(0,0,0,0.07)',
                    paddingBottom: 'env(safe-area-inset-bottom)',
                    boxShadow: '0 -4px 24px rgba(0,0,0,0.06)',
                }}
            >
                {BOTTOM_PRIMARY.map(item => (
                    <BottomTab
                        key={item.path}
                        item={withBadge(item)}
                        pathname={pathname}
                    />
                ))}

                {/* Más button */}
                <button
                    onClick={() => setMoreOpen(true)}
                    className="cursor-pointer flex flex-col items-center gap-0.5 flex-1 py-2 transition-all active:scale-90"
                    style={{ color: BOTTOM_MORE.some(i => pathname.startsWith(i.path)) ? '#2d6a2d' : 'rgba(0,0,0,0.35)' }}
                >
                    <MoreHorizontal className="w-5 h-5" />
                    <span className="font-body text-[10px] font-semibold">Más</span>
                </button>
            </nav>

            {/* ══ MÁS — bottom sheet ══════════════════════════ */}
            <AnimatePresence>
                {moreOpen && (
                    <>
                        <motion.div
                            className="sm:hidden fixed inset-0 z-40"
                            style={{ background: 'rgba(0,0,0,0.45)' }}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            onClick={() => setMoreOpen(false)}
                        />
                        <motion.div
                            className="sm:hidden fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-3xl max-h-[85vh] overflow-y-auto"
                            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                        >
                            <div className="flex justify-center pt-3 pb-2">
                                <div className="w-10 h-1 rounded-full" style={{ background: 'rgba(0,0,0,0.12)' }} />
                            </div>

                            <div className="flex items-center justify-between px-5 pb-3">
                                <span className="font-display uppercase text-xl" style={{ color: '#111' }}>Más secciones</span>
                                <button onClick={() => setMoreOpen(false)}
                                    className="cursor-pointer p-2 rounded-xl active:scale-90 transition-all"
                                    style={{ color: 'rgba(0,0,0,0.4)', background: 'rgba(0,0,0,0.05)' }}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="px-4 pb-6 flex flex-col gap-4">
                                {BOTTOM_MORE_GROUPS.map((group, gi) => (
                                    <div key={group.title ?? gi}>
                                        {group.title && (
                                            <div className="flex items-center gap-2 px-1 mb-2">
                                                <span className="w-1.5 h-1.5 rounded-full" style={{ background: group.tone.dark }} />
                                                <p className="font-body text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: 'rgba(0,0,0,0.45)' }}>
                                                    {group.title}
                                                </p>
                                            </div>
                                        )}
                                        <div className="grid grid-cols-2 gap-2">
                                            {group.items.map(item => {
                                                const Icon = item.icon;
                                                const isActive = pathname.startsWith(item.path);
                                                return (
                                                    <Link
                                                        key={item.path}
                                                        to={item.path}
                                                        onClick={() => setMoreOpen(false)}
                                                        className="flex items-center gap-3 p-4 rounded-2xl transition-all active:scale-95"
                                                        style={isActive
                                                            ? { background: group.tone.tile, color: group.tone.dark, border: `1.5px solid ${group.tone.dark}33` }
                                                            : { background: '#f7f7f5', color: '#333', border: '1.5px solid transparent' }
                                                        }
                                                    >
                                                        <Icon className="w-5 h-5 shrink-0" style={{ color: group.tone.dark }} />
                                                        <span className="font-body font-semibold text-sm">{item.label}</span>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
