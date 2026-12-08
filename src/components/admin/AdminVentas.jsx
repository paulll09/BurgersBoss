import { useState } from 'react';
import { RefreshCw, Trophy, Clock, CalendarDays, BarChart3 } from 'lucide-react';
import { useVentas } from '../../hooks/useVentas';
import { getBusinessDateStr } from '../../lib/businessDay';
import { topProductsBy } from '../../lib/salesStats';
import EmptyState from './EmptyState';
import { TONES } from './adminNav';

/* Chart colors: one series green; the two-part splits use green + amber
   (validated with the dataviz palette checker: CVD ΔE 12.5, contrast ≥ 3:1). */
const G       = '#2d6a2d';
const G_DARK  = '#1a4a1a';
const AMBER   = '#D97706';
const GHOST   = 'rgba(0,0,0,0.12)';
const INK     = '#111';
const MUTED   = 'rgba(0,0,0,0.55)';

function fmt(n) {
    return '$' + Number(n).toLocaleString('es-AR', { maximumFractionDigits: 0 });
}

/* Compact money for chart labels: $12,5k */
function fmtShort(n) {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 1 })}M`;
    if (n >= 1_000)     return `$${(n / 1_000).toLocaleString('es-AR', { maximumFractionDigits: 1 })}k`;
    return fmt(n);
}

const VS_LABEL = { today: 'vs ayer', week: 'vs semana pasada', month: 'vs mes pasado', date: 'vs día anterior' };

/* ── KPI card ── */
function KpiCard({ label, value, highlight }) {
    return (
        <div
            className={highlight ? 'rounded-2xl p-4 flex flex-col' : 'admin-card p-4 flex flex-col'}
            style={highlight ? { background: `linear-gradient(135deg, ${G} 0%, ${G_DARK} 100%)`, boxShadow: '0 8px 24px rgba(26,74,26,0.25)' } : undefined}
        >
            <p className="admin-label" style={highlight ? { color: 'rgba(255,255,255,0.60)' } : undefined}>{label}</p>
            <p className="font-display leading-none mt-1" style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', color: highlight ? '#fff' : INK }}>
                {value}
            </p>
        </div>
    );
}

/* ── Insights ── */
const INSIGHT_ICONS = { 'Mejor día': CalendarDays, 'Hora pico': Clock, 'Producto estrella': Trophy };

function Insights({ items }) {
    if (!items?.length) return null;
    return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            {items.map(it => {
                const Icon = INSIGHT_ICONS[it.label] ?? BarChart3;
                return (
                    <div key={it.label} className="admin-card p-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: TONES.operation.tile }}>
                            <Icon className="w-5 h-5" style={{ color: G }} />
                        </div>
                        <div className="min-w-0">
                            <p className="admin-label">{it.label}</p>
                            <p className="font-body text-sm font-bold truncate" style={{ color: INK }}>{it.value}</p>
                            <p className="admin-sub">{fmt(it.detail)}</p>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

/* ── Column chart: this period vs previous, peak highlighted, average line ── */
const CHART_H = 180;

function ColumnChart({ series, vsLabel }) {
    const peakIndex = series.reduce((best, b, i) => (b.revenue > (series[best]?.revenue ?? 0) ? i : best), -1);
    const [active, setActive] = useState(null);
    const shown = series[active ?? peakIndex] ?? null;

    const max = Math.max(1, ...series.map(b => Math.max(b.revenue, b.prevRevenue)));
    const withSales = series.filter(b => !b.future);
    const avg = withSales.length ? withSales.reduce((s, b) => s + b.revenue, 0) / withSales.length : 0;
    const labelEvery = series.length > 16 ? 5 : 1;
    const hasPrev = series.some(b => b.prevRevenue > 0);

    return (
        <div>
            {/* Readout: the tapped column, or the peak by default */}
            <div className="flex items-end justify-between gap-3 mb-4 min-h-[44px]">
                {shown && shown.revenue + shown.prevRevenue > 0 ? (
                    <div>
                        <p className="font-body text-xs" style={{ color: MUTED }}>
                            {shown.label}{active === null && peakIndex >= 0 ? ' · pico' : ''}
                        </p>
                        <p className="font-display text-2xl leading-none" style={{ color: INK }}>{fmt(shown.revenue)}</p>
                        <p className="font-body text-[11px] mt-0.5" style={{ color: 'rgba(0,0,0,0.45)' }}>
                            {shown.count} pedido{shown.count !== 1 ? 's' : ''}
                            {hasPrev && ` · ${vsLabel.replace('vs ', '')}: ${fmt(shown.prevRevenue)}`}
                        </p>
                    </div>
                ) : <span />}
                <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="flex items-center gap-1.5 font-body text-[10px]" style={{ color: MUTED }}>
                        <span className="w-2.5 h-2.5 rounded-sm" style={{ background: G }} /> Este período
                    </span>
                    {hasPrev && (
                        <span className="flex items-center gap-1.5 font-body text-[10px]" style={{ color: MUTED }}>
                            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: GHOST }} /> Anterior
                        </span>
                    )}
                </div>
            </div>

            {/* Plot */}
            <div className="relative" style={{ height: CHART_H }} onMouseLeave={() => setActive(null)}>
                {avg > 0 && (
                    <div className="absolute left-0 right-0 pointer-events-none" style={{ bottom: `${(avg / max) * 100}%`, borderTop: '1.5px dashed rgba(0,0,0,0.25)' }}>
                        <span className="absolute right-0 -top-4 font-body text-[9px] px-1 rounded" style={{ color: MUTED, background: 'rgba(255,255,255,0.85)' }}>
                            prom. {fmtShort(avg)}
                        </span>
                    </div>
                )}
                <div className="absolute inset-0 flex items-end" style={{ gap: series.length > 16 ? 2 : 6, borderBottom: '1px solid rgba(0,0,0,0.12)' }}>
                    {series.map((b, i) => {
                        const isPeak   = i === peakIndex;
                        const isActive = i === active;
                        return (
                            <button
                                key={b.key}
                                type="button"
                                onMouseEnter={() => setActive(i)}
                                onFocus={() => setActive(i)}
                                onClick={() => setActive(i)}
                                aria-label={`${b.label}: ${fmt(b.revenue)}, ${b.count} pedidos`}
                                className="cursor-pointer relative flex-1 h-full flex items-end justify-center min-w-0"
                            >
                                {/* previous period, behind */}
                                {b.prevRevenue > 0 && (
                                    <span className="absolute bottom-0 rounded-t" style={{ left: '8%', right: '8%', height: `${(b.prevRevenue / max) * 100}%`, background: GHOST }} />
                                )}
                                {/* this period */}
                                {b.future ? (
                                    <span className="absolute bottom-0 left-[30%] right-[30%] h-[3px] rounded-full" style={{ background: 'rgba(0,0,0,0.10)' }} />
                                ) : b.revenue > 0 && (
                                    <span
                                        className="relative rounded-t transition-[height,opacity] duration-500"
                                        style={{
                                            width: '62%',
                                            height: `${(b.revenue / max) * 100}%`,
                                            minHeight: 3,
                                            background: isPeak ? G_DARK : G,
                                            opacity: active === null || isActive ? 1 : 0.55,
                                        }}
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* X axis labels */}
            <div className="flex mt-1.5" style={{ gap: series.length > 16 ? 2 : 6 }}>
                {series.map((b, i) => (
                    <span key={b.key} className="flex-1 min-w-0 text-center font-body text-[9px] sm:text-[10px] truncate"
                        style={{ color: i === peakIndex ? INK : 'rgba(0,0,0,0.45)', fontWeight: i === peakIndex ? 700 : 400 }}>
                        {(i % labelEvery === 0 || i === series.length - 1) ? b.label : ''}
                    </span>
                ))}
            </div>
        </div>
    );
}

/* ── Top products, ranked by quantity or revenue ── */
function TopProducts({ products }) {
    const [by, setBy] = useState('qty');
    const top = topProductsBy(products, by, 8);
    const max = Math.max(1, ...top.map(p => p[by]));

    return (
        <div className="admin-card p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
                <p className="admin-label">Productos más vendidos</p>
                <div className="flex gap-0.5 p-0.5 rounded-lg" style={{ background: 'rgba(0,0,0,0.07)' }}>
                    {[{ id: 'qty', text: 'Cantidad' }, { id: 'revenue', text: 'Facturación' }].map(o => (
                        <button key={o.id} type="button" onClick={() => setBy(o.id)}
                            className="cursor-pointer px-2 py-1 rounded-md font-body text-[10px] font-semibold transition-all"
                            style={by === o.id ? { background: '#fff', color: INK, boxShadow: '0 1px 3px rgba(0,0,0,0.12)' } : { color: MUTED }}>
                            {o.text}
                        </button>
                    ))}
                </div>
            </div>
            {!top.length ? (
                <p className="admin-sub text-center py-4">Sin datos</p>
            ) : (
                <div className="flex flex-col gap-3">
                    {top.map((p, i) => (
                        <div key={p.name}>
                            <div className="flex items-baseline justify-between gap-3 mb-1">
                                <p className="font-body text-sm font-semibold truncate" style={{ color: INK }}>
                                    <span className="font-display mr-2" style={{ color: i === 0 ? AMBER : 'rgba(0,0,0,0.30)' }}>{i + 1}</span>
                                    {p.name}
                                </p>
                                <span className="font-body text-xs font-bold shrink-0" style={{ color: INK }}>
                                    {by === 'qty' ? `×${p.qty}` : fmt(p.revenue)}
                                </span>
                            </div>
                            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.07)' }}>
                                <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(p[by] / max) * 100}%`, background: i === 0 ? G_DARK : G }} />
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

