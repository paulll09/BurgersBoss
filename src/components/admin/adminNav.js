import {
    LayoutDashboard, Package, ShoppingBag,
    Tag, Flame, Clock, QrCode, TrendingUp, Receipt, Wallet, TicketPercent, Sparkles,
} from 'lucide-react';

/* Group accents shared by the sidebar, dashboard, page eyebrow and empty states.
   `light` reads on the dark sidebar, `dark` on white surfaces. */
export const TONES = {
    home:      { light: '#ffffff', dark: '#2d6a2d', tile: 'rgba(45,106,45,0.10)' },
    operation: { light: '#86efac', dark: '#2d6a2d', tile: 'rgba(45,106,45,0.10)' },
    menu:      { light: '#fdba74', dark: '#B45309', tile: 'rgba(180,83,9,0.10)' },
    settings:  { light: '#cbd5e1', dark: '#475569', tile: 'rgba(71,85,105,0.10)' },
};

/* Admin navigation, grouped like the dashboard.
   width: the page's own max-width, so the eyebrow above it lines up with its title. */
export const NAV_GROUPS = [
    { title: null, tone: TONES.home, items: [
        { path: '/admin/dashboard',  label: 'Panel',      icon: LayoutDashboard },
        { path: '/admin/novedades', width: 'max-w-2xl', label: 'Novedades', icon: Sparkles },
    ] },
    { title: 'Operación del día', tone: TONES.operation, items: [
        { path: '/admin/orders', width: 'max-w-2xl',     label: 'Pedidos',    icon: ShoppingBag, badge: 0 },
        { path: '/admin/cierre', width: 'max-w-2xl',     label: 'Cierre',     icon: Wallet },
        { path: '/admin/ventas', width: 'max-w-3xl',     label: 'Ventas',     icon: TrendingUp },
        { path: '/admin/gastos', width: 'max-w-2xl',     label: 'Gastos',     icon: Receipt },
    ] },
    { title: 'Menú', tone: TONES.menu, items: [
        { path: '/admin/products', width: 'max-w-6xl',   label: 'Productos',  icon: Package },
        { path: '/admin/categories', width: 'max-w-6xl', label: 'Categorías', icon: Tag },
        { path: '/admin/extras', width: 'max-w-6xl',     label: 'Extras',     icon: Flame },
        { path: '/admin/cupones', width: 'max-w-2xl',    label: 'Cupones',    icon: TicketPercent },
    ] },
    { title: 'Configuración', tone: TONES.settings, items: [
        { path: '/admin/hours', width: 'max-w-xl',      label: 'Horarios',   icon: Clock },
        { path: '/admin/qr', width: 'max-w-2xl',         label: 'QR',         icon: QrCode },
    ] },
];

export const isActivePath = (pathname, path) =>
    pathname === path || (path !== '/admin/dashboard' && pathname.startsWith(path));

/** The nav item and group for the current route, or null for unknown routes. */
export function findNavEntry(pathname) {
    for (const group of NAV_GROUPS) {
        const item = group.items.find(i => isActivePath(pathname, i.path));
        if (item) return { item, group };
    }
    return null;
}
