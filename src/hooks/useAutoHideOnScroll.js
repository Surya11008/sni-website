import { useState, useEffect, useRef } from 'react';

/**
 * Returns true when headers/bars should be hidden while scrolling down
 * (pushing content up), and false when scrolling up or near the top.
 */
export default function useAutoHideOnScroll({ threshold = 10, topOffset = 48 } = {}) {
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);
  const tickingRef = useRef(false);

  useEffect(() => {
    lastYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;

    const update = () => {
      const y = window.scrollY || 0;
      const diff = y - lastYRef.current;

      if (y <= topOffset) {
        setHidden(false);
        lastYRef.current = y;
      } else if (diff > threshold) {
        setHidden(true);
        lastYRef.current = y;
      } else if (diff < -threshold) {
        setHidden(false);
        lastYRef.current = y;
      }
      tickingRef.current = false;
    };

    const onScroll = () => {
      if (!tickingRef.current) {
        tickingRef.current = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold, topOffset]);

  return hidden;
}