/* ── Two-part split as one stacked bar ── */
function SplitBar({ title, parts }) {
    const total = parts.reduce((s, p) => s + p.count, 0);
    return (
        <div>
            <p className="admin-label mb-3">{title}</p>
            <div className="flex h-3 rounded-full overflow-hidden mb-3" style={{ gap: total > 0 ? 2 : 0, background: total ? 'transparent' : 'rgba(0,0,0,0.08)' }}>
                {total > 0 && parts.filter(p => p.count > 0).map(p => (
                    <div key={p.label} className="h-full transition-[width] duration-500" style={{ width: `${(p.count / total) * 100}%`, background: p.color }} />
                ))}
            </div>
            <div className="flex flex-col gap-1.5">
                {parts.map(p => {
                    const pct = total > 0 ? Math.round((p.count / total) * 100) : 0;
                    return (
                        <div key={p.label} className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2 font-body text-sm" style={{ color: INK }}>
                                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: p.color }} />
                                {p.label}
                            </span>
                            <span className="font-body text-sm">
                                <strong style={{ color: INK }}>{pct}%</strong>
                                <span className="admin-sub ml-1.5">{p.count} pedido{p.count !== 1 ? 's' : ''}</span>
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

/* ── Day order list: read-only, newest first, totals exclude delivery ── */
const padNum  = n => String(n).padStart(4, '0');
const fmtTime = iso => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

function OrderRow({ row }) {
    const [open, setOpen] = useState(false);
    const isDelivery = row.orderType === 'delivery';
    return (
        <li className="border-b last:border-b-0" style={{ borderColor: 'rgba(0,0,0,0.07)' }}>
            <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                className="cursor-pointer w-full flex items-center gap-3 py-2.5 text-left">
                <span className="font-body text-xs tabular-nums w-11 shrink-0" style={{ color: MUTED }}>{fmtTime(row.createdAt)}</span>
                <span className="flex-1 min-w-0">
                    <span className="block font-body text-sm font-semibold truncate" style={{ color: INK }}>
                        #{padNum(row.orderNumber)} · {row.customerName}
                    </span>
                    <span className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-body text-[10px] font-semibold px-1.5 py-0.5 rounded"
                            style={{ background: isDelivery ? 'rgba(217,119,6,0.12)' : 'rgba(45,106,45,0.12)', color: isDelivery ? '#92400e' : G_DARK }}>
                            {isDelivery ? 'Delivery' : 'Retiro'}
                        </span>
                        <span className="font-body text-[11px]" style={{ color: MUTED }}>
                            {row.paymentMethod === 'efectivo' ? 'Efectivo' : 'Transferencia'}
                        </span>
                    </span>
                </span>
                <span className="text-right shrink-0">
                    <span className="block font-body text-sm font-bold tabular-nums" style={{ color: INK }}>{fmt(row.net)}</span>
                    {row.deliveryFee > 0 && <span className="block font-body text-[10px] tabular-nums" style={{ color: MUTED }}>+ {fmt(row.deliveryFee)} envío</span>}
                </span>
            </button>
            {open && (
                <ul className="pb-3 pl-14 flex flex-col gap-1">
                    {row.items.map((it, i) => {
                        const qty = Number(it.quantity) || 1;
                        return (
                            <li key={i} className="flex justify-between gap-2 font-body text-xs" style={{ color: MUTED }}>
                                <span>{qty}× {it.name}{it.variantName ? ` (${it.variantName})` : ''}</span>
                                <span className="tabular-nums">{fmt((Number(it.price) || 0) * qty)}</span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </li>
    );
}

function OrderList({ list }) {
    if (!list || list.count === 0) return null;
    return (
        <div className="admin-card p-5 mb-4">
            <p className="admin-label mb-1">Pedidos del día</p>
            <ul>{list.rows.map(r => <OrderRow key={r.id} row={r} />)}</ul>
            <div className="flex items-center justify-between pt-3 mt-1 border-t" style={{ borderColor: 'rgba(0,0,0,0.10)' }}>
                <span className="font-body text-sm" style={{ color: MUTED }}>{list.count} pedido{list.count !== 1 ? 's' : ''}</span>
                <span className="font-body text-sm font-bold tabular-nums" style={{ color: INK }}>{fmt(list.total)}</span>
            </div>
        </div>
    );
}

/* ════════════════════════════════════════════
   ADMIN VENTAS
════════════════════════════════════════════ */
const PERIODS     = [{ id: 'today', label: 'Hoy' }, { id: 'week', label: 'Semana' }, { id: 'month', label: 'Mes' }, { id: 'date', label: 'Fecha' }];
const CHART_LABEL = { today: 'Ventas por hora', week: 'Ventas por día', month: 'Ventas por día del mes', date: 'Ventas por hora' };

const todayStr = getBusinessDateStr;

export default function AdminVentas() {
    const [tab, setTab]         = useState('today');   // 'today' | 'week' | 'month' | 'date'
    const [customDate, setCustomDate] = useState(todayStr);

    const period = tab === 'date' ? customDate : tab;
    const { data, loading, refetch } = useVentas(period);
    const vsLabel = VS_LABEL[tab];
    const orderCount = data?.orderCount ?? 0;
    const hasChartData = (data?.series ?? []).some(b => b.revenue > 0 || b.prevRevenue > 0);

    return (
        <div className="max-w-3xl mx-auto animate-fade-up pb-10">

            {/* Header */}
            <div className="flex items-center justify-between mb-6 gap-3">
                <div>
                    <h1 className="font-display uppercase leading-none" style={{ fontSize: 'clamp(1.8rem, 5vw, 2.4rem)', color: INK }}>
                        Ventas
                    </h1>
                    <p className="admin-sub mt-0.5">Solo pedidos confirmados e impresos</p>
                </div>
                <button
                    onClick={refetch}
                    className="cursor-pointer p-2.5 rounded-xl transition-all active:scale-90 admin-card"
                    title="Actualizar"
                >
                    <RefreshCw className="w-4 h-4" style={{ color: 'rgba(0,0,0,0.50)' }} />
                </button>
            </div>

            {/* Period selector */}
            <div className="flex gap-1 p-1 rounded-xl mb-3" style={{ background: 'rgba(0,0,0,0.08)' }}>
                {PERIODS.map(p => (
                    <button
                        key={p.id}
                        onClick={() => setTab(p.id)}
                        className="cursor-pointer flex-1 py-2 rounded-lg font-body text-sm font-semibold transition-all"
                        style={tab === p.id
                            ? { background: '#fff', color: INK, boxShadow: '0 1px 4px rgba(0,0,0,0.12)' }
                            : { color: 'rgba(0,0,0,0.50)' }
                        }
                    >
                        {p.label}
                    </button>
                ))}
            </div>

            {/* Date picker — solo visible en tab "Fecha" */}
            {tab === 'date' && (
                <div className="flex items-center gap-3 mb-4">
                    <input
                        type="date"
                        value={customDate}
                        max={todayStr()}
                        onChange={e => setCustomDate(e.target.value)}
                        className="bg-white border border-[rgba(0,0,0,0.12)] rounded-xl px-3 py-2.5 text-[#111] text-sm focus:outline-none focus:border-[#2d6a2d] transition-all"
                    />
                    <p className="font-body text-xs" style={{ color: 'rgba(0,0,0,0.45)' }}>
                        Ventas del día seleccionado
                    </p>
                </div>
            )}

            {tab !== 'date' && <div className="mb-4" />}

            {loading ? (
                <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[...Array(4)].map((_, i) => <div key={i} className="h-24 rounded-2xl animate-pulse" style={{ background: 'rgba(255,255,255,0.6)' }} />)}
                    </div>
                    <div className="h-64 rounded-2xl animate-pulse" style={{ background: 'rgba(255,255,255,0.6)' }} />
                </div>
            ) : (
                <>
                    {/* KPIs */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                        <KpiCard label="Facturado (productos)" value={fmt(data?.totalRevenue ?? 0)} highlight />
                        <KpiCard label="Pedidos" value={orderCount} />
                        <KpiCard label="Ticket promedio" value={fmt(data?.avgTicket ?? 0)} />
                        <KpiCard label="Total envíos" value={fmt(data?.totalDelivery ?? 0)} />
                    </div>

                    <Insights items={data?.insights} />

                    {/* Column chart */}
                    <div className="admin-card p-5 mb-4">
                        <p className="admin-label mb-3">{CHART_LABEL[tab] ?? 'Ventas por hora'}</p>
                        {hasChartData
                            ? <ColumnChart key={period} series={data.series} vsLabel={vsLabel} />
                            : <EmptyState compact icon={BarChart3} tone={TONES.operation} title="Sin ventas" hint="No hay pedidos confirmados en este período." />
                        }
                    </div>

                    <OrderList list={data?.orderList} />

                    {/* Ganancia estimada */}
                    <div className="admin-card p-5 mb-4">
                        <p className="admin-label mb-3">Resultado del período</p>
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                                <span className="font-body text-sm" style={{ color: MUTED }}>Productos y extras</span>
                                <span className="font-body text-sm font-semibold" style={{ color: INK }}>{fmt(data?.totalRevenue ?? 0)}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="font-body text-sm" style={{ color: MUTED }}>Gastos registrados</span>
                                <span className="font-body text-sm font-semibold" style={{ color: '#dc2626' }}>− {fmt(data?.totalExpenses ?? 0)}</span>
                            </div>
                            <div className="h-px my-1" style={{ background: 'rgba(0,0,0,0.10)' }} />
                            <div className="flex items-center justify-between">
                                <span className="font-body text-sm font-bold" style={{ color: INK }}>Ganancia estimada</span>
                                <span className="font-display text-2xl leading-none" style={{ color: (data?.netProfit ?? 0) >= 0 ? G : '#dc2626' }}>
                                    {fmt(data?.netProfit ?? 0)}
                                </span>
                            </div>
                        </div>
                        {(data?.totalExpenses ?? 0) === 0 && (
                            <p className="admin-sub mt-3">Sin gastos registrados para este período. Agregalos en la sección Gastos.</p>
                        )}
                    </div>

                    {/* Bottom row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <TopProducts products={data?.products ?? []} />

                        <div className="admin-card p-5 flex flex-col gap-5">
                            <SplitBar title="Modalidad" parts={[
                                { label: 'Retiro local', count: orderCount - (data?.deliveryCount ?? 0), color: G },
                                { label: 'Delivery',     count: data?.deliveryCount ?? 0,               color: AMBER },
                            ]} />
                            <div className="h-px" style={{ background: 'rgba(0,0,0,0.09)' }} />
                            <SplitBar title="Forma de pago" parts={[
                                { label: 'Efectivo',      count: data?.efectivoCount ?? 0,               color: G },
                                { label: 'Transferencia', count: orderCount - (data?.efectivoCount ?? 0), color: AMBER },
                            ]} />
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
