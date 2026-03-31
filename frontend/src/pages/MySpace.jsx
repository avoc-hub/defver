import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Plus, Search, LayoutGrid, List, Edit2, Trash2, Download } from 'lucide-react';
import api from '../api';
import Card from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import PresetCarouselStrip from '../components/PresetCarouselStrip';
import SelectionFilterMenu from '../components/SelectionFilterMenu';
import TruncatedCardTitle from '../components/TruncatedCardTitle';
import { useToast } from '../context/ToastContext';
import { useAppSettings } from '../context/AppSettingsContext';
import { sortTime } from '../utils/sortHelpers';
import { validateFolderName, folderNameErrorMessage } from '../utils/folderValidation';
import { ESTADO_PALETTE_DEFAULTS, normalizeEstadoCustomColors } from '../utils/estadoPresets';
import './MySpace.css';

const SELECTION_INFO =
  'Modo selección activo. En el menú Filtro puedes seleccionar todo, deseleccionar o invertir la selección.';

export default function MySpace() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const [folders, setFolders] = useState([]);
  const [cases, setCases] = useState([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState('#C7C7CC');
  const [viewMode, setViewMode] = useState('grid');
  const [search, setSearch] = useState('');

  const [isEditModalOpen, setEditModalOpen] = useState(false);
  const [editFolderId, setEditFolderId] = useState(null);
  const [editFolderName, setEditFolderName] = useState('');
  const [editFolderColor, setEditFolderColor] = useState('#C7C7CC');
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [folderSort, setFolderSort] = useState('folder-date-desc');
  const [folderExportBusy, setFolderExportBusy] = useState(false);
  const [folderIdPendingDelete, setFolderIdPendingDelete] = useState(null);
  const [bulkDeleteFolderIds, setBulkDeleteFolderIds] = useState(null);

  const { settings } = useAppSettings();
  const folderPaletteCustom = useMemo(
    () => normalizeEstadoCustomColors(settings?.estadoCustomColors),
    [settings?.estadoCustomColors]
  );

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    if (location.state?.openNewFolderModal) {
      setModalOpen(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);

  const fetchData = async () => {
    try {
      const [foldersRes, casesRes] = await Promise.all([api.get('/folders'), api.get('/cases')]);
      setFolders(foldersRes.data);
      setCases(casesRes.data);
    } catch (error) {
      console.error(error);
      const msg = error?.apiUserMessage || error?.response?.data?.error || error?.message || 'No se pudieron cargar carpetas y casos.';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    }
  };

  const folderApiErrorToast = (error) => {
    const code = error?.response?.data?.error;
    const map = {
      EMPTY_FOLDER_NAME: folderNameErrorMessage('empty'),
      FOLDER_NAME_CHARS: folderNameErrorMessage('chars'),
      INVALID_FOLDER_NAME: folderNameErrorMessage('chars')
    };
    const message = map[code] || error?.response?.data?.error || error?.message;
    if (message) {
      showToast({ variant: 'error', message: String(message), duration: 5000 });
    } else {
      console.error(error);
      showToast({ variant: 'error', message: 'No se pudo completar la operación con la carpeta.', duration: 5000 });
    }
  };

  const createFolder = async (e) => {
    e.preventDefault();
    const v = validateFolderName(newFolderName);
    if (!v.ok) {
      showToast({ variant: 'error', message: folderNameErrorMessage(v.key) });
      return;
    }
    try {
      await api.post('/folders', { name: v.name, color: newFolderColor });
      setNewFolderName('');
      setNewFolderColor('#C7C7CC');
      setModalOpen(false);
      fetchData();
      showToast({ variant: 'success', message: 'Carpeta creada correctamente.', duration: 3500 });
    } catch (error) {
      folderApiErrorToast(error);
    }
  };

  const openEditModal = (folder) => {
    setEditFolderId(folder._id);
    setEditFolderName(folder.name);
    setEditFolderColor(folder.color || '#C7C7CC');
    setEditModalOpen(true);
  };

  const updateFolder = async (e) => {
    e.preventDefault();
    const v = validateFolderName(editFolderName);
    if (!v.ok) {
      showToast({ variant: 'error', message: folderNameErrorMessage(v.key) });
      return;
    }
    try {
      await api.put(`/folders/${editFolderId}`, { name: v.name, color: editFolderColor });
      setEditModalOpen(false);
      fetchData();
      showToast({ variant: 'success', message: 'Carpeta actualizada correctamente.', duration: 3500 });
    } catch (error) {
      folderApiErrorToast(error);
    }
  };

  const handleDeleteFolderConfirm = async () => {
    if (!folderIdPendingDelete) return;
    try {
      await api.delete(`/folders/${folderIdPendingDelete}`);
      fetchData();
      showToast({ variant: 'success', message: 'Carpeta eliminada correctamente.', duration: 3500 });
    } catch (error) {
      folderApiErrorToast(error);
      throw error;
    }
  };

  const handleBulkDeleteFoldersConfirm = async () => {
    const ids = bulkDeleteFolderIds;
    if (!ids?.length) return;
    const n = ids.length;
    try {
      await Promise.all(ids.map(id => api.delete(`/folders/${id}`)));
      setBulkDeleteFolderIds(null);
      setSelectedIds(new Set());
      setSelectionMode(false);
      fetchData();
      showToast({
        variant: 'success',
        message: n === 1 ? 'Carpeta eliminada correctamente.' : `${n} carpetas eliminadas correctamente.`,
        duration: 3500,
      });
    } catch (error) {
      folderApiErrorToast(error);
      throw error;
    }
  };

  const renderColorSelect = (selectedColor, onSelect) => {
    const custom = folderPaletteCustom;
    const n = ESTADO_PALETTE_DEFAULTS.length + custom.length;
    return (
      <div className="myspace-folder-color-carousel">
        <PresetCarouselStrip ariaLabel="Color de carpeta" itemCount={n}>
          {ESTADO_PALETTE_DEFAULTS.map(c => (
            <button
              key={`base-${c}`}
              type="button"
              className={`myspace-folder-palette-swatch ${selectedColor === c ? 'myspace-folder-palette-swatch--selected' : ''}`}
              style={{ backgroundColor: c }}
              onClick={() => onSelect(c)}
              aria-label={`Color ${c}`}
              aria-pressed={selectedColor === c}
            />
          ))}
          {custom.map(c => (
            <button
              key={`custom-${c}`}
              type="button"
              className={`myspace-folder-palette-swatch ${selectedColor === c ? 'myspace-folder-palette-swatch--selected' : ''}`}
              style={{ backgroundColor: c }}
              onClick={() => onSelect(c)}
              aria-label={`Color ${c}`}
              aria-pressed={selectedColor === c}
            />
          ))}
        </PresetCarouselStrip>
      </div>
    );
  };

  const filteredFolders = folders.filter(f => f.name.toLowerCase().includes(search.toLowerCase()));

  const sortedFilteredFolders = useMemo(() => {
    const list = [...filteredFolders];
    list.sort((a, b) => {
      const ca = cases.filter(c => c.folderId === a._id).length;
      const cb = cases.filter(c => c.folderId === b._id).length;
      const nameA = (a.name || '').toLowerCase();
      const nameB = (b.name || '').toLowerCase();
      const dateA = sortTime(a.updatedAt || a.createdAt);
      const dateB = sortTime(b.updatedAt || b.createdAt);
      switch (folderSort) {
        case 'folder-date-desc':
          return dateB - dateA;
        case 'folder-date-asc':
          return dateA - dateB;
        case 'folder-name-asc':
          return nameA.localeCompare(nameB, 'es');
        case 'folder-name-desc':
          return nameB.localeCompare(nameA, 'es');
        case 'folder-cases-desc':
          return cb - ca;
        case 'folder-cases-asc':
          return ca - cb;
        default:
          return 0;
      }
    });
    return list;
  }, [filteredFolders, cases, folderSort]);

  const visibleFolderIds = sortedFilteredFolders.map(f => f._id);

  const toggleFolderSelect = folderId => {
    setSelectedIds(prev => {
      const n = new Set(prev);
      if (n.has(folderId)) n.delete(folderId);
      else n.add(folderId);
      return n;
    });
  };

  const handleExportFolder = async folder => {
    const folderCases = cases.filter(c => c.folderId === folder._id);
    if (folderCases.length === 0) {
      showToast({ variant: 'info', message: 'No hay casos en esta carpeta para exportar.' });
      return;
    }
    setFolderExportBusy(true);
    try {
      const { exportFolderAsZip } = await import('../utils/exportRun');
      await exportFolderAsZip(folder, folderCases);
      showToast({ variant: 'success', message: 'ZIP generado correctamente.', duration: 3500 });
    } catch (err) {
      console.error(err);
      const msg = err?.apiUserMessage || err?.response?.data?.error || err?.message || 'No se pudo generar el ZIP.';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setFolderExportBusy(false);
    }
  };

  const handleExportSelectedFolders = async () => {
    const selected = sortedFilteredFolders.filter(f => selectedIds.has(f._id));
    if (selected.length === 0) return;
    let any = false;
    setFolderExportBusy(true);
    try {
      const { exportFolderAsZip } = await import('../utils/exportRun');
      for (const folder of selected) {
        const folderCases = cases.filter(c => c.folderId === folder._id);
        if (folderCases.length === 0) continue;
        any = true;
        await exportFolderAsZip(folder, folderCases);
      }
      if (!any) {
        showToast({ variant: 'info', message: 'Las carpetas seleccionadas no tienen casos para exportar.' });
      } else {
        showToast({ variant: 'success', message: 'Exportaciones completadas.', duration: 3500 });
      }
    } catch (err) {
      console.error(err);
      const msg = err?.apiUserMessage || err?.response?.data?.error || err?.message || 'Error al exportar una o más carpetas.';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setFolderExportBusy(false);
    }
  };

  return (
    <div className="myspace-page">
      <div className="page-header" style={{ gap: 'var(--s-4)' }}>
        <div className="search-bar-container" style={{ flex: 1, maxWidth: 'none' }}>
          <Search size={16} className="search-icon" />
          <Input placeholder="Buscar carpetas..." value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" style={{ height: 36 }} />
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
                setSelectedIds(new Set());
                setSelectionMode(false);
              } else {
                setSelectionMode(true);
                showToast({ variant: 'info', message: SELECTION_INFO, duration: 4500 });
              }
            }}
            style={{ height: 36, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}
          >
            {selectionMode ? 'DESHABILITAR SELECCIÓN' : 'HABILITAR SELECCIÓN'}
          </Button>
          <SelectionFilterMenu
            ordering={{
              value: folderSort,
              onChange: setFolderSort,
              options: [
                { id: 'folder-date-desc', label: 'Fecha de carpeta: más recientes' },
                { id: 'folder-date-asc', label: 'Fecha de carpeta: más antiguas' },
                { id: 'folder-name-asc', label: 'Nombre de carpeta A → Z' },
                { id: 'folder-name-desc', label: 'Nombre de carpeta Z → A' },
                { id: 'folder-cases-desc', label: 'Más casos dentro de la carpeta' },
                { id: 'folder-cases-asc', label: 'Menos casos dentro de la carpeta' }
              ]
            }}
            selection={
              selectionMode
                ? {
                    visibleIds: visibleFolderIds,
                    selected: selectedIds,
                    onChange: setSelectedIds,
                    sectionTitle: 'Selección de carpetas'
                  }
                : null
            }
          />
          {selectionMode && selectedIds.size > 0 ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={folderExportBusy}
                onClick={handleExportSelectedFolders}
                style={{ height: 36, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}
              >
                <Download size={16} /> EXPORTAR SELECCIÓN
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={folderExportBusy}
                onClick={() => setBulkDeleteFolderIds([...selectedIds])}
                style={{ height: 36, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}
              >
                Eliminar seleccionados ({selectedIds.size})
              </Button>
            </>
          ) : null}
          <Button onClick={() => setModalOpen(true)} style={{ height: 36 }}><Plus size={16} /> Nueva Carpeta</Button>
        </div>
      </div>

      <div className="content-section">
        <div className={`tile-container ${viewMode}`}>
          {sortedFilteredFolders.map(folder => {
            const folderCases = cases.filter(c => c.folderId === folder._id);
            const unviewedCases = folderCases.filter(c => !c.isViewed).length;
            
            return (
            <div
              key={folder._id}
              className={`folder-card-tile${selectedIds.has(folder._id) ? ' folder-card-tile--selected' : ''}`}
            >
            <Card
              className="folder-card group"
              onClick={e => {
                if (selectionMode) {
                  e.preventDefault();
                  toggleFolderSelect(folder._id);
                  return;
                }
                navigate(`/carpetas/${folder._id}`);
              }}
              style={{ padding: 0, borderLeft: `4px solid ${folder.color || 'var(--default-folder-accent)'}`, gap: 0 }}
            >
              <div className="folder-card__inner">
                {unviewedCases > 0 && (
                  <span
                    className="folder-card__new-dot"
                    role="status"
                    aria-label={`${unviewedCases} casos sin ver`}
                    title={`${unviewedCases} sin ver`}
                  />
                )}
                <div className="folder-card__title-row">
                  <TruncatedCardTitle text={folder.name} />
                  <div className="folder-actions" style={{ position: 'static' }}>
                    <button
                      type="button"
                      className="action-btn"
                      title="Exportar casos (ZIP con DOCX)"
                      disabled={folderExportBusy}
                      onClick={(e) => { e.stopPropagation(); handleExportFolder(folder); }}
                    >
                      <Download size={14} />
                    </button>
                    <button className="action-btn" title="Editar carpeta" onClick={(e) => { e.stopPropagation(); openEditModal(folder); }}><Edit2 size={14} /></button>
                    <button className="action-btn danger" title="Eliminar carpeta" onClick={(e) => { e.stopPropagation(); setFolderIdPendingDelete(folder._id); }}><Trash2 size={14} /></button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-main)', textTransform: 'uppercase', backgroundColor: 'var(--bg-hover)', padding: '4px 8px', borderRadius: 'var(--radius-xs)' }}>
                    {folderCases.length} Tests
                  </span>
                </div>
              </div>
            </Card>
            </div>
          )})}
          {filteredFolders.length === 0 && (
            <div className="list-empty-placeholder" role="status">
              {folders.length === 0 ? 'No hay carpetas creadas aún.' : 'No hay coincidencias de búsqueda.'}
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setModalOpen(false)} title="Crear Nueva Carpeta">
        <form onSubmit={createFolder} className="modal-form">
          <div className="form-group">
            <label>Nombre de la Carpeta</label>
            <Input autoFocus value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="ej. Marketing" />
          </div>
          <div className="form-group">
            <label>Color de la Carpeta</label>
            {renderColorSelect(newFolderColor, setNewFolderColor)}
          </div>
          <div className="modal-footer">
            <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit">Crear Carpeta</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isEditModalOpen} onClose={() => setEditModalOpen(false)} title="Editar Carpeta">
        <form onSubmit={updateFolder} className="modal-form">
          <div className="form-group">
            <label>Nombre de la Carpeta</label>
            <Input autoFocus value={editFolderName} onChange={(e) => setEditFolderName(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Color de la Carpeta</label>
            {renderColorSelect(editFolderColor, setEditFolderColor)}
          </div>
          <div className="modal-footer">
            <Button variant="outline" type="button" onClick={() => setEditModalOpen(false)}>Cancelar</Button>
            <Button type="submit">Guardar Cambios</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={folderIdPendingDelete != null}
        onClose={() => setFolderIdPendingDelete(null)}
        title="Eliminar carpeta"
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        confirmVariant="danger"
        onConfirm={handleDeleteFolderConfirm}
      >
        <p style={{ margin: 0 }}>
          ¿Eliminar esta carpeta? Los casos en su interior no se eliminan, pero se desasociarán de la carpeta.
        </p>
      </ConfirmModal>

      <ConfirmModal
        isOpen={bulkDeleteFolderIds != null}
        onClose={() => setBulkDeleteFolderIds(null)}
        title="Eliminar carpetas"
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        confirmVariant="danger"
        onConfirm={handleBulkDeleteFoldersConfirm}
      >
        <p style={{ margin: 0 }}>
          ¿Eliminar {bulkDeleteFolderIds?.length ?? 0} carpeta
          {(bulkDeleteFolderIds?.length ?? 0) === 1 ? '' : 's'}? Los casos no se eliminan; se desasociarán de cada carpeta.
        </p>
      </ConfirmModal>
    </div>
  );
}
