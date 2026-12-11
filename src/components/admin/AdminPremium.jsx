import { useState } from 'react';
import { Sparkles, TicketPercent, TreePine } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePremium } from '../../context/premiumCtx';
import { premiumStatus } from '../../lib/premium';

const G = '#2d6a2d';

const FEATURES = [
    {
        key: 'christmas',
        icon: TreePine,
        name: 'Tema navideño',
        description: 'Decoración de fiestas en la web y la sección "Fiestas" del menú (marcá los productos con 🎉 Fiestas).',
    },
    {
        key: 'coupons',
        icon: TicketPercent,
        name: 'Cupones de descuento',
        description: 'Tus clientes pueden aplicar los cupones que creás en "Cupones".',
    },
];

function statusBadge(status) {
    if (status.state === 'paid')    return { label: 'Incluido en tu plan', bg: 'rgba(45,106,45,0.10)', color: G };
    if (status.state === 'trial')   return { label: `Prueba gratis · ${status.daysLeft} ${status.daysLeft === 1 ? 'día' : 'días'}`, bg: 'rgba(245,158,11,0.15)', color: '#92400e' };
    if (status.state === 'expired') return { label: 'Prueba terminada', bg: 'rgba(239,68,68,0.10)', color: '#b91c1c' };
    return { label: 'No disponible', bg: 'rgba(0,0,0,0.06)', color: '#666' };
}

function Switch({ checked, disabled, onChange, label }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className="relative w-12 h-7 rounded-full shrink-0 transition-colors duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: checked ? G : 'rgba(0,0,0,0.18)' }}
        >
            <span
                className="absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200"
                style={{ transform: checked ? 'translateX(20px)' : 'translateX(0)' }}
            />
        </button>
    );
}

function FeatureCard({ feature, row, onToggle }) {
    const [saving, setSaving] = useState(false);
    const status = premiumStatus(row);
    const badge = statusBadge(status);
    const usable = status.state === 'trial' || status.state === 'paid';
    const Icon = feature.icon;

    const handleChange = async (next) => {
        setSaving(true);
        const { error } = await onToggle(feature.key, next);
        setSaving(false);
        if (error) toast.error('No se pudo guardar el cambio');
        else toast.success(`${feature.name} ${next ? 'activado' : 'desactivado'}`);
    };

    return (
        <div className="rounded-2xl p-5 bg-white" style={{ border: '1px solid rgba(0,0,0,0.07)' }}>
            <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(45,106,45,0.10)' }}>
                    <Icon className="w-5 h-5" style={{ color: G }} />
                </div>
                <div className="flex-1 min-w-0">
                    <p className="font-display uppercase text-xl leading-none" style={{ color: '#111' }}>{feature.name}</p>
                    <span className="inline-block mt-2 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: badge.bg, color: badge.color }}>
                        {badge.label}
                    </span>
                    <p className="font-body text-sm mt-2" style={{ color: '#555' }}>{feature.description}</p>
                    {!usable && (
                        <p className="font-body text-sm mt-2 font-semibold" style={{ color: '#111' }}>
                            ¿Te gustó? Escribinos para dejarlo activado.
                        </p>
                    )}
                </div>
                <Switch
                    label={feature.name}
                    checked={status.active}
                    disabled={!usable || saving}
                    onChange={handleChange}
                />
            </div>
        </div>
    );
}

export default function AdminPremium() {
    const { rows, loaded, setEnabled } = usePremium();

    return (
        <div className="max-w-2xl mx-auto animate-fade-up pb-10">
            <div className="mb-6">
                <h1 className="font-display uppercase leading-none" style={{ fontSize: 'clamp(1.8rem, 5vw, 2.4rem)', color: '#111' }}>
                    Novedades
                </h1>
                <p className="font-body text-xs mt-0.5" style={{ color: '#555' }}>
                    Funciones nuevas para probar gratis. Prendelas o apagalas cuando quieras.
                </p>
            </div>

            {!loaded ? (
                <div className="flex flex-col gap-3">
                    {[...Array(2)].map((_, i) => (
                        <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ background: 'rgba(0,0,0,0.07)' }} />
                    ))}
                </div>
            ) : (
                <div className="flex flex-col gap-3">
                    {FEATURES.map(f => (
                        <FeatureCard key={f.key} feature={f} row={rows[f.key]} onToggle={setEnabled} />
                    ))}
                    <p className="flex items-center gap-1.5 font-body text-xs mt-2" style={{ color: '#666' }}>
                        <Sparkles className="w-3.5 h-3.5" /> Los cambios se ven en la web al recargar la página.
                    </p>
                </div>
            )}
        </div>
    );
}
