import React, { useRef, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './TruncatedCardTitle.css';

const IDLE_MS = 700;

function placeTip(el) {
  const r = el.getBoundingClientRect();
  const maxW = 360;
  const pad = 8;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  let left = r.left;
  if (left + maxW + pad > vw) left = Math.max(pad, vw - maxW - pad);
  left = Math.max(pad, left);
  return { left, top: r.bottom + 6, maxW };
}

export default function TruncatedCardTitle({ text, strikeThrough = false, areaClassName = '', asMeta = false }) {
  const hRef = useRef(null);
  const timerRef = useRef(null);
  const [bubble, setBubble] = useState(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideBubble = useCallback(() => {
    clearTimer();
    setBubble(null);
  }, [clearTimer]);

  const scheduleBubble = useCallback(() => {
    clearTimer();
    const raw = typeof text === 'string' ? text : '';
    if (!raw.trim()) return;

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const el = hRef.current;
      if (!el) return;
      if (el.scrollWidth <= el.clientWidth + 1) return;
      setBubble({ text: raw, ...placeTip(el) });
    }, IDLE_MS);
  }, [clearTimer, text]);

  const onEnter = useCallback(() => {
    scheduleBubble();
  }, [scheduleBubble]);

  const onMove = useCallback(() => {
    setBubble(null);
    scheduleBubble();
  }, [scheduleBubble]);

  const onLeave = useCallback(() => {
    hideBubble();
  }, [hideBubble]);

  useEffect(() => {
    hideBubble();
  }, [text, hideBubble]);

  useEffect(() => {
    const onResize = () => hideBubble();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [hideBubble]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const display = typeof text === 'string' && text.trim() ? text : '—';

  return (
    <>
      <div
        className={`folder-card__title-area${areaClassName ? ` ${areaClassName}` : ''}`}
        onMouseEnter={onEnter}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
      >
        {asMeta ? (
          <div ref={hRef} className="folder-card__case-id">
            {display}
          </div>
        ) : (
          <h3
            ref={hRef}
            className={`folder-card__title${strikeThrough ? ' folder-card__title--strike' : ''}`}
          >
            {display}
          </h3>
        )}
      </div>
      {bubble &&
        createPortal(
          <div
            className="card-title-tip"
            style={{ left: bubble.left, top: bubble.top, maxWidth: bubble.maxW }}
            role="tooltip"
          >
            {bubble.text}
          </div>,
          document.body
        )}
    </>
  );
}
