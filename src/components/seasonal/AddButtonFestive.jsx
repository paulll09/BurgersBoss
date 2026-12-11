// Seasonal decoration for the "+" add button: a short burst of gold sparkles each time it is tapped.

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

export function SparkleBurst({ trigger, distance = 31 }) {
    if (!trigger) return null;
    return (
        // A new key per tap remounts the burst, so the animation restarts every time.
        <span key={trigger} aria-hidden="true" className="sparkle-burst absolute inset-0 pointer-events-none">
            {RAYS.map((deg, i) => (
                <span
                    key={deg}
                    className="sparkle-ray absolute left-1/2 top-1/2"
                    style={{ '--ray': `${deg}deg`, '--dist': `${i % 2 ? distance * 0.75 : distance}px` }}
                >
                    <svg viewBox="0 0 24 24" width={i % 2 ? 7 : 9} height={i % 2 ? 7 : 9}>
                        <path d="M12 0C12.8 7 17 11.2 24 12C17 12.8 12.8 17 12 24C11.2 17 7 12.8 0 12C7 11.2 11.2 7 12 0Z" fill="#E0B25A" />
                    </svg>
                </span>
            ))}
        </span>
    );
}
