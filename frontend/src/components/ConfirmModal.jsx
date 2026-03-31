import React from 'react';
import { X } from 'lucide-react';
import Button from './Button';
import './ConfirmModal.css';

export default function ConfirmModal({
  isOpen,
  onClose,
  title,
  children,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  onConfirm,
  confirmVariant = 'primary',
}) {
  if (!isOpen) return null;

  const handleConfirm = async () => {
    try {
      await Promise.resolve(onConfirm());
      onClose();
    } catch {}
  };

  return (
    <div
      className="confirm-modal-overlay"
      role="presentation"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title" onClick={e => e.stopPropagation()}>
        <div className="confirm-modal__header">
          <h2 id="confirm-modal-title" className="confirm-modal__title">
            {title}
          </h2>
          <button type="button" className="confirm-modal__close" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>
        <div className="confirm-modal__body">{children}</div>
        <div className="confirm-modal__footer">
          <Button type="button" variant="outline" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button type="button" variant={confirmVariant === 'danger' ? 'danger' : 'primary'} onClick={handleConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
