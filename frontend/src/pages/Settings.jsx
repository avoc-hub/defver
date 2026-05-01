import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { Plus, Trash2, FileStack, Search, Info, Upload, FolderOpen } from 'lucide-react';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import PresetCarouselStrip from '../components/PresetCarouselStrip';
import { normalizeEstadoPresets, ESTADO_PALETTE_DEFAULTS, normalizeEstadoCustomColors } from '../utils/estadoPresets';
import { sortStringsByUsage, sortEstadoItemsByUsage, subscribePresetUsage } from '../utils/presetUsage';
import { useAppSettings } from '../context/AppSettingsContext';
import { useSettingsDraft } from '../context/SettingsDraftContext';
import { useToast } from '../context/ToastContext';
import './MySpace.css';
import './UseCaseForm.css';
import './Settings.css';

const labelClass = 'settings-preset__label';

function serializePresetBlock(s) {
  if (!s) return '';
  return JSON.stringify({
    entornoPresets: s.entornoPresets || [],
    canalPresets: s.canalPresets || [],
    estadoPresets: normalizeEstadoPresets(s.estadoPresets),
    dispositivoPresets: s.dispositivoPresets || [],
    marcaPresets: s.marcaPresets || [],
    modeloPresets: s.modeloPresets || [],
    useCustomDocxTemplate: !!s.useCustomDocxTemplate,
    activeDocxTemplate: s.activeDocxTemplate || ''
  });
}

