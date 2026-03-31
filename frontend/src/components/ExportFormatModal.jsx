import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import Button from './Button';
import './ExportFormatModal.css';

export default function ExportFormatModal({ isOpen, onClose, onConfirm, title, intro, busy }) {
  const [format, setFormat] = useState('docx');

  useEffect(() => {
    if (isOpen) setFormat('docx');
  }, [isOpen]);

  const handleConfirm = () => {
    onConfirm(format);
  };

  return (
    <Modal isOpen={isOpen} onClose={busy ? () => {} : onClose} title={title || 'Exportar'}>
      {intro ? <p className="export-modal__intro">{intro}</p> : null}
      <div className="export-modal__options" role="radiogroup" aria-label="Formato de exportación">
        <label
          className={`export-modal__option${format === 'docx' ? ' export-modal__option--active' : ''}`}
        >
          <input
            type="radio"
            name="export-format"
            value="docx"
            checked={format === 'docx'}
            onChange={() => setFormat('docx')}
            disabled={busy}
          />
          <span className="export-modal__option-body">
            <span className="export-modal__option-title">Word (.docx)</span>
            <span className="export-modal__option-desc">
              Documento editable con metadatos, pasos e imágenes incrustadas.
            </span>
          </span>
        </label>
        <label
          className={`export-modal__option${format === 'html' ? ' export-modal__option--active' : ''}`}
        >
          <input
            type="radio"
            name="export-format"
            value="html"
            checked={format === 'html'}
            onChange={() => setFormat('html')}
            disabled={busy}
          />
          <span className="export-modal__option-body">
            <span className="export-modal__option-title">HTML</span>
            <span className="export-modal__option-desc">
              Un solo archivo, sin dependencias; se abre en el navegador y es adaptable a móvil.
            </span>
          </span>
        </label>
      </div>
      <div className="export-modal__footer">
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="button" onClick={handleConfirm} disabled={busy}>
          {busy ? 'Exportando…' : 'Exportar'}
        </Button>
      </div>
    </Modal>
  );
}
