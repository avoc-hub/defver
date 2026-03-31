import React, { useState, useEffect, useMemo } from 'react';
import { Search, LayoutGrid, List, RotateCcw, Trash2 } from 'lucide-react';
import api from '../api';
import Card from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';
import SelectionFilterMenu from '../components/SelectionFilterMenu';
import TruncatedCardTitle from '../components/TruncatedCardTitle';
import ConfirmModal from '../components/ConfirmModal';
import { sortTime } from '../utils/sortHelpers';
import { useToast } from '../context/ToastContext';
import './MySpace.css';

function trashConfirmCopy(d) {
  if (!d) return { title: '', body: '', confirmLabel: 'Confirmar', confirmVariant: 'primary' };
  switch (d.kind) {
    case 'restoreAll':
      return {
        title: 'Restaurar todo',
        body: '¿Restaurar todos los elementos de la papelera?',
        confirmLabel: 'Restaurar',
        confirmVariant: 'primary',
      };
    case 'restoreSelected': {
      const n = d.keys.length;
      return {
        title: 'Restaurar selección',
        body: `¿Restaurar ${n} elemento${n === 1 ? '' : 's'} seleccionado${n === 1 ? '' : 's'}?`,
        confirmLabel: 'Restaurar',
        confirmVariant: 'primary',
      };
    }
    case 'emptyTrash':
      return {
        title: 'Vaciar papelera',
        body: '¿Vaciar la papelera? Se eliminarán permanentemente todos los elementos. Esta acción no se puede deshacer.',
        confirmLabel: 'Vaciar papelera',
        confirmVariant: 'danger',
      };
    case 'permanentDelete':
      return {
        title: 'Eliminar permanentemente',
        body: '¿Eliminar permanentemente este elemento? No podrás recuperarlo.',
        confirmLabel: 'Eliminar',
        confirmVariant: 'danger',
      };
    case 'permanentDeleteSelected': {
      const n = d.keys.length;
      return {
        title: 'Eliminar selección permanentemente',
        body: `¿Eliminar permanentemente ${n} elemento${n === 1 ? '' : 's'}? No podrás recuperarlos.`,
        confirmLabel: 'Eliminar',
        confirmVariant: 'danger',
      };
    }
    default:
      return { title: '', body: '', confirmLabel: 'Confirmar', confirmVariant: 'primary' };
  }
}

