import React, { useRef, useEffect, useState } from 'react';
import { ListFilter } from 'lucide-react';

export default function SelectionFilterMenu({ selection, ordering }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const sel = selection && (selection.selected instanceof Set ? selection.selected : new Set());

  useEffect(() => {
    if (!open) return;
    const close = e => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const vis = selection?.visibleIds ?? [];
  const hasVis = vis.length > 0;
  const anySelected = sel && sel.size > 0;
  const allVisibleSelected = selection && hasVis && vis.every(id => sel.has(id));

  const selectAllVisible = () => selection.onChange(new Set(vis));
  const deselectAll = () => selection.onChange(new Set());
  const invertVisible = () => {
    const n = new Set(sel);
    vis.forEach(id => {
      if (n.has(id)) n.delete(id);
      else n.add(id);
    });
    selection.onChange(n);
  };

  const hasOrdering = ordering && Array.isArray(ordering.options) && ordering.options.length > 0;
  const hasSelection =
    Boolean(selection) &&
    typeof selection.onChange === 'function' &&
    Array.isArray(selection.visibleIds);

  return (
    <div className="selection-filter-menu" ref={rootRef}>
      <button
        type="button"
        className="selection-filter-menu__trigger"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <ListFilter size={16} strokeWidth={2} />
        <span>Filtro</span>
      </button>
      {open && (
        <div className="selection-filter-menu__panel" role="presentation">
          {hasOrdering && (
            <div className="selection-filter-menu__section">
              <div className="selection-filter-menu__section-title">Ordenación</div>
              {ordering.options.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  className={`selection-filter-menu__item${ordering.value === opt.id ? ' selection-filter-menu__item--active' : ''}`}
                  role="menuitemradio"
                  aria-checked={ordering.value === opt.id}
                  onClick={() => {
                    ordering.onChange(opt.id);
                    setOpen(false);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          {hasOrdering && hasSelection && <div className="selection-filter-menu__divider" aria-hidden />}
          {hasSelection && (
            <div className="selection-filter-menu__section">
              <div className="selection-filter-menu__section-title">
                {typeof selection.sectionTitle === 'string' && selection.sectionTitle.trim()
                  ? selection.sectionTitle.trim()
                  : 'Selección'}
              </div>
              <button
                type="button"
                className="selection-filter-menu__item"
                role="menuitem"
                disabled={!hasVis || allVisibleSelected}
                onClick={() => {
                  selectAllVisible();
                  setOpen(false);
                }}
              >
                Seleccionar todo
              </button>
              <button
                type="button"
                className="selection-filter-menu__item"
                role="menuitem"
                disabled={!anySelected}
                onClick={() => {
                  deselectAll();
                  setOpen(false);
                }}
              >
                Deseleccionar todo
              </button>
              <button
                type="button"
                className="selection-filter-menu__item"
                role="menuitem"
                disabled={!hasVis}
                onClick={() => {
                  invertVisible();
                  setOpen(false);
                }}
              >
                Invertir selección
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
