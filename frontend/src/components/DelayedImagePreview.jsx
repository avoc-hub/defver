import { useRef, useEffect, useCallback } from 'react';
import './DelayedImagePreview.css';

const DELAY_MS = 800;

export default function DelayedImagePreview({ src, children, onOpenPreview }) {
  const timerRef = useRef(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const onEnter = () => {
    clearTimer();
    if (!src) return;
    timerRef.current = setTimeout(() => {
      onOpenPreview?.(src);
    }, DELAY_MS);
  };

  const onLeave = () => {
    clearTimer();
  };

  return (
    <div className="delayed-image-preview__wrap" onMouseEnter={onEnter} onMouseLeave={onLeave}>
      {children}
    </div>
  );
}
