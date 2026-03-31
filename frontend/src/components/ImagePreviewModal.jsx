import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './Modal.css';
import './DelayedImagePreview.css';

export default function ImagePreviewModal({ src, onClose }) {
  useEffect(() => {
    if (!src) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [src]);

  useEffect(() => {
    if (!src) return;
    const onKey = e => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return createPortal(
    <div
      className="modal-overlay delayed-image-preview__overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Vista previa de imagen"
    >
      <div className="modal-content delayed-image-preview__modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Vista previa</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">
            <X size={16} strokeWidth={2} />
          </button>
        </div>
        <div className="modal-body delayed-image-preview__body">
          <img src={src} alt="" className="delayed-image-preview__img" />
        </div>
      </div>
    </div>,
    document.body
  );
}
