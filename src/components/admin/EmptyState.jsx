import { TONES } from './adminNav';

/* Shared empty state: toned icon tile, short title, one line saying what to do next. */
export default function EmptyState({ icon: Icon, tone = TONES.home, title, hint, children, compact = false }) {
    return (
        <div className={`${compact ? 'py-8' : 'py-14'} px-4 text-center flex flex-col items-center`}>
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: tone.tile }}>
                <Icon className="w-6 h-6" style={{ color: tone.dark }} />
            </div>
            <p className="font-display uppercase text-xl leading-none" style={{ color: '#111' }}>{title}</p>
            {hint && <p className="admin-sub mt-1.5 max-w-xs">{hint}</p>}
            {children && <div className="mt-4">{children}</div>}
        </div>
    );
}
