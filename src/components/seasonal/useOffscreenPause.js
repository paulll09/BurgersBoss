import { useEffect, useState } from 'react';

// Returns false while the element is off screen, so decorative animations can be paused.
export function useOnScreen(ref) {
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
        io.observe(el);
        return () => io.disconnect();
    }, [ref]);

    return visible;
}
