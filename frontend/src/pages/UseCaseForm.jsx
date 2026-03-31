import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  GripVertical,
  X,
  Image as ImageIcon
} from 'lucide-react';
import api from '../api';
import { useAppSettings } from '../context/AppSettingsContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/Button';
import Input from '../components/Input';
import DelayedImagePreview from '../components/DelayedImagePreview';
import ImagePreviewModal from '../components/ImagePreviewModal';
import ImportStepsFromListModal from '../components/ImportStepsFromListModal';
import {
  DEFAULT_ESTADO_COLOR,
  isHexColor,
  normalizeEstadoPresets,
  resolveCaseEstadoColor,
  colorForEstadoInput,
  ESTADO_PALETTE_DEFAULTS,
  normalizeEstadoCustomColors
} from '../utils/estadoPresets';
import PresetCarouselStrip from '../components/PresetCarouselStrip';
import { recordPresetUsage } from '../utils/presetUsage';
import './UseCaseForm.css';

function normalizeImageEntry(raw, fallbackAddedAt) {
  if (raw == null) return null;
  if (typeof raw === 'string') {
    return { src: raw, addedAt: fallbackAddedAt || null };
  }
  if (typeof raw === 'object') {
    const src = raw.src || raw.url;
    if (!src || typeof src !== 'string') return null;
    return { src, addedAt: raw.addedAt || fallbackAddedAt || null };
  }
  return null;
}

function normalizeImagesArray(rawImages, fallbackDate) {
  if (!Array.isArray(rawImages)) return [];
  return rawImages.map(r => normalizeImageEntry(r, fallbackDate)).filter(Boolean);
}

function imageFilesFromClipboard(dataTransfer) {
  if (!dataTransfer) return [];
  const out = [];
  if (dataTransfer.items) {
    for (let i = 0; i < dataTransfer.items.length; i++) {
      const item = dataTransfer.items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) out.push(f);
      }
    }
  }
  if (out.length === 0 && dataTransfer.files?.length) {
    for (let i = 0; i < dataTransfer.files.length; i++) {
      const f = dataTransfer.files[i];
      if (f.type.startsWith('image/')) out.push(f);
    }
  }
  return out;
}