function dedupeStrings(arr) {
  const seen = new Set();
  const out = [];
  for (const raw of arr || []) {
    const t = typeof raw === 'string' ? raw.trim() : '';
    if (!t) continue;
    const k = t.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out;
}

function usePresetUsageRevision() {
  const [rev, setRev] = useState(0);
  useEffect(() => subscribePresetUsage(() => setRev(r => r + 1)), []);
  return rev;
}

function dedupeEstados(items) {
  const list = normalizeEstadoPresets(items);
  const byKey = new Map();
  for (const e of list) {
    const name = (e.name || '').trim();
    if (!name) continue;
    const k = name.toLowerCase();
    byKey.set(k, { name, color: e.color });
  }
  return Array.from(byKey.values());
}

function hasStringDuplicate(arr, value) {
  const k = value.trim().toLowerCase();
  return arr.some(t => t.toLowerCase() === k);
}

function EstadoPresetGroup({
  title,
  inputValue,
  onInputChange,
  selectedColor,
  onColorChange,
  onAdd,
  items,
  onRemove,
  placeholder,
  manageTitle,
  usageKind = 'estado',
  usageRevision = 0,
  customColors = []
}) {
  const [manageOpen, setManageOpen] = useState(false);
  const [listSearch, setListSearch] = useState('');
  useEffect(() => {
    if (!manageOpen) setListSearch('');
  }, [manageOpen]);

  const sortedItems = useMemo(
    () => sortEstadoItemsByUsage(items, usageKind),
    [items, usageKind, usageRevision]
  );

  const filtered = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return sortedItems;
    return sortedItems.filter(e => (e.name || '').toLowerCase().includes(q));
  }, [sortedItems, listSearch]);

  const estadoPaletteCount = ESTADO_PALETTE_DEFAULTS.length + customColors.length;

  return (
    <>
      <div className="settings-preset">
        <span className={labelClass}>{title}</span>
        <div className="settings-page__addrow settings-page__addrow--estado">
          <Input
            value={inputValue}
            onChange={e => onInputChange(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAdd();
              }
            }}
            placeholder={placeholder}
          />
          <div className="settings-page__estado-carousel-inline">
            <PresetCarouselStrip ariaLabel="Colores para estado" itemCount={estadoPaletteCount}>
              {ESTADO_PALETTE_DEFAULTS.map(c => (
                <button
                  key={`base-${c}`}
                  type="button"
                  className={`settings-page__estado-palette-swatch ${selectedColor === c ? 'settings-page__estado-palette-swatch--selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => onColorChange(c)}
                  aria-label={`Color ${c}`}
                  aria-pressed={selectedColor === c}
                />
              ))}
              {customColors.map(c => (
                <button
                  key={`custom-${c}`}
                  type="button"
                  className={`settings-page__estado-palette-swatch ${selectedColor === c ? 'settings-page__estado-palette-swatch--selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => onColorChange(c)}
                  aria-label={`Color ${c}`}
                  aria-pressed={selectedColor === c}
                />
              ))}
            </PresetCarouselStrip>
          </div>
          <Button type="button" variant="outline" onClick={onAdd}>
            <Plus size={16} /> Añadir
          </Button>
        </div>
        <div className="settings-preset-carousel-row">
          <PresetCarouselStrip ariaLabel="Estados por uso" itemCount={sortedItems.length}>
            {sortedItems.length === 0 ? (
              <span className="settings-preset-carousel__empty">Sin valores</span>
            ) : (
              sortedItems.map(e => (
                <span key={e.name} className="settings-preset-carousel__chip" title={e.name}>
                  <span className="settings-preset-carousel__chip-swatch" style={{ backgroundColor: e.color }} aria-hidden />
                  {e.name}
                </span>
              ))
            )}
          </PresetCarouselStrip>
          <button type="button" className="settings-preset-search-btn" onClick={() => setManageOpen(true)} aria-label="Buscar y gestionar">
            <Search size={14} strokeWidth={2} />
            Buscar
          </button>
        </div>
      </div>
      <Modal isOpen={manageOpen} onClose={() => setManageOpen(false)} title={manageTitle} contentClassName="modal-content--wide">
        <div className="preset-manage-modal">
          <div className="preset-manage-modal__search-wrap">
            <Search size={16} className="preset-manage-modal__search-icon" strokeWidth={2} />
            <Input
              value={listSearch}
              onChange={e => setListSearch(e.target.value)}
              placeholder="Buscar en la lista…"
              aria-label="Buscar en la lista"
            />
          </div>
          <ul className="preset-manage-modal__list app-scrollbar" role="listbox">
            {filtered.length === 0 ? (
              <li className="preset-manage-modal__empty" role="status">
                {items.length === 0 ? 'No hay valores. Añade uno arriba.' : 'Ninguna coincidencia con la búsqueda.'}
              </li>
            ) : (
              filtered.map(e => (
                <li key={e.name} className="settings-page__tag settings-page__tag--estado">
                  <span className="settings-page__tag-swatch" style={{ backgroundColor: e.color }} aria-hidden />
                  <span>{e.name}</span>
                  <button type="button" className="settings-page__tag-remove" onClick={() => onRemove(e.name)} aria-label={`Quitar ${e.name}`}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      </Modal>
    </>
  );
}

function PresetGroup({ title, inputValue, onInputChange, onAdd, tags, onRemove, placeholder, manageTitle, usageKind, usageRevision = 0 }) {
  const [manageOpen, setManageOpen] = useState(false);
  const [listSearch, setListSearch] = useState('');
  useEffect(() => {
    if (!manageOpen) setListSearch('');
  }, [manageOpen]);

  const sortedTags = useMemo(() => sortStringsByUsage(tags, usageKind), [tags, usageKind, usageRevision]);

  const filtered = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return sortedTags;
    return sortedTags.filter(t => t.toLowerCase().includes(q));
  }, [sortedTags, listSearch]);

  return (
    <>
      <div className="settings-preset">
        <span className={labelClass}>{title}</span>
        <div className="settings-page__addrow">
          <Input
            value={inputValue}
            onChange={e => onInputChange(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAdd();
              }
            }}
            placeholder={placeholder}
          />
          <Button type="button" variant="outline" onClick={onAdd}>
            <Plus size={16} /> Añadir
          </Button>
        </div>
        <div className="settings-preset-carousel-row">
          <PresetCarouselStrip ariaLabel="Valores por uso" itemCount={sortedTags.length}>
            {sortedTags.length === 0 ? (
              <span className="settings-preset-carousel__empty">Sin valores</span>
            ) : (
              sortedTags.map(tag => (
                <span key={tag} className="settings-preset-carousel__chip" title={tag}>
                  {tag}
                </span>
              ))
            )}
          </PresetCarouselStrip>
          <button type="button" className="settings-preset-search-btn" onClick={() => setManageOpen(true)} aria-label="Buscar y gestionar">
            <Search size={14} strokeWidth={2} />
            Buscar
          </button>
        </div>
      </div>
      <Modal isOpen={manageOpen} onClose={() => setManageOpen(false)} title={manageTitle} contentClassName="modal-content--wide">
        <div className="preset-manage-modal">
          <div className="preset-manage-modal__search-wrap">
            <Search size={16} className="preset-manage-modal__search-icon" strokeWidth={2} />
            <Input
              value={listSearch}
              onChange={e => setListSearch(e.target.value)}
              placeholder="Buscar en la lista…"
              aria-label="Buscar en la lista"
            />
          </div>
          <ul className="preset-manage-modal__list app-scrollbar" role="listbox">
            {filtered.length === 0 ? (
              <li className="preset-manage-modal__empty" role="status">
                {tags.length === 0 ? 'No hay valores. Añade uno arriba.' : 'Ninguna coincidencia con la búsqueda.'}
              </li>
            ) : (
              filtered.map(tag => (
                <li key={tag} className="settings-page__tag">
                  <span>{tag}</span>
                  <button type="button" className="settings-page__tag-remove" onClick={() => onRemove(tag)} aria-label={`Quitar ${tag}`}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      </Modal>
    </>
  );
}

export default function Settings() {
  const usageRevision = usePresetUsageRevision();
  const { settings, loading, updateSettings } = useAppSettings();
  const { setPendingConfiguration, pendingConfiguration } = useSettingsDraft();
  const { showToast } = useToast();
  const [entornoPresets, setEntornoPresets] = useState([]);
  const [canalPresets, setCanalPresets] = useState([]);
  const [dispositivoPresets, setDispositivoPresets] = useState([]);
  const [marcaPresets, setMarcaPresets] = useState([]);
  const [modeloPresets, setModeloPresets] = useState([]);
  const [estadoPresets, setEstadoPresets] = useState([]);
  const [entornoInput, setEntornoInput] = useState('');
  const [canalInput, setCanalInput] = useState('');
  const [estadoInput, setEstadoInput] = useState('');
  const [estadoColorPick, setEstadoColorPick] = useState(ESTADO_PALETTE_DEFAULTS[4]);
  const [dispositivoInput, setDispositivoInput] = useState('');
  const [marcaInput, setMarcaInput] = useState('');
  const [modeloInput, setModeloInput] = useState('');
  const [activeDocxTemplate, setActiveDocxTemplate] = useState('');
  const [templateDropdownOpen, setTemplateDropdownOpen] = useState(false);
  const [availableTemplates, setAvailableTemplates] = useState([]);
  const [useCustomDocxTemplate, setUseCustomDocxTemplate] = useState(false);
  const fileInputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const didHydrate = useRef(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);

  const isDirty = useMemo(() => {
    if (!settings) return false;
    return (
      serializePresetBlock({
        entornoPresets,
        canalPresets,
        dispositivoPresets,
        marcaPresets,
        modeloPresets,
        estadoPresets,
        useCustomDocxTemplate,
        activeDocxTemplate
      }) !== serializePresetBlock({
        ...settings,
        useCustomDocxTemplate: settings.useCustomDocxTemplate,
        activeDocxTemplate: settings.activeDocxTemplate || ''
      })
    );
  }, [settings, entornoPresets, canalPresets, estadoPresets, dispositivoPresets, marcaPresets, modeloPresets, useCustomDocxTemplate, activeDocxTemplate]);

  useEffect(() => {
    return () => {
      didHydrate.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (!settings || didHydrate.current) return;
    didHydrate.current = true;
    if (pendingConfiguration) {
      setEntornoPresets(dedupeStrings(pendingConfiguration.entornoPresets));
      setCanalPresets(dedupeStrings(pendingConfiguration.canalPresets));
      setDispositivoPresets(dedupeStrings(pendingConfiguration.dispositivoPresets));
      setMarcaPresets(dedupeStrings(pendingConfiguration.marcaPresets));
      setModeloPresets(dedupeStrings(pendingConfiguration.modeloPresets));
      setEstadoPresets(dedupeEstados(pendingConfiguration.estadoPresets));
      setUseCustomDocxTemplate(Boolean(pendingConfiguration.useCustomDocxTemplate));
      setActiveDocxTemplate(pendingConfiguration.activeDocxTemplate || '');
    } else {
      setEntornoPresets(dedupeStrings(settings.entornoPresets));
      setCanalPresets(dedupeStrings(settings.canalPresets));
      setDispositivoPresets(dedupeStrings(settings.dispositivoPresets));
      setMarcaPresets(dedupeStrings(settings.marcaPresets));
      setModeloPresets(dedupeStrings(settings.modeloPresets));
      setEstadoPresets(dedupeEstados(settings.estadoPresets));
      setUseCustomDocxTemplate(Boolean(settings.useCustomDocxTemplate));
      setActiveDocxTemplate(settings.activeDocxTemplate || '');
    }
  }, [settings, pendingConfiguration]);

  useEffect(() => {
    if (!settings || !didHydrate.current) return;
    if (isDirty) {
      setPendingConfiguration({
        entornoPresets,
        canalPresets,
        estadoPresets,
        dispositivoPresets,
        marcaPresets,
        modeloPresets,
        useCustomDocxTemplate,
        activeDocxTemplate
      });
    } else {
      setPendingConfiguration(null);
    }
  }, [
    settings,
    isDirty,
    entornoPresets,
    canalPresets,
    dispositivoPresets,
    marcaPresets,
    modeloPresets,
    estadoPresets,
    useCustomDocxTemplate,
    activeDocxTemplate,
    setPendingConfiguration
  ]);

  const addEntorno = () => {
    const v = entornoInput.trim();
    if (!v || hasStringDuplicate(entornoPresets, v)) return;
    setEntornoPresets([...entornoPresets, v]);
    setEntornoInput('');
  };

  const addCanal = () => {
    const v = canalInput.trim();
    if (!v || hasStringDuplicate(canalPresets, v)) return;
    setCanalPresets([...canalPresets, v]);
    setCanalInput('');
  };

  const addEstado = () => {
    const v = estadoInput.trim();
    if (!v || estadoPresets.some(e => e.name.trim().toLowerCase() === v.toLowerCase())) return;
    setEstadoPresets([...estadoPresets, { name: v, color: estadoColorPick }]);
    setEstadoInput('');
  };

  const addDispositivo = () => {
    const v = dispositivoInput.trim();
    if (!v || hasStringDuplicate(dispositivoPresets, v)) return;
    setDispositivoPresets([...dispositivoPresets, v]);
    setDispositivoInput('');
  };

  const addMarca = () => {
    const v = marcaInput.trim();
    if (!v || hasStringDuplicate(marcaPresets, v)) return;
    setMarcaPresets([...marcaPresets, v]);
    setMarcaInput('');
  };

  const addModelo = () => {
    const v = modeloInput.trim();
    if (!v || hasStringDuplicate(modeloPresets, v)) return;
    setModeloPresets([...modeloPresets, v]);
    setModeloInput('');
  };

  const handleSave = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await updateSettings({
        entornoPresets,
        canalPresets,
        estadoPresets,
        dispositivoPresets,
        marcaPresets,
        modeloPresets,
        useCustomDocxTemplate,
        activeDocxTemplate
      });
      setEntornoPresets(dedupeStrings(data.entornoPresets));
      setCanalPresets(dedupeStrings(data.canalPresets));
      setEstadoPresets(dedupeEstados(data.estadoPresets));
      setDispositivoPresets(dedupeStrings(data.dispositivoPresets));
      setMarcaPresets(dedupeStrings(data.marcaPresets));
      setModeloPresets(dedupeStrings(data.modeloPresets));
      setUseCustomDocxTemplate(Boolean(data.useCustomDocxTemplate));
      setActiveDocxTemplate(data.activeDocxTemplate || '');
      showToast({ variant: 'success', message: 'Configuración guardada', duration: 3500 });
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'No se pudo guardar la configuración';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setSaving(false);
    }
  };

  const handleTemplateUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = reader.result.split(',')[1];
        await api.post('/template', { base64, name: file.name });
        showToast({ variant: 'success', message: 'Plantilla DOCX subida correctamente', duration: 3500 });
        setActiveDocxTemplate(file.name);
        setUseCustomDocxTemplate(true);
        if (templateDropdownOpen) loadTemplates();
      } catch (err) {
        showToast({ variant: 'error', message: 'Error al subir la plantilla', duration: 5000 });
      }
    };
    reader.readAsDataURL(file);
  };

  const loadTemplates = async () => {
    try {
      const res = await api.get('/templates');
      setAvailableTemplates(res.data.templates || []);
    } catch (err) {
      console.error(err);
    }
  };

  const openTemplateModal = () => {
    loadTemplates();
    setTemplateDropdownOpen(true);
  };

  const handleDeleteTemplate = async (templateName) => {
    try {
      await api.delete(`/template?name=${encodeURIComponent(templateName)}`);
      showToast({ variant: 'success', message: 'Plantilla DOCX eliminada', duration: 3500 });
      if (activeDocxTemplate === templateName) {
        setActiveDocxTemplate('');
        setUseCustomDocxTemplate(false);
      }
      loadTemplates();
    } catch (err) {
      showToast({ variant: 'error', message: 'Error al eliminar', duration: 5000 });
    }
  };

  if (loading && !settings) {
    return (
      <div className="page-stack">
        <div className="page-header" style={{ margin: 0 }} />
        <div className="content-section">
          <p style={{ color: 'var(--text-subtle)', margin: 0 }}>Cargando…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="page-header" style={{ gap: 'var(--s-4)', margin: 0, minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {isDirty && (
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--accent-hover)', fontWeight: 600, animation: 'fadeIn 0.3s ease' }}>
              Has realizado cambios en la configuración. Pulsa en guardar para que sean permanentes.
            </p>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-4)', flexWrap: 'nowrap' }}>
          <Button type="submit" form="settings-form" disabled={saving || !isDirty} style={{ height: 36, opacity: isDirty ? 1 : 0.6 }}>
            {saving ? 'Guardando…' : 'Guardar configuración'}
          </Button>
        </div>
      </div>

      <div className="content-section content-section--settings">
        <div className="settings-usecase-wrap">
          <form id="settings-form" className="settings-usecase-layout__form" onSubmit={handleSave}>
            <div className="usecase-form-columns" style={{ flex: '0 0 auto', minHeight: 'auto' }}>
              <div className="settings-panel" style={{ flex: 1 }}>
                <div className="settings-panel__head">Entorno y canal</div>
                <div className="settings-panel__body app-scrollbar" style={{ maxHeight: '320px' }}>
                  <PresetGroup
                    title="Entorno (requerido)"
                    inputValue={entornoInput}
                    onInputChange={setEntornoInput}
                    onAdd={addEntorno}
                    tags={entornoPresets}
                    onRemove={tag => setEntornoPresets(entornoPresets.filter(t => t !== tag))}
                    placeholder="Ej: PRE, PRO, laboratorio…"
                    manageTitle="Gestionar entornos"
                    usageKind="entorno"
                    usageRevision={usageRevision}
                  />
                  <PresetGroup
                    title="Canal (requerido)"
                    inputValue={canalInput}
                    onInputChange={setCanalInput}
                    onAdd={addCanal}
                    tags={canalPresets}
                    onRemove={tag => setCanalPresets(canalPresets.filter(t => t !== tag))}
                    placeholder="Ej: Web, App, API…"
                    manageTitle="Gestionar canales"
                    usageKind="canal"
                    usageRevision={usageRevision}
                  />
                  <EstadoPresetGroup
                    title="Estado (requerido)"
                    inputValue={estadoInput}
                    onInputChange={setEstadoInput}
                    selectedColor={estadoColorPick}
                    onColorChange={setEstadoColorPick}
                    onAdd={addEstado}
                    items={estadoPresets}
                    onRemove={name => setEstadoPresets(estadoPresets.filter(e => e.name !== name))}
                    placeholder="Ej: En curso, Cerrado, Bloqueado…"
                    manageTitle="Gestionar estados"
                    usageKind="estado"
                    usageRevision={usageRevision}
                    customColors={normalizeEstadoCustomColors(settings?.estadoCustomColors)}
                  />
                </div>
              </div>

              <div className="settings-panel" style={{ flex: 1 }}>
                <div className="settings-panel__head">Dispositivo</div>
                <div className="settings-panel__body app-scrollbar" style={{ maxHeight: '320px' }}>
                  <PresetGroup
                    title="Dispositivo (opcional)"
                    inputValue={dispositivoInput}
                    onInputChange={setDispositivoInput}
                    onAdd={addDispositivo}
                    tags={dispositivoPresets}
                    onRemove={tag => setDispositivoPresets(dispositivoPresets.filter(t => t !== tag))}
                    placeholder="Valores sugeridos"
                    manageTitle="Gestionar dispositivos"
                    usageKind="dispositivo"
                    usageRevision={usageRevision}
                  />
                  <PresetGroup
                    title="Marca (opcional)"
                    inputValue={marcaInput}
                    onInputChange={setMarcaInput}
                    onAdd={addMarca}
                    tags={marcaPresets}
                    onRemove={tag => setMarcaPresets(marcaPresets.filter(t => t !== tag))}
                    placeholder="Ej: Samsung, Apple…"
                    manageTitle="Gestionar marcas"
                    usageKind="marca"
                    usageRevision={usageRevision}
                  />
                  <PresetGroup
                    title="Modelo (opcional)"
                    inputValue={modeloInput}
                    onInputChange={setModeloInput}
                    onAdd={addModelo}
                    tags={modeloPresets}
                    onRemove={tag => setModeloPresets(modeloPresets.filter(t => t !== tag))}
                    placeholder="Ej: iPhone 15, Galaxy S24…"
                    manageTitle="Gestionar modelos"
                    usageKind="modelo"
                    usageRevision={usageRevision}
                  />
                </div>
              </div>
            </div>

            <div className="usecase-form-columns" style={{ flex: '0 0 auto', minHeight: 'auto', marginTop: '8px' }}>
              <div className="settings-panel" style={{ flex: 1 }}>
                <div className="settings-panel__head" style={{ display: 'flex', alignItems: 'center', height: '46px', boxSizing: 'border-box' }}>Plantillas de pasos</div>
                <div className="settings-panel__body" style={{ padding: 'var(--s-4) var(--s-5)', minHeight: '64px', display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                  <p className="settings-preset__hint" style={{ margin: 0, display: 'flex', alignItems: 'center', height: '36px' }}>
                    Configura listas de pasos predefinidas.
                  </p>
                  <Link to="/configuracion/plantillas" className="settings-panel--templates-link__cta" style={{ width: 'max-content', marginLeft: 'auto' }}>
                    <FileStack size={18} strokeWidth={2} />
                    Gestionar plantillas
                  </Link>
                </div>
              </div>

              <div className="settings-panel" style={{ flex: 1 }}>
                <div className="settings-panel__head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '46px', boxSizing: 'border-box' }}>
                  <span>Importar plantilla Word</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <button 
                      type="button" 
                      role="switch" 
                      aria-checked={useCustomDocxTemplate} 
                      onClick={() => setUseCustomDocxTemplate(!useCustomDocxTemplate)}
                      className={`user-dropdown__switch ${useCustomDocxTemplate ? 'user-dropdown__switch--on' : ''}`}
                      aria-labelledby="template-toggle-label"
                      style={{ transform: 'scale(0.85)', margin: 0 }}
                      disabled={!activeDocxTemplate}
                    >
                      <span className="user-dropdown__switch-knob" aria-hidden="true"></span>
                    </button>
                    <span id="template-toggle-label" className={labelClass} style={{ margin: 0, cursor: 'pointer', userSelect: 'none', opacity: !activeDocxTemplate ? 0.5 : 1 }} onClick={() => activeDocxTemplate && setUseCustomDocxTemplate(!useCustomDocxTemplate)}>
                      USAR DOCX
                    </span>
                  </div>
                </div>
                <div className="settings-panel__body" style={{ padding: 'var(--s-4) var(--s-5)', minHeight: '64px', display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                  <p className="settings-preset__hint" style={{ margin: 0, display: 'flex', alignItems: 'center', height: '36px' }}>
                    Sube y gestiona tus plantillas de exportación .docx.
                  </p>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginLeft: 'auto', flexWrap: 'nowrap', minWidth: 0 }}>
                    {activeDocxTemplate && (
                      <div 
                        title={activeDocxTemplate}
                        style={{ 
                          height: '36px', 
                          padding: '0 10px', 
                          display: 'flex', 
                          alignItems: 'center', 
                          background: 'var(--bg-hover)', 
                          border: '1px solid var(--border)', 
                          borderRadius: 'var(--radius-xs)', 
                          fontSize: '11px', 
                          color: 'var(--accent-hover)', 
                          fontWeight: 700,
                          maxWidth: '130px', 
                          cursor: 'default', 
                          userSelect: 'none',
                          whiteSpace: 'nowrap',
                          minWidth: 0
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {activeDocxTemplate}
                        </span>
                      </div>
                    )}
                    <input type="file" accept=".docx" ref={fileInputRef} onChange={handleTemplateUpload} style={{ display: 'none' }} />
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => fileInputRef.current?.click()} 
                      className="settings-panel--templates-link__cta"
                      style={{ height: '36px', padding: '0 10px', fontSize: '11px', textTransform: 'uppercase', minWidth: 'max-content' }}
                    >
                      <Upload size={14} strokeWidth={2.5} />
                      Subir
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={openTemplateModal} 
                      className="settings-panel--templates-link__cta"
                      style={{ height: '36px', padding: '0 10px', fontSize: '11px', textTransform: 'uppercase', minWidth: 'max-content' }}
                    >
                      <FolderOpen size={14} strokeWidth={2.5} />
                      Ver
                    </Button>
                    <button
                      type="button"
                      className="settings-panel--templates-link__cta"
                      onClick={() => setInfoModalOpen(true)}
                      style={{ width: '36px', minWidth: '36px', padding: 0, height: '36px', minHeight: '36px', justifyContent: 'center' }}
                      title="Ayuda de formato"
                    >
                      <Info size={16} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>

      <Modal isOpen={templateDropdownOpen} onClose={() => setTemplateDropdownOpen(false)} title="Plantillas Word guardadas" contentClassName="modal-content--wide">
        <div style={{ padding: '0 4px 12px 4px' }}>
          <p className="settings-preset__hint" style={{ margin: 0 }}>
            Listado de plantillas .docx alojadas en el servidor. Selecciona la que desees utilizar como base para tus informes exportados.
          </p>
        </div>
        <ul className="preset-manage-modal__list app-scrollbar" role="listbox" style={{ maxHeight: '330px' }}>
          {availableTemplates.length === 0 ? (
            <li className="preset-manage-modal__empty" style={{ margin: 'auto', padding: '2rem 1rem', textAlign: 'center' }}>
              No hay plantillas guardadas. Sube una para empezar.
            </li>
          ) : (
            availableTemplates.map(name => {
              const isActive = activeDocxTemplate === name;
              return (
                <li key={name} className="settings-page__tag" style={{ justifyContent: 'space-between', padding: '8px 12px' }}>
                  <span style={{ fontWeight: isActive ? 700 : 400, color: isActive ? 'var(--accent-hover)' : 'inherit', fontSize: '13px' }}>
                    {name}
                  </span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <Button 
                      type="button" 
                      variant={isActive ? "primary" : "outline"} 
                      style={{ height: '30px', width: '105px', fontSize: '11px', opacity: isActive ? 1 : 0.8 }} 
                      disabled={isActive}
                      onClick={() => {
                        setActiveDocxTemplate(name);
                        setTemplateDropdownOpen(false);
                      }}
                    >
                      {isActive ? 'Seleccionada' : 'Seleccionar'}
                    </Button>
                    <button 
                      type="button" 
                      className="settings-page__tag-remove" 
                      onClick={() => handleDeleteTemplate(name)} 
                      aria-label={`Eliminar ${name}`}
                      style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </Modal>

      <Modal isOpen={infoModalOpen} onClose={() => setInfoModalOpen(false)} title="Formato de plantilla Word (.docx)" contentClassName="modal-content--wide">
        <div style={{ padding: '0 4px' }}>
          <p className="settings-preset__hint" style={{ marginBottom: '1.25rem', color: 'var(--text-main)', fontSize: '14px', lineHeight: 1.6 }}>
            Puedes usar las siguientes etiquetas en tu documento Word. Se recomienda usar fuentes estándar como <strong>Arial</strong> o <strong>Calibri</strong> para asegurar la compatibilidad.
          </p>
          
          <h4 className={labelClass} style={{ marginBottom: '12px' }}>Variables generales</h4>
          <ul style={{ listStyle: 'none', padding: 0, marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              ['{titulo}', 'Título o nombre del caso/proyecto'],
              ['{caseId}', 'ID identificador del caso'],
              ['{entorno}', 'Entorno de ejecución'],
              ['{canal}', 'Canal de prueba'],
              ['{estado}', 'Estado funcional'],
              ['{dispositivo}', 'Detalle del dispositivo'],
              ['{testData}', 'Datos de prueba / Notas']
            ].map(([tag, desc]) => (
              <li key={tag} style={{ fontSize: '13px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                <code style={{ background: 'var(--bg-hover)', padding: '4px 8px', borderRadius: '4px', fontWeight: 700, color: 'var(--accent-hover)', minWidth: '100px', textAlign: 'center' }}>{tag}</code>
                <span style={{ color: 'var(--text-subtle)' }}>{desc}</span>
              </li>
            ))}
          </ul>
 
          <h4 className={labelClass} style={{ marginBottom: '12px' }}>Pasos del caso (Bucle anidado)</h4>
          <p className="settings-preset__hint" style={{ marginBottom: '15px', lineHeight: 1.5 }}>
            Para listar los pasos y sus <strong>múltiples imágenes</strong>, utiliza bucles anidados. Cada paso tiene una lista de imágenes:
          </p>
          
          <div style={{ background: 'var(--bg-hover)', padding: '16px', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', fontFamily: 'monospace', fontSize: '12px', color: 'var(--text-main)', lineHeight: 1.8, marginBottom: '0.5rem' }}>
            <div style={{ color: 'var(--accent-hover)', fontWeight: 700 }}>{'{#pasos}'}</div>
            <div style={{ paddingLeft: '1.5rem', fontWeight: 600 }}>Paso {'{idx}: {titulo_paso}'}</div>
            <div style={{ paddingLeft: '1.5rem', color: 'var(--accent-hover)' }}>{'{#imagenes}'}</div>
            <div style={{ paddingLeft: '3rem', background: 'var(--bg-card)', border: '1px dashed var(--border)', margin: '4px 0', display: 'inline-block', padding: '2px 8px' }}>
              <strong>{'%imagen'}</strong>
            </div>
            <div style={{ paddingLeft: '1.5rem', color: 'var(--accent-hover)' }}>{'{/imagenes}'}</div>
            <div style={{ color: 'var(--accent-hover)', fontWeight: 700 }}>{'{/pasos}'}</div>
          </div>
          
          <p className="settings-preset__hint" style={{ marginTop: '12px', fontSize: '11px', color: 'var(--text-subtle)' }}>
            * Usa <strong>{'%imagen'}</strong> (con el símbolo por ciento) para que el sistema inyecte la captura de pantalla directamente en ese lugar.
          </p>
        </div>
      </Modal>
    </div>
  );
}
