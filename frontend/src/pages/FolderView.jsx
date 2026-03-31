import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Edit2, Trash2, Search, LayoutGrid, List, Download, Sparkles } from 'lucide-react';
import api from '../api';
import Card from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';
import SelectionFilterMenu from '../components/SelectionFilterMenu';
import TruncatedCardTitle from '../components/TruncatedCardTitle';
import ExportFormatModal from '../components/ExportFormatModal';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../context/ToastContext';
import { useAppSettings } from '../context/AppSettingsContext';
import { sortTime } from '../utils/sortHelpers';
import { normalizeEstadoPresets, resolveCaseEstadoColor } from '../utils/estadoPresets';
import { getShowCaseNuevoBadge } from '../utils/uiPrefs';
import './MySpace.css';

const SELECTION_INFO =
  'Modo selección activo. En el menú Filtro puedes seleccionar todo, deseleccionar o invertir la selección.';

function FolderView() {
  const { folderId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { settings } = useAppSettings();
  const estadoPresetList = useMemo(() => normalizeEstadoPresets(settings?.estadoPresets), [settings?.estadoPresets]);
  const [folder, setFolder] = useState(null);
  const [cases, setCases] = useState([]);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [caseSort, setCaseSort] = useState('case-date-desc');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportTargets, setExportTargets] = useState([]);
  const [exportBusy, setExportBusy] = useState(false);
  const [showCaseNuevoBadge, setShowCaseNuevoBadge] = useState(getShowCaseNuevoBadge);
  const [caseIdPendingDelete, setCaseIdPendingDelete] = useState(null);
  const [bulkDeleteCaseIds, setBulkDeleteCaseIds] = useState(null);

  useEffect(() => {
    const onPrefs = () => setShowCaseNuevoBadge(getShowCaseNuevoBadge());
    window.addEventListener('defver-ui-prefs-changed', onPrefs);
    return () => window.removeEventListener('defver-ui-prefs-changed', onPrefs);
  }, []);

  useEffect(() => {
    fetchData();
  }, [folderId]);

  const fetchData = async () => {
    try {
      const [resF, resC] = await Promise.all([api.get('/folders'), api.get('/cases')]);
      const foundFolder = resF.data.find(f => f._id === folderId);
      setFolder(foundFolder);

      let list = resC.data.filter(c => c.folderId === folderId);
      const unviewed = list.filter(c => !c.isViewed);
      if (unviewed.length > 0) {
        await Promise.all(unviewed.map(c => api.put(`/cases/${c._id}`, { isViewed: true })));
        const resC2 = await api.get('/cases');
        list = resC2.data.filter(c => c.folderId === folderId);
      }
      setCases(list);
    } catch (e) {
      console.error(e);
      const msg = e?.apiUserMessage || e?.response?.data?.error || e?.message || 'No se pudo cargar la carpeta.';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    }
  };

  const handleDeleteCaseConfirm = async () => {
    if (!caseIdPendingDelete) return;
    try {
      await api.delete(`/cases/${caseIdPendingDelete}`);
      fetchData();
    } catch (error) {
      console.error(error);
      const msg = error?.apiUserMessage || error?.response?.data?.error || error?.message || 'No se pudo eliminar el caso.';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    }
  };

  const handleBulkDeleteCasesConfirm = async () => {
    const ids = bulkDeleteCaseIds;
    if (!ids?.length) return;
    const n = ids.length;
    try {
      await Promise.all(ids.map(id => api.delete(`/cases/${id}`)));
      setBulkDeleteCaseIds(null);
      setSelectedIds(new Set());
      setSelectionMode(false);
      fetchData();
      showToast({
        variant: 'success',
        message: n === 1 ? 'Caso enviado a la papelera.' : `${n} casos enviados a la papelera.`,
        duration: 3500,
      });
    } catch (error) {
      console.error(error);
      const msg = error?.apiUserMessage || error?.response?.data?.error || error?.message || 'No se pudieron eliminar los casos.';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
      throw error;
    }
  };

  const openAndMarkViewed = async (caseObj) => {
    if (!caseObj.isViewed) {
      await api.put(`/cases/${caseObj._id}`, { isViewed: true });
    }
    fetchData();
    navigate(`/casos/${caseObj._id}/editar`);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const filteredCases = cases.filter(c => {
    const q = search.toLowerCase();
    const projectName = (c.projectName || c.title || '').toLowerCase();
    const externalCaseId = (c.caseId || '').toLowerCase();
    const estadoQ = (c.estado || '').toLowerCase();
    return projectName.includes(q) || externalCaseId.includes(q) || estadoQ.includes(q);
  });

  const sortedFilteredCases = useMemo(() => {
    const list = [...filteredCases];
    list.sort((a, b) => {
      const titleA = (a.projectName || a.title || '').toLowerCase();
      const titleB = (b.projectName || b.title || '').toLowerCase();
      const idA = (a.caseId || '').toLowerCase();
      const idB = (b.caseId || '').toLowerCase();
      const dateA = sortTime(a.updatedAt || a.createdAt);
      const dateB = sortTime(b.updatedAt || b.createdAt);
      switch (caseSort) {
        case 'case-date-desc':
          return dateB - dateA;
        case 'case-date-asc':
          return dateA - dateB;
        case 'case-name-asc':
          return titleA.localeCompare(titleB, 'es');
        case 'case-name-desc':
          return titleB.localeCompare(titleA, 'es');
        case 'case-id-asc':
          return idA.localeCompare(idB, 'es');
        case 'case-id-desc':
          return idB.localeCompare(idA, 'es');
        default:
          return 0;
      }
    });
    return list;
  }, [filteredCases, caseSort]);

  const visibleCaseIds = sortedFilteredCases.map(c => c._id);

  const toggleCaseSelect = caseId => {
    setSelectedIds(prev => {
      const n = new Set(prev);
      if (n.has(caseId)) n.delete(caseId);
      else n.add(caseId);
      return n;
    });
  };

  const getCaseExportTargets = () => {
    if (selectionMode && selectedIds.size > 0) {
      return sortedFilteredCases.filter(c => selectedIds.has(c._id));
    }
    return sortedFilteredCases;
  };

  const openCaseExportModal = caseDocs => {
    if (!caseDocs.length) {
      showToast({ variant: 'info', message: 'No hay casos para exportar con los criterios actuales.' });
      return;
    }
    setExportTargets(caseDocs);
    setExportModalOpen(true);
  };

  const handleExportConfirm = async format => {
    setExportBusy(true);
    try {
      const { exportCaseDocuments } = await import('../utils/exportRun');
      await exportCaseDocuments(exportTargets, format);
      showToast({ variant: 'success', message: 'Exportación lista.', duration: 3500 });
      setExportModalOpen(false);
    } catch (err) {
      console.error(err);
      const msg = err?.apiUserMessage || err?.response?.data?.error || err?.message || 'No se pudo completar la exportación.';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setExportBusy(false);
    }
  };

  if (!folder) return <div style={{ padding: 'var(--s-6)', color: 'var(--text-subtle)' }}>Cargando carpeta...</div>;

  return (
    <div className="page-stack">
      <div className="page-header" style={{ gap: 'var(--s-4)', margin: 0, alignItems: 'center' }}>
        <button type="button" className="page-back-btn" onClick={() => navigate('/carpetas')}>
          Volver
        </button>

        <div className="search-bar-container" style={{ flex: 1, maxWidth: 'none' }}>
          <Search size={16} className="search-icon" />
          <Input placeholder={`Buscar en ${folder.name}...`} value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" style={{ height: 36 }} />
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
              value: caseSort,
              onChange: setCaseSort,
              options: [
                { id: 'case-date-desc', label: 'Fecha: más recientes' },
                { id: 'case-date-asc', label: 'Fecha: más antiguas' },
                { id: 'case-name-asc', label: 'Título del caso A → Z' },
                { id: 'case-name-desc', label: 'Título del caso Z → A' },
                { id: 'case-id-asc', label: 'ID de caso A → Z' },
                { id: 'case-id-desc', label: 'ID de caso Z → A' }
              ]
            }}
            selection={
              selectionMode
                ? {
                    visibleIds: visibleCaseIds,
                    selected: selectedIds,
                    onChange: setSelectedIds,
                    sectionTitle: 'Selección de casos en esta carpeta'
                  }
                : null
            }
          />
          {sortedFilteredCases.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              disabled={exportBusy}
              onClick={() => openCaseExportModal(getCaseExportTargets())}
              style={{ height: 36, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}
            >
              <Download size={16} /> EXPORTAR
            </Button>
          ) : null}
          {selectionMode && selectedIds.size > 0 ? (
            <Button
              type="button"
              variant="danger"
              disabled={exportBusy}
              onClick={() => setBulkDeleteCaseIds([...selectedIds])}
              style={{ height: 36, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}
            >
              Eliminar seleccionados ({selectedIds.size})
            </Button>
          ) : null}
          <Button onClick={() => navigate(`/casos/nuevo?folderId=${folderId}`)} style={{ height: 36, whiteSpace: 'nowrap' }}>Nuevo Caso</Button>
        </div>
      </div>

      <div className="content-section">
        <div className={`tile-container ${viewMode}`}>
          {sortedFilteredCases.map(c => (
            <div
              key={c._id}
              className={`folder-card-tile${selectedIds.has(c._id) ? ' folder-card-tile--selected' : ''}`}
            >
            <Card
              className="folder-card group"
              onClick={e => {
                if (selectionMode) {
                  e.preventDefault();
                  toggleCaseSelect(c._id);
                  return;
                }
                openAndMarkViewed(c);
              }}
              style={{ padding: 0, borderLeft: `4px solid ${folder.color || 'var(--default-folder-accent)'}`, gap: 0 }}
            >
              {showCaseNuevoBadge && !c.isViewed ? (
                <span className="folder-card__badge-nuevo" role="status" aria-label="Caso nuevo, sin abrir">
                  <Sparkles size={14} strokeWidth={2.25} aria-hidden />
                </span>
              ) : null}
              <div className="folder-card__inner">
                <div className="folder-card__title-row">
                  <div className="folder-card__title-col">
                    <TruncatedCardTitle text={c.projectName || c.title} />
                    {c.caseId ? <TruncatedCardTitle asMeta text={c.caseId} /> : null}
                  </div>
                  <div className="folder-actions" style={{ position: 'static' }}>
                    <button
                      type="button"
                      className="action-btn"
                      title="Exportar caso"
                      disabled={exportBusy}
                      onClick={e => { e.stopPropagation(); openCaseExportModal([c]); }}
                    >
                      <Download size={14} />
                    </button>
                    <button className="action-btn" title="Editar caso" onClick={(e) => { e.stopPropagation(); openAndMarkViewed(c); }}><Edit2 size={14} /></button>
                    <button className="action-btn danger" title="Eliminar caso" onClick={(e) => { e.stopPropagation(); setCaseIdPendingDelete(c._id); }}><Trash2 size={14} /></button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {c.estado ? (
                    <span
                      className="folder-case__estado-pill"
                      style={{ borderLeftColor: resolveCaseEstadoColor(c, estadoPresetList) }}
                    >
                      {c.estado}
                    </span>
                  ) : null}

                  <span className="folder-card__date-pill">
                    {formatDate(c.updatedAt || c.createdAt)}
                  </span>
                </div>
              </div>
            </Card>
            </div>
          ))}
          {filteredCases.length === 0 && (
            <div className="list-empty-placeholder" role="status">
              Esta carpeta está vacía o no hay coincidencias de búsqueda.
            </div>
          )}
        </div>
      </div>

      <ExportFormatModal
        isOpen={exportModalOpen}
        onClose={() => !exportBusy && setExportModalOpen(false)}
        onConfirm={handleExportConfirm}
        busy={exportBusy}
        title="Exportar casos"
        intro={
          exportTargets.length > 1
            ? `Se generará un ZIP con ${exportTargets.length} archivos en el formato elegido.`
            : 'Elige el formato del archivo de evidencia.'
        }
      />

      <ConfirmModal
        isOpen={caseIdPendingDelete != null}
        onClose={() => setCaseIdPendingDelete(null)}
        title="Eliminar caso"
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        confirmVariant="danger"
        onConfirm={handleDeleteCaseConfirm}
      >
        <p style={{ margin: 0 }}>¿Eliminar este caso? Pasará a la papelera y podrás restaurarlo después.</p>
      </ConfirmModal>

      <ConfirmModal
        isOpen={bulkDeleteCaseIds != null}
        onClose={() => setBulkDeleteCaseIds(null)}
        title="Eliminar casos seleccionados"
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        confirmVariant="danger"
        onConfirm={handleBulkDeleteCasesConfirm}
      >
        <p style={{ margin: 0 }}>
          ¿Eliminar {bulkDeleteCaseIds?.length ?? 0} caso
          {(bulkDeleteCaseIds?.length ?? 0) === 1 ? '' : 's'} de esta carpeta? Pasarán a la papelera.
        </p>
      </ConfirmModal>
    </div>
  );
}

export default FolderView;
