import React from 'react';
import { X } from 'lucide-react';
import './Modal.css';

export default function Modal({ isOpen, onClose, title, children, contentClassName = '' }) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className={`modal-content${contentClassName ? ` ${contentClassName}` : ''}`}>
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          {children}
        </div>
      </div>
    </div>
  );
}
