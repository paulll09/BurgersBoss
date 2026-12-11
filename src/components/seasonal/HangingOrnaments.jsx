import { useRef } from 'react';
import { useOnScreen } from './useOffscreenPause';

// Two ornaments hanging from the top edge of a section.
// Each image already includes its gold thread, centred on the ornament's cap,
// so it swings from the exact top-centre of the image.
const ITEMS = [
    { src: '/seasonal/colgante-esfera.webp', width: 64, duration: 3.4, delay: -0.8 },
    { src: '/seasonal/colgante-estrella.webp', width: 46, duration: 2.9, delay: -1.9 },
];

export default function HangingOrnaments({ className = '', style }) {
    const ref = useRef(null);
    const visible = useOnScreen(ref);

    return (
        <div
            ref={ref}
            aria-hidden="true"
            className={`absolute top-0 flex items-start select-none pointer-events-none${visible ? '' : ' garland-paused'} ${className}`}
            style={style}
        >
            {ITEMS.map((item) => (
                <img
                    key={item.src}
                    src={item.src}
                    alt=""
                    className="animate-ornament-swing block"
                    draggable="false"
                    loading="lazy"
                    decoding="async"
                    style={{
                        width: `${item.width}px`,
                        height: 'auto',
                        animationDuration: `${item.duration}s`,
                        animationDelay: `${item.delay}s`,
                        filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.18))',
                    }}
                />
            ))}
        </div>
    );
}
