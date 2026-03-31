import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './PresetCarouselStrip.css';

export default function PresetCarouselStrip({ ariaLabel, itemCount, children }) {
  const ref = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const eps = 3;
    if (scrollWidth <= clientWidth + eps) {
      setCanLeft(false);
      setCanRight(false);
      return;
    }
    setCanLeft(scrollLeft > eps);
    setCanRight(scrollLeft + clientWidth < scrollWidth - eps);
  }, []);

  useLayoutEffect(() => {
    updateArrows();
  }, [updateArrows, itemCount]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => updateArrows());
    ro.observe(el);
    el.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);

    const handleWheel = e => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      const eps = 3;
      if (scrollWidth <= clientWidth + eps) return;
      const dy = e.deltaY;
      const dx = e.deltaX;
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      if (delta === 0) return;
      const maxLeft = Math.max(0, scrollWidth - clientWidth);
      const atStart = scrollLeft <= eps;
      const atEnd = scrollLeft >= maxLeft - eps;
      if (delta < 0 && atStart) return;
      if (delta > 0 && atEnd) return;
      e.preventDefault();
      el.scrollLeft = Math.min(maxLeft, Math.max(0, scrollLeft + delta));
    };
    el.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', updateArrows);
      el.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', updateArrows);
    };
  }, [updateArrows]);

  const scrollStep = dir => {
    const el = ref.current;
    if (!el) return;
    const w = el.clientWidth;
    el.scrollBy({ left: dir * Math.max(160, w * 0.75), behavior: 'smooth' });
  };

  return (
    <div className="settings-preset-carousel-outer">
      {canLeft ? (
        <button type="button" className="settings-preset-carousel-arrow" onClick={() => scrollStep(-1)} aria-label="Ver anteriores">
          <ChevronLeft size={18} strokeWidth={2} />
        </button>
      ) : null}
      <div ref={ref} className="settings-preset-carousel settings-preset-carousel--no-scrollbar" role="list" aria-label={ariaLabel}>
        {children}
      </div>
      {canRight ? (
        <button type="button" className="settings-preset-carousel-arrow" onClick={() => scrollStep(1)} aria-label="Ver siguientes">
          <ChevronRight size={18} strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}
