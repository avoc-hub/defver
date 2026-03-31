import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  X
} from 'lucide-react';
import Button from '../components/Button';
import Card from '../components/Card';
import Input from '../components/Input';
import ImagePreviewModal from '../components/ImagePreviewModal';
import ImportStepsFromListModal from '../components/ImportStepsFromListModal';
import TruncatedCardTitle from '../components/TruncatedCardTitle';
import { useAppSettings } from '../context/AppSettingsContext';
import { useToast } from '../context/ToastContext';
import { isFormFieldFocused } from '../utils/keyboardShortcuts';
import './MySpace.css';
import './Settings.css';
import './SettingsTemplates.css';

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeTemplateImages(raw) {
  if (!Array.isArray(raw)) return [];
  const d = new Date().toISOString();
  const out = [];
  for (const r of raw) {
    if (r == null) continue;
    if (typeof r === 'string' && r) {
      out.push({ src: r, addedAt: d });
      continue;
    }
    if (typeof r === 'object' && typeof r.src === 'string' && r.src) {
      out.push({
        src: r.src,
        addedAt: typeof r.addedAt === 'string' ? r.addedAt : d
      });
    }
  }
  return out;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Error leyendo archivo'));
    reader.readAsDataURL(file);
  });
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

export default function SettingsTemplates() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: editId } = useParams();
  const { settings, loading, updateSettings } = useAppSettings();
  const { showToast } = useToast();

  const isNew = location.pathname.endsWith('/nueva');
  const isEdit = Boolean(editId);
  const isList = !isNew && !isEdit;

  const [name, setName] = useState('');
  const [steps, setSteps] = useState([]);
  const [saving, setSaving] = useState(false);
  const [importListOpen, setImportListOpen] = useState(false);
  const [previewSrc, setPreviewSrc] = useState(null);
  const [selectedStepForPaste, setSelectedStepForPaste] = useState(null);
  const carouselRefs = useRef({});
  const addStepButtonRef = useRef(null);
  const scrollAddButtonIntoViewAfterStepRef = useRef(false);
  const stepsListRef = useRef(null);
  const [stepsScrollEdges, setStepsScrollEdges] = useState({ canUp: false, canDown: false });

  const updateStepsScrollEdges = useCallback(() => {
    const el = stepsListRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const eps = 2;
    const overflow = scrollHeight > clientHeight + eps;
    setStepsScrollEdges({
      canUp: overflow && scrollTop > eps,
      canDown: overflow && scrollTop + clientHeight < scrollHeight - eps
    });
  }, []);

  useLayoutEffect(() => {
    const el = stepsListRef.current;
    if (!el) return;
    updateStepsScrollEdges();
    const ro = new ResizeObserver(() => {
      updateStepsScrollEdges();
    });
    ro.observe(el);
    el.addEventListener('scroll', updateStepsScrollEdges, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', updateStepsScrollEdges);
    };
  }, [updateStepsScrollEdges, steps.length]);

  const scrollStepsListByArrow = useCallback(dir => {
    const el = stepsListRef.current;
    if (!el) return;
    const amount = Math.round(Math.min(el.clientHeight * 0.55, 220));
    el.scrollBy({ top: dir * amount, behavior: 'smooth' });
  }, []);

  const onStepsListWheel = useCallback(
    e => {
      const el = stepsListRef.current;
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
    },
    []
  );

  const templates = useMemo(() => {
    const list = settings?.stepTemplates;
    return Array.isArray(list) ? list : [];
  }, [settings?.stepTemplates]);

  useEffect(() => {
    if (!settings || isList) return;
    if (isNew) {
      setName('');
      setSteps([]);
      return;
    }
    if (isEdit) {
      const t = templates.find(x => x.id === editId);
      if (t) {
        setName(t.name || '');
        setSteps(
          Array.isArray(t.steps)
            ? t.steps.map(s => ({
                id: uid(),
                title: typeof s?.title === 'string' ? s.title : '',
                images: normalizeTemplateImages(s.images)
              }))
            : []
        );
      } else {
        navigate('/configuracion/plantillas', { replace: true });
      }
    }
  }, [settings, isList, isNew, isEdit, editId, templates, navigate]);

  useEffect(() => {
    setSelectedStepForPaste(prev => {
      if (steps.length === 0) return null;
      if (prev != null && steps.some(s => s.id === prev)) return prev;
      return steps[0].id;
    });
  }, [steps]);

  const addTemplateStep = () => {
    const id = uid();
    scrollAddButtonIntoViewAfterStepRef.current = true;
    setSteps(prev => [...prev, { id, title: '', images: [] }]);
    setSelectedStepForPaste(id);
  };

  useLayoutEffect(() => {
    if (!scrollAddButtonIntoViewAfterStepRef.current) return;
    scrollAddButtonIntoViewAfterStepRef.current = false;
    const el = addStepButtonRef.current;
    if (!el) return;
    el.scrollIntoView({ block: 'end', behavior: 'smooth', inline: 'nearest' });
  }, [steps]);

  const scrollTemplateCarousel = (stepId, dir) => {
    const el = carouselRefs.current[stepId];
    if (!el) return;
    el.scrollBy({ left: dir * 180, behavior: 'smooth' });
  };

  const removeTemplateStep = stepId => {
    setSteps(prev => prev.filter(s => s.id !== stepId));
  };

  const updateTemplateStepTitle = (stepId, title) => {
    setSteps(prev => prev.map(s => (s.id === stepId ? { ...s, title } : s)));
  };

  const addTemplateStepImages = useCallback(async (stepId, files) => {
    const selected = Array.from(files || []);
    if (selected.length === 0) return;
    const newEntries = [];
    for (const file of selected) {
      const src = await fileToDataUrl(file);
      newEntries.push({ src, addedAt: new Date().toISOString() });
    }
    setSteps(prev =>
      prev.map(s => (s.id === stepId ? { ...s, images: [...(s.images || []), ...newEntries] } : s))
    );
  }, []);

  useEffect(() => {
    const onPaste = e => {
      if (isFormFieldFocused()) return;
      const stepId = selectedStepForPaste;
      if (!stepId) return;
      const files = imageFilesFromClipboard(e.clipboardData);
      if (files.length === 0) return;
      e.preventDefault();
      void addTemplateStepImages(stepId, files);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [selectedStepForPaste, addTemplateStepImages]);

  const removeTemplateStepImage = (stepId, index) => {
    setSteps(prev =>
      prev.map(s => {
        if (s.id !== stepId) return s;
        const images = Array.isArray(s.images) ? s.images : [];
        return { ...s, images: images.filter((_, i) => i !== index) };
      })
    );
  };

  const saveTemplate = async () => {
    const trimmedName = name.trim();
    const titles = steps.map(s => (typeof s.title === 'string' ? s.title.trim() : '')).filter(Boolean);
    if (!trimmedName) {
      showToast({ variant: 'error', message: 'Indica un nombre para la plantilla', duration: 4000 });
      return;
    }
    if (titles.length === 0) {
      showToast({
        variant: 'error',
        message: 'Añade al menos un paso con título.',
        duration: 4500
      });
      return;
    }

    const stepPayload = steps
      .map(s => {
        const t = typeof s.title === 'string' ? s.title.trim() : '';
        if (!t) return null;
        const imgs = Array.isArray(s.images) ? s.images.filter(x => x && x.src) : [];
        if (imgs.length) {
          return {
            title: t,
            images: imgs.map(img => ({ src: img.src, addedAt: img.addedAt || null }))
          };
        }
        return { title: t };
      })
      .filter(Boolean);
    let next;
    if (isNew) {
      next = [...templates, { id: uid(), name: trimmedName, steps: stepPayload }];
    } else {
      next = templates.map(t =>
        t.id === editId ? { ...t, name: trimmedName, steps: stepPayload } : t
      );
    }

    setSaving(true);
    try {
      await updateSettings({ stepTemplates: next });
      showToast({ variant: 'success', message: 'Plantilla guardada', duration: 3500 });
      navigate('/configuracion/plantillas');
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error || err?.message || 'No se pudo guardar la plantilla';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setSaving(false);
    }
  };

  const removeTemplate = async tplId => {
    const next = templates.filter(t => t.id !== tplId);
    setSaving(true);
    try {
      await updateSettings({ stepTemplates: next });
      showToast({ variant: 'success', message: 'Plantilla eliminada', duration: 3000 });
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error || err?.message || 'No se pudo eliminar';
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

  if (isList) {
    return (
      <div className="page-stack">
        <div className="page-header settings-templates__header" style={{ alignItems: 'center' }}>
          <button type="button" className="page-back-btn" onClick={() => navigate('/configuracion')}>
            Volver
          </button>
          <div style={{ flex: 1, minWidth: 0 }} />
          <Button type="button" onClick={() => navigate('/configuracion/plantillas/nueva')} style={{ height: 36 }}>
            <Plus size={16} /> Nueva plantilla
          </Button>
        </div>

        <div className="content-section">
          <div className="tile-container grid">
            {templates.map(t => (
              <div key={t.id} className="folder-card-tile">
                <Card
                  className="folder-card group"
                  onClick={() => navigate(`/configuracion/plantillas/editar/${t.id}`)}
                  style={{ padding: 0, borderLeft: '4px solid var(--default-folder-accent)', gap: 0 }}
                >
                  <div className="folder-card__inner">
                    <div className="folder-card__title-row">
                      <TruncatedCardTitle text={t.name || 'Sin nombre'} />
                      <div className="folder-actions" style={{ position: 'static' }}>
                        <button
                          type="button"
                          className="action-btn"
                          title="Editar plantilla"
                          onClick={e => {
                            e.stopPropagation();
                            navigate(`/configuracion/plantillas/editar/${t.id}`);
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="action-btn danger"
                          title="Eliminar plantilla"
                          disabled={saving}
                          onClick={e => {
                            e.stopPropagation();
                            removeTemplate(t.id);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            ))}
            {templates.length === 0 ? (
              <div className="list-empty-placeholder" role="status">
                No hay plantillas. Pulsa «Nueva plantilla» para crear la primera.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-stack page-stack--template-editor">
      <div className="page-header settings-templates__header" style={{ alignItems: 'center' }}>
        <button type="button" className="page-back-btn" onClick={() => navigate('/configuracion/plantillas')}>
          Volver
        </button>
        <div style={{ flex: 1, minWidth: 0 }} />
        <Button type="button" variant="outline" onClick={() => setImportListOpen(true)} disabled={saving} className="settings-templates__header-btn">
          Importar desde listas
        </Button>
        <Button type="button" disabled={saving} onClick={saveTemplate} className="settings-templates__header-btn">
          {saving ? 'Guardando…' : 'Guardar plantilla'}
        </Button>
      </div>

      <div className="content-section content-section--settings content-section--templates-editor">
        <div className="settings-templates__editor">
          <label className="settings-templates__field-label" htmlFor="tpl-name">
            Nombre
          </label>
          <Input id="tpl-name" value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Flujo de login" />

          <span className="settings-templates__field-label">Pasos</span>
          <div className="settings-templates__steps-scroll">
            <button
              type="button"
              className={`settings-templates__steps-scroll-btn settings-templates__steps-scroll-btn--up${
                !stepsScrollEdges.canUp ? ' settings-templates__steps-scroll-btn--off' : ''
              }`}
              aria-hidden={!stepsScrollEdges.canUp}
              tabIndex={stepsScrollEdges.canUp ? 0 : -1}
              disabled={!stepsScrollEdges.canUp}
              onClick={() => scrollStepsListByArrow(-1)}
              aria-label="Desplazar la lista de pasos hacia arriba"
            >
              <ChevronUp size={18} strokeWidth={2} aria-hidden />
            </button>
            <div
              ref={stepsListRef}
              className="settings-templates__steps-list"
              onWheel={onStepsListWheel}
            >
            {steps.map((step, index) => {
              const imgs = Array.isArray(step.images) ? step.images : [];
              const fileInputId = `tpl-step-img-${step.id}`;
              const isPasteTarget = selectedStepForPaste === step.id;
              return (
                <div
                  key={step.id}
                  data-step-id={step.id}
                  className={`settings-templates__step${isPasteTarget ? ' settings-templates__step--paste-target' : ''}`}
                  onMouseDownCapture={e => {
                    const row = e.target.closest('.settings-templates__step');
                    if (!row) return;
                    const id = row.getAttribute('data-step-id');
                    if (!id) return;
                    if (e.target.closest('button, a')) return;
                    if (e.target.closest('label.settings-templates__thumb-add')) return;
                    setSelectedStepForPaste(id);
                  }}
                >
                  <div className="settings-templates__step-index" aria-hidden>
                    {index + 1}
                  </div>
                  <div className="settings-templates__step-body">
                    <div className="settings-templates__step-field">
                      <Input
                        value={step.title}
                        onChange={e => updateTemplateStepTitle(step.id, e.target.value)}
                        placeholder={`Título del paso ${index + 1}`}
                      />
                    </div>
                    <div className="settings-templates__step-images-row">
                      <label className="settings-templates__thumb-add" htmlFor={fileInputId}>
                        <input
                          id={fileInputId}
                          type="file"
                          accept="image/*"
                          multiple
                          className="settings-templates__step-file"
                          onChange={e => {
                            void addTemplateStepImages(step.id, e.target.files);
                            e.target.value = '';
                          }}
                        />
                        <ImageIcon size={18} strokeWidth={1.75} aria-hidden />
                        <span>Añadir imagen</span>
                      </label>
                      <div
                        className="settings-templates__images-pane"
                        role="group"
                        aria-label={`Historial de imágenes del paso ${index + 1}`}
                      >
                        {imgs.length === 0 ? (
                          <p className="settings-templates__images-empty">No existen imágenes añadidas aún.</p>
                        ) : (
                          <div className="settings-templates__carousel-host">
                            <button
                              type="button"
                              className="settings-templates__carousel-nav"
                              onClick={() => scrollTemplateCarousel(step.id, -1)}
                              aria-label="Desplazar historial hacia la izquierda"
                            >
                              <ChevronLeft size={18} strokeWidth={2} />
                            </button>
                            <div
                              ref={el => {
                                if (el) carouselRefs.current[step.id] = el;
                                else delete carouselRefs.current[step.id];
                              }}
                              className="settings-templates__carousel app-scrollbar"
                            >
                              {imgs.map((img, i) => (
                                <div key={`${step.id}-img-${i}`} className="settings-templates__thumb">
                                  <button
                                    type="button"
                                    className="settings-templates__thumb-open"
                                    onClick={() => setPreviewSrc(img.src)}
                                    aria-label="Ver imagen ampliada"
                                  >
                                    <img src={img.src} alt="" />
                                  </button>
                                  <button
                                    type="button"
                                    className="settings-templates__thumb-remove"
                                    onClick={() => removeTemplateStepImage(step.id, i)}
                                    aria-label="Quitar imagen del historial"
                                  >
                                    <X size={12} strokeWidth={2.5} />
                                  </button>
                                </div>
                              ))}
                            </div>
                            <button
                              type="button"
                              className="settings-templates__carousel-nav"
                              onClick={() => scrollTemplateCarousel(step.id, 1)}
                              aria-label="Desplazar historial hacia la derecha"
                            >
                              <ChevronRight size={18} strokeWidth={2} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="settings-templates__step-remove"
                    onClick={() => removeTemplateStep(step.id)}
                    aria-label="Eliminar paso"
                  >
                    <Trash2 size={18} strokeWidth={2} />
                  </button>
                </div>
              );
            })}
            <button
              ref={addStepButtonRef}
              type="button"
              className="settings-templates__add-step"
              onClick={addTemplateStep}
            >
              Añadir nuevo paso
            </button>
            </div>
            <button
              type="button"
              className={`settings-templates__steps-scroll-btn settings-templates__steps-scroll-btn--down${
                !stepsScrollEdges.canDown ? ' settings-templates__steps-scroll-btn--off' : ''
              }`}
              aria-hidden={!stepsScrollEdges.canDown}
              tabIndex={stepsScrollEdges.canDown ? 0 : -1}
              disabled={!stepsScrollEdges.canDown}
              onClick={() => scrollStepsListByArrow(1)}
              aria-label="Desplazar la lista de pasos hacia abajo"
            >
              <ChevronDown size={18} strokeWidth={2} aria-hidden />
            </button>
          </div>
        </div>
        <ImportStepsFromListModal
          isOpen={importListOpen}
          onClose={() => setImportListOpen(false)}
          onApplyTitles={titles => setSteps(titles.map(title => ({ id: uid(), title, images: [] })))}
        />
        <ImagePreviewModal src={previewSrc} onClose={() => setPreviewSrc(null)} />
      </div>
    </div>
  );
}
