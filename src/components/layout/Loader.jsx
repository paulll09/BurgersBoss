import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useChristmasTheme } from '../../hooks/useChristmasTheme';

const LOADING_DOTS = (
    <span className="flex gap-[3px] ml-1 mb-[1px]">
        <span className="animate-dot-1">.</span>
        <span className="animate-dot-2">.</span>
        <span className="animate-dot-3">.</span>
    </span>
);

export default function Loader({ onComplete }) {
    const christmas = useChristmasTheme();

    useEffect(() => {
        const t = setTimeout(() => onComplete?.(), 1400);
        return () => clearTimeout(t);
    }, []);

    return (
        <motion.div
            className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden"
            style={{ background: '#000' }}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
        >
            {christmas ? (
                // Christmas: logo reveal over a warm gold glow, with gold specks drifting down
                <>
                    <div aria-hidden="true" className="xmas-specks slow pointer-events-none" />
                    <div aria-hidden="true" className="xmas-specks pointer-events-none" />
                    <div className="relative flex flex-col items-center">
                        <div
                            aria-hidden="true"
                            className="absolute left-1/2 top-1/2 animate-xmas-glow pointer-events-none"
                            style={{
                                width: '360px',
                                height: '360px',
                                marginLeft: '-180px',
                                marginTop: '-200px',
                                borderRadius: '50%',
                                background: 'radial-gradient(circle, rgba(232,170,80,0.22) 0%, rgba(232,170,80,0.08) 40%, transparent 70%)',
                            }}
                        />
                        <img
                            src="/seasonal/logo-navidad.webp"
                            alt="Burgers Boss"
                            className="relative object-contain animate-xmas-logo-in"
                            style={{ width: '170px', height: 'auto' }}
                            draggable="false"
                        />
                        <p
                            className="relative mt-6 text-xs font-display tracking-[0.35em] uppercase flex items-end gap-0.5"
                            style={{ color: 'rgba(232,199,122,0.75)' }}
                        >
                            Cargando Menú
                            {LOADING_DOTS}
                        </p>
                    </div>
                </>
            ) : (
                <div className="flex flex-col items-center">
                    <img
                        src="/LogoBurgersBossSinFondo.webp"
                        alt="Burgers Boss"
                        className="object-contain animate-loader-bounce"
                        style={{ width: '140px', height: 'auto' }}
                        draggable="false"
                    />
                    <p className="mt-6 text-white/50 text-xs font-display tracking-[0.35em] uppercase flex items-end gap-0.5">
                        Cargando Menú
                        {LOADING_DOTS}
                    </p>
                </div>
            )}
        </motion.div>
    );
}
