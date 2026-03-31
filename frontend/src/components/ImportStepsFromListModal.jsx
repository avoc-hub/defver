import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import { useToast } from '../context/ToastContext';
import { parseTemplateStepLines, stepsToNumberedText } from '../utils/parseTemplateStepLines';
import './ImportStepsFromListModal.css';

export default function ImportStepsFromListModal({ isOpen, onClose, onApplyTitles }) {
  const { showToast } = useToast();
  const [text, setText] = useState('');

  useEffect(() => {
    if (isOpen) setText('');
  }, [isOpen]);

  const handleApply = () => {
    const titles = parseTemplateStepLines(text);
    if (titles.length === 0) {
      showToast({
        variant: 'error',
        message: 'Pega o escribe al menos una línea con texto de paso.',
        duration: 4000
      });
      return;
    }
    onApplyTitles(titles);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Importar desde listas" contentClassName="modal-content--wide">
      <div className="import-steps-from-list">
        <p className="import-steps-from-list__hint">
          Una línea por paso. Puedes usar <code className="import-steps-from-list__code">1. Texto</code>,{' '}
          <code className="import-steps-from-list__code">2) Otro</code> o <code className="import-steps-from-list__code">3 -</code>; el
          prefijo numérico no se guarda en el título. Al aplicar la plantilla al crear o editar un caso, cada línea genera un paso (solo
          título, sin imágenes).
        </p>
        <label className="import-steps-from-list__label" htmlFor="import-steps-from-list-ta">
          Lista numerada
        </label>
        <textarea
          id="import-steps-from-list-ta"
          className="import-steps-from-list__textarea app-scrollbar"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={`1. Abrir la aplicación\n2. Introducir credenciales\n3. Pulsar entrar`}
          spellCheck={false}
        />
        <div className="import-steps-from-list__actions">
          <Button type="button" variant="outline" onClick={onClose} style={{ height: 36 }}>
            Cancelar
          </Button>
          <Button type="button" onClick={handleApply} style={{ height: 36 }}>
            Aplicar importación
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function titlesToTemplateBody(titles) {
  return stepsToNumberedText(titles.map(t => ({ title: t })));
}
