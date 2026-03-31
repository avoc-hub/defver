import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../components/ToastStack.css';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const removeToast = useCallback(tid => {
    setToasts(prev => prev.filter(t => t.id !== tid));
  }, []);

  const showToast = useCallback(
    ({ message, variant = 'info', duration = 4000 }) => {
      const text = typeof message === 'string' ? message.trim() : '';
      if (!text) return null;
      const tid = ++idRef.current;
      setToasts(prev => [{ id: tid, message: text, variant }, ...prev]);
      if (duration > 0) {
        window.setTimeout(() => removeToast(tid), duration);
      }
      return tid;
    },
    [removeToast]
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="toast-stack" aria-live="polite">
          {toasts.map(t => (
            <div
              key={t.id}
              className={`toast-stack__item toast-stack__item--${t.variant === 'success' || t.variant === 'error' || t.variant === 'info' ? t.variant : 'info'}`}
              role="status"
            >
              {t.message}
            </div>
          ))}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de ToastProvider');
  return ctx;
}
