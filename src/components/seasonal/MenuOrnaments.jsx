import { useRef } from 'react';
import { useOnScreen } from './useOffscreenPause';

// Green ornaments hanging on each side of the "Nuestro Menú" heading.
// Each image includes its thread, centred, so it swings from its top-centre.
const SIDES = [
    { src: '/seasonal/esfera-copo.webp', side: 'left', duration: 3.3, delay: -1.2 },
    { src: '/seasonal/esfera-estrellas.webp', side: 'right', duration: 3.7, delay: -0.4 },
];

export default function MenuOrnaments() {
    const ref = useRef(null);
    const visible = useOnScreen(ref);

    return (
        <div
            ref={ref}
            aria-hidden="true"
            className={`absolute inset-x-0 top-0 select-none pointer-events-none${visible ? '' : ' garland-paused'}`}
        >
            {SIDES.map((o) => (
                <img
                    key={o.src}
                    src={o.src}
                    alt=""
                    className="animate-ornament-swing absolute top-0"
                    draggable="false"
                    loading="lazy"
                    decoding="async"
                    style={{
                        [o.side]: 'clamp(14px, 7vw, 120px)',
                        width: 'clamp(40px, 9vw, 64px)',
                        height: 'auto',
                        animationDuration: `${o.duration}s`,
                        animationDelay: `${o.delay}s`,
                        filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.18))',
                    }}
                />
            ))}
        </div>
    );
}
