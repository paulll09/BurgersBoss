import { useRef } from 'react';
import { useOnScreen } from './useOffscreenPause';

// Gold garland that hangs from the navbar during the Christmas season.
// The string is one image and every ornament is a separate image, so each one can swing on its own.
// Positions are percentages of the 2340x624 source artwork.

const ORNAMENTS = [
    { src: 'adorno-1.webp', left: 5.171, top: 28.526, width: 6.453 },
    { src: 'adorno-2.webp', left: 12.821, top: 38.942, width: 5.983 },
    { src: 'adorno-3.webp', left: 21.282, top: 46.474, width: 6.41 },
    { src: 'adorno-4.webp', left: 30.427, top: 52.404, width: 5.256 },
    { src: 'adorno-5.webp', left: 38.59, top: 55.128, width: 6.923 },
    { src: 'adorno-6.webp', left: 48.761, top: 56.41, width: 3.632 },
    { src: 'adorno-7.webp', left: 55.214, top: 55.609, width: 5 },
    { src: 'adorno-8.webp', left: 63.419, top: 53.045, width: 5.812 },
    { src: 'adorno-9.webp', left: 72.479, top: 47.276, width: 5.299 },
    { src: 'adorno-10.webp', left: 80.128, top: 40.224, width: 5.855 },
    { src: 'adorno-11.webp', left: 87.863, top: 29.327, width: 5.47 },
];

// Varied timing so the ornaments never swing in sync.
const DURATIONS = [3.1, 2.7, 3.5, 2.9, 3.3, 2.6, 3.4, 2.8, 3.2, 3.6, 3.0];
const BASE = '/seasonal/guirnalda/';

// The shadow lives on each image, not on the moving container, so it is painted once
// and the browser only has to rotate the already-painted layers.
const SHADOW = 'drop-shadow(0 6px 10px rgba(0,0,0,0.45))';

export default function ChristmasGarland({ style }) {
    const ref = useRef(null);
    // Pause every animation while the garland is off screen.
    const visible = useOnScreen(ref);

    return (
        <div
            ref={ref}
            aria-hidden="true"
            className={`animate-garland-sway absolute left-1/2 select-none pointer-events-none${visible ? '' : ' garland-paused'}`}
            style={{ aspectRatio: '2340 / 624', ...style }}
        >
            <img
                src={`${BASE}guirnalda-hilo.webp`}
                alt=""
                className="absolute inset-0 w-full h-full"
                style={{ filter: SHADOW }}
                draggable="false"
                loading="eager"
                decoding="async"
            />
            {ORNAMENTS.map((o, i) => (
                <img
                    key={o.src}
                    src={`${BASE}${o.src}`}
                    alt=""
                    className="animate-ornament-swing absolute h-auto"
                    style={{
                        left: `${o.left}%`,
                        top: `${o.top}%`,
                        width: `${o.width}%`,
                        filter: SHADOW,
                        animationDuration: `${DURATIONS[i]}s`,
                        animationDelay: `-${(i * 0.73) % DURATIONS[i]}s`,
                    }}
                    draggable="false"
                    loading="eager"
                    decoding="async"
                />
            ))}
        </div>
    );
}