export default function Trash() {
  const { showToast } = useToast();
  const [items, setItems] = useState({ cases: [], folders: [] });
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [trashSort, setTrashSort] = useState('trash-date-desc');
  const [confirmDialog, setConfirmDialog] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const validKeys = new Set([
      ...items.folders.map(f => `folders:${f._id}`),
      ...items.cases.map(c => `cases:${c._id}`),
    ]);
    setSelectedKeys(prev => {
      const next = new Set();
      for (const k of prev) {
        if (validKeys.has(k)) next.add(k);
      }
      if (next.size === prev.size && [...prev].every(k => next.has(k))) return prev;
      return next;
    });
  }, [items]);

  const fetchData = async () => {
    try {
      const res = await api.get('/trash');
      setItems(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const runTrashConfirmAction = async () => {
    if (!confirmDialog) return;
    try {
      if (confirmDialog.kind === 'restoreAll') {
        await api.post('/trash/restore');
        setSelectedKeys(new Set());
        setSelectionMode(false);
        fetchData();
        return;
      }
      if (confirmDialog.kind === 'restoreSelected') {
        await Promise.all(
          confirmDialog.keys.map(key => {
            const [type, id] = key.split(':');
            return api.put(`/${type}/${id}`, { isDeleted: false });
          })
        );
        setSelectedKeys(new Set());
        setSelectionMode(false);
        fetchData();
        return;
      }
      if (confirmDialog.kind === 'emptyTrash') {
        await api.delete('/trash/empty');
        setSelectedKeys(new Set());
        setSelectionMode(false);
        fetchData();
        return;
      }
      if (confirmDialog.kind === 'permanentDelete') {
        await api.delete(`/${confirmDialog.apiType}/${confirmDialog.id}?permanent=true`);
        fetchData();
        return;
      }
      if (confirmDialog.kind === 'permanentDeleteSelected') {
        await Promise.all(
          confirmDialog.keys.map(key => {
            const [type, id] = key.split(':');
            return api.delete(`/${type}/${id}?permanent=true`);
          })
        );
        setSelectedKeys(new Set());
        setSelectionMode(false);
        fetchData();
        return;
      }
    } catch (e) {
      console.error(e);
      const msg = e?.response?.data?.error || e?.message || 'No se pudo completar la acción';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
      throw e;
    }
  };

  const restoreItem = async (e, type, id) => {
    e.stopPropagation();
    try {
      await api.put(`/${type}/${id}`, { isDeleted: false });
      fetchData();
    } catch (err) {
      console.error(err);
      const msg = err?.response?.data?.error || err?.message || 'No se pudo restaurar';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    }
  };

  const openPermanentDeleteDialog = (e, apiType, id) => {
    e.stopPropagation();
    setConfirmDialog({ kind: 'permanentDelete', apiType, id });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const allItems = [
    ...items.folders.map(f => ({ ...f, type: 'folders', displayName: f.name })),
    ...items.cases.map(c => ({ ...c, type: 'cases', displayName: c.projectName || c.title }))
  ];

  const filteredItems = allItems.filter(item => item.displayName.toLowerCase().includes(search.toLowerCase()));

  const itemKey = item => `${item.type}:${item._id}`;

  const sortedFilteredItems = useMemo(() => {
    const list = [...filteredItems];
    list.sort((a, b) => {
      const nameA = (a.displayName || '').toLowerCase();
      const nameB = (b.displayName || '').toLowerCase();
      const dateA = sortTime(a.updatedAt || a.createdAt);
      const dateB = sortTime(b.updatedAt || b.createdAt);
      const folderFirst = (t) => (t === 'folders' ? 0 : 1);
      const caseFirst = (t) => (t === 'cases' ? 0 : 1);
      switch (trashSort) {
        case 'trash-date-desc':
          return dateB - dateA;
        case 'trash-date-asc':
          return dateA - dateB;
        case 'trash-name-asc':
          return nameA.localeCompare(nameB, 'es');
        case 'trash-name-desc':
          return nameB.localeCompare(nameA, 'es');
        case 'trash-type-folder': {
          const oa = folderFirst(a.type);
          const ob = folderFirst(b.type);
          if (oa !== ob) return oa - ob;
          return nameA.localeCompare(nameB, 'es');
        }
        case 'trash-type-case': {
          const oa = caseFirst(a.type);
          const ob = caseFirst(b.type);
          if (oa !== ob) return oa - ob;
          return nameA.localeCompare(nameB, 'es');
        }
        default:
          return 0;
      }
    });
    return list;
  }, [filteredItems, trashSort]);

  const visibleKeys = sortedFilteredItems.map(itemKey);

  const toggleItemSelect = key => {
    setSelectedKeys(prev => {
      const n = new Set(prev);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  };

  const trashModalCopy = trashConfirmCopy(confirmDialog);

  return (
    <div className="page-stack">
      <div className="page-header" style={{ gap: 'var(--s-4)', margin: 0 }}>
        <div className="search-bar-container" style={{ flex: 1, maxWidth: 'none' }}>
          <Search size={16} className="search-icon" />
          <Input placeholder="Buscar en papelera..." value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" style={{ height: 36 }} />
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-4)', flexWrap: 'wrap' }}>
          <div className="view-toggles" style={{ height: 36 }}>
            <button className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`} onClick={() => setViewMode('grid')}><LayoutGrid size={16} /></button>
            <button className={`view-btn ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')}><List size={16} /></button>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (selectionMode) {
                setSelectedKeys(new Set());
                setSelectionMode(false);
              } else {
                setSelectionMode(true);
              }
            }}
            style={{ height: 36, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}
          >
            {selectionMode ? 'DESHABILITAR SELECCIÓN' : 'HABILITAR SELECCIÓN'}
          </Button>
          <SelectionFilterMenu
            ordering={{
              value: trashSort,
              onChange: setTrashSort,
              options: [
                { id: 'trash-date-desc', label: 'Fecha: más recientes' },
                { id: 'trash-date-asc', label: 'Fecha: más antiguas' },
                { id: 'trash-name-asc', label: 'Nombre A → Z' },
                { id: 'trash-name-desc', label: 'Nombre Z → A' },
                { id: 'trash-type-folder', label: 'Tipo: carpetas primero' },
                { id: 'trash-type-case', label: 'Tipo: casos primero' }
              ]
            }}
            selection={
              selectionMode
                ? {
                    visibleIds: visibleKeys,
                    selected: selectedKeys,
                    onChange: setSelectedKeys,
                    sectionTitle: 'Selección en papelera'
                  }
                : null
            }
          />
          {selectedKeys.size === 0 ? (
            <Button type="button" onClick={() => setConfirmDialog({ kind: 'restoreAll' })} variant="outline" style={{ height: 36 }}>
              Restaurar todo
            </Button>
          ) : (
            <>
              <Button
                type="button"
                onClick={() => setConfirmDialog({ kind: 'restoreSelected', keys: [...selectedKeys] })}
                variant="outline"
                style={{ height: 36 }}
              >
                Restaurar seleccionados ({selectedKeys.size})
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => setConfirmDialog({ kind: 'permanentDeleteSelected', keys: [...selectedKeys] })}
                style={{ height: 36, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}
              >
                Eliminar seleccionados ({selectedKeys.size})
              </Button>
            </>
          )}
          <Button type="button" onClick={() => setConfirmDialog({ kind: 'emptyTrash' })} variant="danger" style={{ height: 36 }}>
            Vaciar la papelera
          </Button>
        </div>
      </div>

      <div className="content-section">
        <div className={`tile-container ${viewMode}`}>
          {sortedFilteredItems.map(item => {
            const key = itemKey(item);
            return (
            <div
              key={key}
              className={`folder-card-tile${selectedKeys.has(key) ? ' folder-card-tile--selected' : ''}`}
            >
            <Card
              className="folder-card group"
              onClick={e => {
                if (e.target.closest('button')) return;
                if (!selectionMode) return;
                e.preventDefault();
                toggleItemSelect(key);
              }}
              style={{ padding: 0, borderLeft: `4px solid ${item.color || 'var(--default-folder-accent)'}`, gap: 0, cursor: 'default' }}
            >
              <div className="folder-card__inner">
                <div className="folder-card__title-row">
                  <TruncatedCardTitle text={item.displayName} strikeThrough />
                  <div className="folder-actions" style={{ position: 'static' }}>
                    <button className="action-btn" title="Restaurar" onClick={(e) => restoreItem(e, item.type, item._id)}><RotateCcw size={14} /></button>
                    <button className="action-btn danger" title="Eliminar permanentemente" onClick={(e) => openPermanentDeleteDialog(e, item.type, item._id)}><Trash2 size={14} /></button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="folder-card__badge folder-card__badge--alert">
                    ELIMINADO
                  </span>

                  <span className="folder-card__date-pill">
                    {formatDate(item.updatedAt || item.createdAt)}
                  </span>
                </div>
              </div>
            </Card>
            </div>
          );
          })}
          {filteredItems.length === 0 && (
            <div className="list-empty-placeholder" role="status">
              La papelera está completamente vacía.
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmDialog != null}
        onClose={() => setConfirmDialog(null)}
        title={trashModalCopy.title}
        confirmLabel={trashModalCopy.confirmLabel}
        cancelLabel="Cancelar"
        confirmVariant={trashModalCopy.confirmVariant}
        onConfirm={runTrashConfirmAction}
      >
        <p style={{ margin: 0 }}>{trashModalCopy.body}</p>
      </ConfirmModal>
    </div>
  );
}
