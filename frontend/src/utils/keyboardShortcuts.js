export function isFormFieldFocused() {
  const el = document.activeElement;
  if (!el || el === document.body) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.getAttribute?.('contenteditable') === 'true') return true;
  return false;
}

export const SHORTCUT_SECTIONS = [
  {
    title: 'Navegación',
    items: [
      { keys: 'Alt + Mayús + 1', label: 'Ir a Carpetas' },
      { keys: 'Alt + Mayús + 2', label: 'Ir a Casos' },
      { keys: 'Alt + Mayús + 3', label: 'Ir a Papelera' },
      { keys: 'Alt + Mayús + 4', label: 'Ir a Configuración' }
    ]
  },
  {
    title: 'Acciones',
    items: [
      { keys: 'Alt + Mayús + N', label: 'Nuevo caso' },
      { keys: 'Alt + Mayús + C', label: 'Nueva carpeta' },
      { keys: 'Alt + Mayús + P', label: 'Nueva plantilla de pasos' },
      { keys: 'Alt + Mayús + B', label: 'Contraer o expandir menú lateral' }
    ]
  },
  {
    title: 'General',
    items: [
      { keys: 'Mayús + I', label: 'Mostrar u ocultar atajos' },
      { keys: 'Esc', label: 'Cerrar menús desplegables' }
    ]
  }
];
