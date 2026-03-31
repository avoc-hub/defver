import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, FileStack, Search } from 'lucide-react';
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
    modeloPresets: s.modeloPresets || []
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
  const [saving, setSaving] = useState(false);
  const didHydrate = useRef(false);

  const isDirty = useMemo(() => {
    if (!settings) return false;
    return (
      serializePresetBlock({
        entornoPresets,
        canalPresets,
        dispositivoPresets,
        marcaPresets,
        modeloPresets,
        estadoPresets
      }) !== serializePresetBlock(settings)
    );
  }, [settings, entornoPresets, canalPresets, estadoPresets, dispositivoPresets, marcaPresets, modeloPresets]);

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
    } else {
      setEntornoPresets(dedupeStrings(settings.entornoPresets));
      setCanalPresets(dedupeStrings(settings.canalPresets));
      setDispositivoPresets(dedupeStrings(settings.dispositivoPresets));
      setMarcaPresets(dedupeStrings(settings.marcaPresets));
      setModeloPresets(dedupeStrings(settings.modeloPresets));
      setEstadoPresets(dedupeEstados(settings.estadoPresets));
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
        modeloPresets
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
        modeloPresets
      });
      setEntornoPresets(dedupeStrings(data.entornoPresets));
      setCanalPresets(dedupeStrings(data.canalPresets));
      setEstadoPresets(dedupeEstados(data.estadoPresets));
      setDispositivoPresets(dedupeStrings(data.dispositivoPresets));
      setMarcaPresets(dedupeStrings(data.marcaPresets));
      setModeloPresets(dedupeStrings(data.modeloPresets));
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
      <div className="page-header" style={{ gap: 'var(--s-4)', margin: 0 }}>
        <div style={{ flex: 1, minWidth: 0 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-4)', flexWrap: 'wrap' }}>
          <Button type="submit" form="settings-form" disabled={saving} style={{ height: 36 }}>
            {saving ? 'Guardando…' : 'Guardar configuración'}
          </Button>
        </div>
      </div>

      <div className="content-section content-section--settings">
        <div className="settings-usecase-wrap">
          <form id="settings-form" className="settings-usecase-layout__form" onSubmit={handleSave}>
            <div className="usecase-form-columns">
              <div className="settings-panel">
                <div className="settings-panel__head">Entorno y canal</div>
                <div className="settings-panel__body app-scrollbar">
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

              <div className="settings-panel">
                <div className="settings-panel__head">Dispositivo</div>
                <div className="settings-panel__body app-scrollbar">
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

            <div className="settings-panel settings-panel--templates-link">
              <div className="settings-panel__body app-scrollbar settings-panel--templates-link__inner">
                <div className="settings-panel--templates-link__text">
                  <span className="settings-panel--templates-link__label">Plantillas de pasos</span>
                  <p className="settings-preset__hint" style={{ margin: 0 }}>
                    Listas numeradas que se convierten en pasos al aplicarlas al crear o editar un caso.
                  </p>
                </div>
                <Link to="/configuracion/plantillas" className="settings-panel--templates-link__cta">
                  <FileStack size={18} strokeWidth={2} />
                  Crear y editar plantillas
                </Link>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