function StepHistoryCarousel({ historialItems, stepId, onRemoveImage, onOpenPreview }) {
  const trackRef = useRef(null);
  const [edge, setEdge] = useState({ prev: false, next: false });

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const eps = 3;
    setEdge({
      prev: scrollLeft > eps,
      next: scrollLeft + clientWidth < scrollWidth - eps
    });
  }, []);

  useLayoutEffect(() => {
    updateEdges();
    requestAnimationFrame(() => updateEdges());
  }, [historialItems, updateEdges]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => updateEdges();
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => updateEdges());
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [updateEdges, historialItems.length]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const onWheel = e => {
      if (el.scrollWidth <= el.clientWidth + 2) return;

      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta === 0) return;

      const { scrollLeft, scrollWidth, clientWidth } = el;
      const maxLeft = scrollWidth - clientWidth;
      const eps = 2;

      if (delta > 0 && scrollLeft + eps >= maxLeft) return;
      if (delta < 0 && scrollLeft <= eps) return;

      el.scrollLeft += delta;
      e.preventDefault();
      e.stopPropagation();
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [historialItems]);

  const scrollStep = dir => {
    const el = trackRef.current;
    if (!el) return;
    const amount = Math.max(140, Math.floor(el.clientWidth * 0.85));
    el.scrollBy({ left: dir * amount, behavior: 'smooth' });
  };

  if (historialItems.length === 0) {
    return (
      <div className="usecase-step__history-empty" role="status">
        Sin imágenes anteriores
      </div>
    );
  }

  return (
    <div className="usecase-step__carousel">
      <button
        type="button"
        className="usecase-step__carousel-btn usecase-step__carousel-btn--prev"
        disabled={!edge.prev}
        onClick={() => scrollStep(-1)}
        aria-label="Ver imágenes anteriores"
      >
        <ChevronLeft size={20} strokeWidth={2} />
      </button>
      <div ref={trackRef} className="usecase-step__carousel-track">
        {historialItems.map((item, idx) => (
          <div key={`${item.addedAt || ''}-${idx}`} className="usecase-step__thumb">
            <div
              className="usecase-step__thumb-visual"
              role="button"
              tabIndex={0}
              onClick={e => {
                if (e.target.closest('button')) return;
                onOpenPreview(item.src);
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenPreview(item.src);
                }
              }}
            >
              <img src={item.src} alt="" onLoad={updateEdges} />
              <button
                type="button"
                className="usecase-step__thumb-remove"
                onClick={() => onRemoveImage(stepId, idx + 1)}
                aria-label="Quitar imagen"
              >
                <X size={15} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="usecase-step__carousel-btn usecase-step__carousel-btn--next"
        disabled={!edge.next}
        onClick={() => scrollStep(1)}
        aria-label="Ver imágenes siguientes"
      >
        <ChevronRight size={20} strokeWidth={2} />
      </button>
    </div>
  );
}

export default function UseCaseForm() {
  const { settings } = useAppSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [folders, setFolders] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState('');
  const { id } = useParams();
  const folderIdFromQuery = searchParams.get('folderId');
  const folderLocked = !id && Boolean(folderIdFromQuery);

  const [projectName, setProjectName] = useState('');
  const [caseId, setCaseId] = useState('');
  const [deviceUsed, setDeviceUsed] = useState('');
  const [deviceBrand, setDeviceBrand] = useState('');
  const [deviceModel, setDeviceModel] = useState('');
  const [testData, setTestData] = useState('');
  const [entorno, setEntorno] = useState('');
  const [canal, setCanal] = useState('');
  const [estado, setEstado] = useState('');
  const [estadoColor, setEstadoColor] = useState(DEFAULT_ESTADO_COLOR);
  const [testSteps, setTestSteps] = useState([]);
  const [selectedStepId, setSelectedStepId] = useState(null);
  const [status, setStatus] = useState('Draft');

  const [activePanel, setActivePanel] = useState(1);
  const [previewSrc, setPreviewSrc] = useState(null);
  const [importListOpen, setImportListOpen] = useState(false);
  const [invalidFields, setInvalidFields] = useState({});
  const usecaseStepsListRef = useRef(null);
  const [usecaseStepsScrollEdges, setUsecaseStepsScrollEdges] = useState({ canUp: false, canDown: false });

  const updateUsecaseStepsScrollEdges = useCallback(() => {
    const el = usecaseStepsListRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const eps = 2;
    const overflow = scrollHeight > clientHeight + eps;
    setUsecaseStepsScrollEdges({
      canUp: overflow && scrollTop > eps,
      canDown: overflow && scrollTop + clientHeight < scrollHeight - eps
    });
  }, []);

  useLayoutEffect(() => {
    const el = usecaseStepsListRef.current;
    if (!el) return;
    updateUsecaseStepsScrollEdges();
    const ro = new ResizeObserver(() => {
      updateUsecaseStepsScrollEdges();
    });
    ro.observe(el);
    el.addEventListener('scroll', updateUsecaseStepsScrollEdges, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', updateUsecaseStepsScrollEdges);
    };
  }, [updateUsecaseStepsScrollEdges, testSteps.length]);

  const scrollUsecaseStepsListByArrow = useCallback(dir => {
    const el = usecaseStepsListRef.current;
    if (!el) return;
    const amount = Math.round(Math.min(el.clientHeight * 0.55, 220));
    el.scrollBy({ top: dir * amount, behavior: 'smooth' });
  }, []);

  const onUsecaseStepsListWheel = useCallback(e => {
    const el = usecaseStepsListRef.current;
    if (!el) return;
    if (el.scrollHeight <= el.clientHeight + 2) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const eps = 2;
    const atTop = scrollTop <= eps;
    const atBottom = scrollTop + clientHeight >= scrollHeight - eps;
    if (e.deltaY < 0 && !atTop) {
      e.stopPropagation();
    } else if (e.deltaY > 0 && !atBottom) {
      e.stopPropagation();
    }
  }, []);

  const estadoCustomPalette = useMemo(
    () => normalizeEstadoCustomColors(settings?.estadoCustomColors),
    [settings?.estadoCustomColors]
  );
  const estadoPaletteCount = ESTADO_PALETTE_DEFAULTS.length + estadoCustomPalette.length;

  useEffect(() => {
    if (testSteps.length === 0) {
      setSelectedStepId(null);
      return;
    }
    setSelectedStepId(prev => {
      if (prev && testSteps.some(s => s.id === prev)) return prev;
      return testSteps[0].id;
    });
  }, [testSteps]);

  useEffect(() => {
    api.get('/folders').then(res => setFolders(res.data)).catch(console.error);
  }, []);

  useEffect(() => {
    if (id) return;
    const fid = searchParams.get('folderId');
    if (fid) setSelectedFolder(fid);
  }, [id, searchParams]);

  useEffect(() => {
    if (!id) return;
    api.get(`/cases/${id}`)
      .then(res => {
        const c = res.data;
        setProjectName(c.projectName || c.title || '');
        setCaseId(c.caseId || '');
        setDeviceUsed(c.device?.used || '');
        setDeviceBrand(c.device?.brand || '');
        setDeviceModel(c.device?.model || '');
        setTestData(c.testData || '');
        setEntorno(c.entorno || '');
        setCanal(c.canal || '');
        setEstado(c.estado || '');
        setEstadoColor(resolveCaseEstadoColor(c, normalizeEstadoPresets(settingsRef.current?.estadoPresets)));
        const orderV2 = c.imageOrderV2 === true;
        setTestSteps(
          Array.isArray(c.testSteps)
            ? c.testSteps.map((s, idx) => {
              const raw = Array.isArray(s.images)
                ? orderV2
                  ? [...s.images]
                  : [...s.images].reverse()
                : [];
              const stepCreated = typeof s.createdAt === 'string' ? s.createdAt : null;
              return {
                id: s.id || String(Date.now()) + String(idx),
                title: s.title || '',
                createdAt: stepCreated,
                images: normalizeImagesArray(raw, stepCreated)
              };
            })
            : []
        );
        setStatus(c.status || 'Draft');
        setSelectedFolder(c.folderId || '');
      })
      .catch(console.error);
  }, [id]);

  useEffect(() => {
    const presets = normalizeEstadoPresets(settings?.estadoPresets);
    setEstadoColor(prev => colorForEstadoInput(estado, presets, prev));
  }, [estado, settings?.estadoPresets]);

  const fileToDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Error leyendo archivo'));
      reader.readAsDataURL(file);
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const missing = [];
    const inv = {};
    if (!caseId.trim()) {
      missing.push('ID de caso');
      inv.caseId = true;
    }
    if (!projectName.trim()) {
      missing.push('título del caso');
      inv.projectName = true;
    }
    if (!entorno.trim()) {
      missing.push('entorno');
      inv.entorno = true;
    }
    if (!canal.trim()) {
      missing.push('canal');
      inv.canal = true;
    }
    if (!estado.trim()) {
      missing.push('estado');
      inv.estado = true;
    }
    if (missing.length) {
      setInvalidFields(inv);
      if (inv.caseId || inv.projectName) setActivePanel(1);
      else if (inv.entorno || inv.canal || inv.estado) setActivePanel(2);
      showToast({
        variant: 'error',
        message: `Completa los obligatorios: ${missing.join(', ')}`,
        duration: 5500
      });
      return;
    }
    setInvalidFields({});

    const device =
      deviceUsed.trim() || deviceBrand.trim() || deviceModel.trim()
        ? { used: deviceUsed.trim(), brand: deviceBrand.trim(), model: deviceModel.trim() }
        : undefined;

    const payload = {
      title: projectName.trim(),
      projectName: projectName.trim(),
      caseId: caseId.trim(),
      entorno: entorno.trim(),
      canal: canal.trim(),
      estado: estado.trim(),
      estadoColor: isHexColor(estadoColor) ? estadoColor.trim() : DEFAULT_ESTADO_COLOR,
      status: status || 'Draft'
    };

    if (selectedFolder) payload.folderId = selectedFolder;
    else payload.folderId = null;
    if (device) payload.device = device;
    if (testData.trim()) payload.testData = testData.trim();
    if (Array.isArray(testSteps) && testSteps.length > 0) {
      payload.testSteps = testSteps.map(s => {
        const images = Array.isArray(s.images) ? s.images : [];
        return {
          id: s.id,
          title: s.title || '',
          createdAt: typeof s.createdAt === 'string' ? s.createdAt : null,
          images: images.map(img => {
            if (typeof img === 'string') {
              return { src: img, addedAt: new Date().toISOString() };
            }
            return {
              src: img.src,
              addedAt: typeof img.addedAt === 'string' ? img.addedAt : new Date().toISOString()
            };
          })
        };
      });
    }
    payload.imageOrderV2 = true;

    try {
      if (id) {
        await api.put(`/cases/${id}`, payload);
        showToast({ variant: 'success', message: 'Caso actualizado', duration: 3000 });
      } else {
        await api.post('/cases', payload);
        showToast({ variant: 'success', message: 'Caso creado', duration: 3000 });
      }
      recordPresetUsage({
        entorno: payload.entorno,
        canal: payload.canal,
        estado: payload.estado,
        device
      });
      navigate('/casos');
    } catch (error) {
      console.error(error);
      const msg =
        error?.apiUserMessage ||
        error?.response?.data?.error ||
        error?.message ||
        'No se pudo guardar el caso';
      showToast({ variant: 'error', message: String(msg), duration: 5500 });
    }
  };

  const addStep = () => {
    const newId = String(Date.now()) + Math.random().toString(16).slice(2);
    const createdAt = new Date().toISOString();
    setTestSteps(prev => [...prev, { id: newId, title: '', createdAt, images: [] }]);
    setSelectedStepId(newId);
  };

  const applyStepTemplate = templateId => {
    const t = settings?.stepTemplates?.find(x => x.id === templateId);
    if (!t || !Array.isArray(t.steps) || t.steps.length === 0) return;
    const now = new Date().toISOString();
    const created = t.steps.map((s, idx) => {
      const rawImages = Array.isArray(s.images) ? s.images : [];
      const images = normalizeImagesArray(rawImages, now);
      return {
        id: String(Date.now()) + Math.random().toString(16).slice(2) + String(idx),
        title: typeof s.title === 'string' ? s.title : '',
        createdAt: now,
        images
      };
    });
    setTestSteps(prev => [...prev, ...created]);
    if (created.length) setSelectedStepId(created[created.length - 1].id);
  };

  const applyImportedStepTitles = titles => {
    const created = titles.map((title, idx) => ({
      id: String(Date.now()) + Math.random().toString(16).slice(2) + String(idx),
      title,
      createdAt: new Date().toISOString(),
      images: []
    }));
    setTestSteps(prev => [...prev, ...created]);
    if (created.length) setSelectedStepId(created[created.length - 1].id);
  };

  const dragStepIndex = useRef(null);

  const reorderSteps = (from, to) => {
    if (from === to || from < 0 || to < 0) return;
    setTestSteps(prev => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const updateStep = (stepId, patch) => {
    setTestSteps(prev => prev.map(s => (s.id === stepId ? { ...s, ...patch } : s)));
  };

  const removeStep = (stepId) => {
    setTestSteps(prev => prev.filter(s => s.id !== stepId));
  };

  const addImagesToStep = async (stepId, files) => {
    const selectedFiles = Array.from(files || []);
    if (selectedFiles.length === 0) return;

    const newEntries = [];
    for (const file of selectedFiles) {
      const src = await fileToDataUrl(file);
      newEntries.push({ src, addedAt: new Date().toISOString() });
    }
    setTestSteps(prev =>
      prev.map(s =>
        s.id === stepId
          ? { ...s, images: [...newEntries, ...(Array.isArray(s.images) ? s.images : [])] }
          : s
      )
    );
  };

  const removeImageFromStep = (stepId, index) => {
    setTestSteps(prev =>
      prev.map(s => {
        if (s.id !== stepId) return s;
        const images = Array.isArray(s.images) ? s.images : [];
        return { ...s, images: images.filter((_, i) => i !== index) };
      })
    );
  };

  const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase' };

  const clearInvalid = useCallback(key => {
    setInvalidFields(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const panel1HasError = Boolean(invalidFields.caseId || invalidFields.projectName);
  const panel2HasError = Boolean(invalidFields.entorno || invalidFields.canal || invalidFields.estado);

  const panelShell = (panelNum, shortTitle, content, headInvalid = false) => {
    const expanded = activePanel === panelNum;
    return (
      <div
        key={panelNum}
        className={`usecase-panel${expanded ? ' usecase-panel--expanded' : ' usecase-panel--collapsed'}`}
      >
        {expanded ? (
          <>
            <div className={`usecase-panel__head${headInvalid ? ' usecase-panel__head--invalid' : ''}`}>
              {panelNum} · {shortTitle}
            </div>
            <div className="app-scrollbar usecase-panel__body">{content}</div>
          </>
        ) : (
          <button type="button" className="usecase-panel__tab" onClick={() => setActivePanel(panelNum)}>
            <span className="usecase-panel__tab-label">
              {panelNum} · {shortTitle}
            </span>
          </button>
        )}
      </div>
    );
  };

  const section1 = (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={labelStyle}>ID de Caso (Requerido)</label>
        <Input
          value={caseId}
          onChange={e => {
            setCaseId(e.target.value);
            clearInvalid('caseId');
          }}
          placeholder="Identificador único de referencia"
          required
          autoFocus
          className={invalidFields.caseId ? 'usecase-input--invalid' : ''}
          aria-invalid={invalidFields.caseId || undefined}
        />
        {invalidFields.caseId ? <p className="usecase-field-error">Este campo es obligatorio.</p> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={labelStyle}>Título (Requerido)</label>
        <Input
          value={projectName}
          onChange={e => {
            setProjectName(e.target.value);
            clearInvalid('projectName');
          }}
          placeholder="Título del caso"
          required
          className={invalidFields.projectName ? 'usecase-input--invalid' : ''}
          aria-invalid={invalidFields.projectName || undefined}
        />
        {invalidFields.projectName ? <p className="usecase-field-error">Este campo es obligatorio.</p> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
        <label style={labelStyle}>Datos de Prueba (Opcional)</label>
        <div className="usecase-testdata-wrap">
          <textarea
            className="input-control usecase-testdata-field app-scrollbar"
            value={testData}
            onChange={e => setTestData(e.target.value)}
            placeholder="Notas, datos de entrada, referencias..."
          />
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={labelStyle}>{folderLocked ? 'Carpeta asociada' : 'Carpeta asociada (Opcional)'}</label>
        {folderLocked && (
          <p style={{ fontSize: 12, color: 'var(--text-subtle)', margin: 0, lineHeight: 1.4 }}>
            No se puede cambiar hasta guardar el caso. Después podrás asignarla o quitarla al editar.
          </p>
        )}
        <select
          className="input-control"
          value={selectedFolder}
          onChange={e => setSelectedFolder(e.target.value)}
          disabled={folderLocked}
          style={{ cursor: folderLocked ? 'not-allowed' : 'pointer', opacity: folderLocked ? 0.92 : 1 }}
        >
          <option value="">Sin carpeta (por defecto)</option>
          {folders.map(f => (
            <option key={f._id} value={f._id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
    </>
  );

  const entornoPresets = Array.isArray(settings?.entornoPresets) ? settings.entornoPresets : [];
  const canalPresets = Array.isArray(settings?.canalPresets) ? settings.canalPresets : [];
  const dispositivoPresets = Array.isArray(settings?.dispositivoPresets) ? settings.dispositivoPresets : [];
  const marcaPresets = Array.isArray(settings?.marcaPresets) ? settings.marcaPresets : [];
  const modeloPresets = Array.isArray(settings?.modeloPresets) ? settings.modeloPresets : [];

  const section2 = (
    <>
      <datalist id="presets-entorno">
        {entornoPresets.map(p => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="presets-canal">
        {canalPresets.map(p => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="presets-dispositivo">
        {dispositivoPresets.map(p => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="presets-marca">
        {marcaPresets.map(p => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="presets-modelo">
        {modeloPresets.map(p => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="presets-estado">
        {normalizeEstadoPresets(settings?.estadoPresets).map(e => (
          <option key={e.name} value={e.name} />
        ))}
      </datalist>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={labelStyle}>Entorno (Requerido)</label>
        <Input
          list="presets-entorno"
          value={entorno}
          onChange={e => {
            setEntorno(e.target.value);
            clearInvalid('entorno');
          }}
          placeholder="Ej: PRE, PRO, laboratorio..."
          required
          className={invalidFields.entorno ? 'usecase-input--invalid' : ''}
          aria-invalid={invalidFields.entorno || undefined}
        />
        {invalidFields.entorno ? <p className="usecase-field-error">Este campo es obligatorio.</p> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={labelStyle}>Canal (Requerido)</label>
        <Input
          list="presets-canal"
          value={canal}
          onChange={e => {
            setCanal(e.target.value);
            clearInvalid('canal');
          }}
          placeholder="Ej: Web, App, API..."
          required
          className={invalidFields.canal ? 'usecase-input--invalid' : ''}
          aria-invalid={invalidFields.canal || undefined}
        />
        {invalidFields.canal ? <p className="usecase-field-error">Este campo es obligatorio.</p> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={labelStyle}>Estado (Requerido)</label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
          <div
            style={{
              width: 12,
              flexShrink: 0,
              borderRadius: 2,
              background: estadoColor,
              border: '1px solid var(--border)',
              minHeight: 40,
              alignSelf: 'stretch'
            }}
            aria-hidden
          />
          <Input
            list="presets-estado"
            value={estado}
            onChange={e => {
              setEstado(e.target.value);
              clearInvalid('estado');
            }}
            placeholder="Ej: En curso, Cerrado, Bloqueado…"
            required
            style={{ flex: 1, minWidth: 0 }}
            className={invalidFields.estado ? 'usecase-input--invalid' : ''}
            aria-invalid={invalidFields.estado || undefined}
          />
        </div>
        {invalidFields.estado ? <p className="usecase-field-error">Indica un estado.</p> : null}
        <div className="usecase-estado-palette">
          <div className="usecase-estado-carousel-inline">
            <PresetCarouselStrip ariaLabel="Colores de estado" itemCount={estadoPaletteCount}>
              {ESTADO_PALETTE_DEFAULTS.map(c => (
                <button
                  key={`base-${c}`}
                  type="button"
                  className={`usecase-estado-palette-swatch ${estadoColor === c ? 'usecase-estado-palette-swatch--selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setEstadoColor(c)}
                  aria-label={`Color ${c}`}
                  aria-pressed={estadoColor === c}
                />
              ))}
              {estadoCustomPalette.map(c => (
                <button
                  key={`custom-${c}`}
                  type="button"
                  className={`usecase-estado-palette-swatch ${estadoColor === c ? 'usecase-estado-palette-swatch--selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setEstadoColor(c)}
                  aria-label={`Color ${c}`}
                  aria-pressed={estadoColor === c}
                />
              ))}
            </PresetCarouselStrip>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={labelStyle}>Dispositivo (Opcional)</label>
        <Input list="presets-dispositivo" value={deviceUsed} onChange={e => setDeviceUsed(e.target.value)} placeholder="Dispositivo" />
        <label style={labelStyle}>Marca (Opcional)</label>
        <Input list="presets-marca" value={deviceBrand} onChange={e => setDeviceBrand(e.target.value)} placeholder="Marca" />
        <label style={labelStyle}>Modelo (Opcional)</label>
        <Input list="presets-modelo" value={deviceModel} onChange={e => setDeviceModel(e.target.value)} placeholder="Modelo" />
      </div>
    </>
  );

  const section3 = (
    <div className="usecase-steps-list">
      <div className="usecase-steps-toolbar">
        {Array.isArray(settings?.stepTemplates) && settings.stepTemplates.length > 0 ? (
          <label style={labelStyle} className="usecase-steps-toolbar__label">
            Plantilla de pasos
          </label>
        ) : null}
        <div className="usecase-steps-toolbar__row">
          {Array.isArray(settings?.stepTemplates) && settings.stepTemplates.length > 0 ? (
            <select
              className="input-control usecase-steps-toolbar__select"
              defaultValue=""
              onChange={e => {
                const id = e.target.value;
                if (id) applyStepTemplate(id);
                e.target.value = '';
              }}
            >
              <option value="">Aplicar plantilla guardada…</option>
              {settings.stepTemplates.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          ) : null}
          <Button type="button" variant="outline" onClick={() => setImportListOpen(true)} className="usecase-steps-toolbar__import-btn">
            Importar desde listas
          </Button>
        </div>
      </div>
      {testSteps.length > 0 && (
        <p className="usecase-steps-hint">
          Arrastra la columna izquierda entera (asa + número) para mover el bloque del paso; verás el paso completo al arrastrar. Pega imágenes con el paso seleccionado.
        </p>
      )}
      <div className="usecase-steps-scroll">
        <button
          type="button"
          className={`usecase-steps-scroll-btn usecase-steps-scroll-btn--up${
            !usecaseStepsScrollEdges.canUp ? ' usecase-steps-scroll-btn--off' : ''
          }`}
          aria-hidden={!usecaseStepsScrollEdges.canUp}
          tabIndex={usecaseStepsScrollEdges.canUp ? 0 : -1}
          disabled={!usecaseStepsScrollEdges.canUp}
          onClick={() => scrollUsecaseStepsListByArrow(-1)}
          aria-label="Desplazar la lista de pasos hacia arriba"
        >
          <ChevronUp size={18} strokeWidth={2} aria-hidden />
        </button>
        <div
          ref={usecaseStepsListRef}
          className="usecase-steps-list-inner"
          onWheel={onUsecaseStepsListWheel}
        >
      {testSteps.map((step, index) => {
        const imgs = normalizeImagesArray(Array.isArray(step.images) ? step.images : [], step.createdAt);
        const refImg = imgs[0];
        const historialItems = imgs.slice(1);
        const inputId = `step-img-${step.id}`;
        const isSelected = selectedStepId === step.id;

        return (
          <div
            key={step.id}
            className={`usecase-step${isSelected ? ' usecase-step--selected' : ''}`}
            tabIndex={0}
            onMouseDownCapture={() => setSelectedStepId(step.id)}
            onPasteCapture={e => {
              const files = imageFilesFromClipboard(e.clipboardData);
              if (files.length === 0) return;
              e.preventDefault();
              e.stopPropagation();
              void addImagesToStep(step.id, files);
            }}
            onDragOver={e => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
            }}
            onDrop={e => {
              e.preventDefault();
              const from = dragStepIndex.current;
              if (from === null || from === undefined) return;
              reorderSteps(from, index);
              dragStepIndex.current = null;
            }}
            role="group"
            aria-label={`Paso ${index + 1}`}
          >
            <div
              className="usecase-step__rail"
              draggable
              onDragStart={e => {
                e.stopPropagation();
                dragStepIndex.current = index;
                e.dataTransfer.setData('text/plain', String(index));
                e.dataTransfer.effectAllowed = 'move';
                const row = e.currentTarget.closest('.usecase-step');
                if (row && typeof e.dataTransfer.setDragImage === 'function') {
                  try {
                    const w = row.offsetWidth;
                    const h = row.offsetHeight;
                    e.dataTransfer.setDragImage(row, Math.min(80, Math.floor(w / 4)), Math.min(48, Math.floor(h / 2)));
                  } catch {
                    /* noop */
                  }
                }
              }}
              onDragEnd={() => {
                dragStepIndex.current = null;
              }}
              role="group"
              aria-label={`Mover el paso ${index + 1}: arrastra la columna izquierda completa`}
            >
              <span className="usecase-step__grip" aria-hidden>
                <GripVertical size={18} strokeWidth={2} />
              </span>
              <div className="usecase-step__index">{String(index + 1).padStart(2, '0')}</div>
            </div>
            <div className="usecase-step__body">
              <div className="usecase-step__grid">
                <div className="usecase-step__zone usecase-step__zone--visual">
                  <span className="usecase-step__zone-label">01 / Referencia visual</span>
                  <input
                    id={inputId}
                    type="file"
                    accept="image/*"
                    multiple
                    className="usecase-step__file"
                    onChange={e => addImagesToStep(step.id, e.target.files)}
                  />
                  <label htmlFor={inputId} className="usecase-step__drop app-scrollbar">
                    {refImg ? (
                      <span className="usecase-step__preview-wrap">
                        <DelayedImagePreview src={refImg.src} onOpenPreview={setPreviewSrc}>
                          <span className="usecase-step__preview-visual">
                            <img src={refImg.src} alt="" className="usecase-step__preview-img" />
                            <button
                              type="button"
                              className="usecase-step__preview-remove"
                              onClick={e => {
                                e.preventDefault();
                                e.stopPropagation();
                                removeImageFromStep(step.id, 0);
                              }}
                              onMouseDown={e => e.stopPropagation()}
                              aria-label="Quitar imagen"
                            >
                              <X size={14} strokeWidth={2.5} />
                            </button>
                          </span>
                        </DelayedImagePreview>
                      </span>
                    ) : (
                      <span className="usecase-step__drop-inner">
                        <ImageIcon size={36} strokeWidth={1.5} className="usecase-step__drop-icon" />
                        <span className="usecase-step__drop-text">Subir captura</span>
                      </span>
                    )}
                  </label>
                </div>
                <div className="usecase-step__zone usecase-step__zone--title">
                  <span className="usecase-step__zone-label">02 / Cabecera</span>
                  <input
                    type="text"
                    className="usecase-step__input usecase-step__input--title"
                    value={step.title || ''}
                    onChange={e => updateStep(step.id, { title: e.target.value })}
                    placeholder="Título del paso…"
                  />
                </div>
                <div className="usecase-step__zone usecase-step__zone--history">
                  <span className="usecase-step__zone-label">03 / Historial de imágenes</span>
                  <StepHistoryCarousel
                    historialItems={historialItems}
                    stepId={step.id}
                    onRemoveImage={removeImageFromStep}
                    onOpenPreview={setPreviewSrc}
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              className="usecase-step__remove"
              onClick={() => removeStep(step.id)}
              aria-label="Eliminar paso"
            >
              <X size={18} strokeWidth={2} />
            </button>
          </div>
        );
      })}
      <button type="button" className="usecase-step-add" onClick={addStep}>
        Añadir nuevo paso
      </button>
        </div>
        <button
          type="button"
          className={`usecase-steps-scroll-btn usecase-steps-scroll-btn--down${
            !usecaseStepsScrollEdges.canDown ? ' usecase-steps-scroll-btn--off' : ''
          }`}
          aria-hidden={!usecaseStepsScrollEdges.canDown}
          tabIndex={usecaseStepsScrollEdges.canDown ? 0 : -1}
          disabled={!usecaseStepsScrollEdges.canDown}
          onClick={() => scrollUsecaseStepsListByArrow(1)}
          aria-label="Desplazar la lista de pasos hacia abajo"
        >
          <ChevronDown size={18} strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  );

  return (
    <div className="usecase-form" style={{ width: '100%' }}>
      <form onSubmit={handleSubmit} style={{ width: '100%' }}>
        <div className="usecase-form-columns">
          {panelShell(1, 'Identificación', section1, panel1HasError)}
          {panelShell(2, 'Entorno, canal y estado', section2, panel2HasError)}
          {panelShell(3, 'Pasos', section3)}
        </div>

        <div className="usecase-form-actions" style={{ display: 'flex', flexDirection: 'row', gap: 'var(--s-4)', flexWrap: 'wrap' }}>
          <Button type="button" variant="outline" onClick={() => navigate(-1)} style={{ height: 40, padding: '0 20px' }}>
            Cancelar
          </Button>
          <Button type="submit" style={{ height: 40, padding: '0 20px' }}>
            {id ? 'Guardar Cambios' : 'Crear Caso'}
          </Button>
        </div>
      </form>
      <ImagePreviewModal src={previewSrc} onClose={() => setPreviewSrc(null)} />
      <ImportStepsFromListModal
        isOpen={importListOpen}
        onClose={() => setImportListOpen(false)}
        onApplyTitles={applyImportedStepTitles}
      />
    </div>
  );
}
