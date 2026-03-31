import React from 'react';
import './Button.css';

export default function Button({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const baseClass = `btn btn-${variant} btn-${size} ${className}`;
  return (
    <button className={baseClass.trim()} {...props}>
      {children}
    </button>
  );
}
