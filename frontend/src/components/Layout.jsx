import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAppSettings } from '../context/AppSettingsContext';
import { useSettingsDraft } from '../context/SettingsDraftContext';
import { useToast } from '../context/ToastContext';
import { Folder, FileText, Trash2, Settings, User, PanelLeftClose, PanelLeftOpen, ListOrdered, CircleHelp } from 'lucide-react';
import api from '../api';
import Input from './Input';
import Button from './Button';
import Modal from './Modal';
import { isHexColor, normalizeEstadoCustomColors } from '../utils/estadoPresets';
import { isFormFieldFocused, SHORTCUT_SECTIONS } from '../utils/keyboardShortcuts';
import { getShowCaseNuevoBadge, setShowCaseNuevoBadge } from '../utils/uiPrefs';
import './Layout.css';

export default function Layout({ children }) {
  const { settings, updateSettings } = useAppSettings();
  const { pendingConfiguration, clearPendingConfiguration } = useSettingsDraft();
  const { showToast } = useToast();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [configMenuOpen, setConfigMenuOpen] = useState(false);
  const [infoMenuOpen, setInfoMenuOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftEmail, setDraftEmail] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [configApplying, setConfigApplying] = useState(false);
  const [themeSaving, setThemeSaving] = useState(false);
  const [estadoColorPickerVal, setEstadoColorPickerVal] = useState('#34C759');
  const [estadoColorHexText, setEstadoColorHexText] = useState('#34C759');
  const [estadoColorSaving, setEstadoColorSaving] = useState(false);
  const [estadoColorsManageOpen, setEstadoColorsManageOpen] = useState(false);
  const [manageLocalColors, setManageLocalColors] = useState([]);
  const [folderName, setFolderName] = useState('');
  const [caseName, setCaseName] = useState('');
  const [showCaseNuevoInLists, setShowCaseNuevoInLists] = useState(getShowCaseNuevoBadge);
  const location = useLocation();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  useEffect(() => {
    const syncNuevo = () => setShowCaseNuevoInLists(getShowCaseNuevoBadge());
    window.addEventListener('defver-ui-prefs-changed', syncNuevo);
    return () => window.removeEventListener('defver-ui-prefs-changed', syncNuevo);
  }, []);

  useEffect(() => {
    const handleClickOutside = event => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
        setConfigMenuOpen(false);
        setInfoMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        setConfigMenuOpen(false);
        setInfoMenuOpen(false);
        return;
      }
      if (isFormFieldFocused()) return;

      const helpCombo =
        e.shiftKey &&
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        e.code === 'KeyI';

      if (helpCombo) {
        e.preventDefault();
        setInfoMenuOpen(o => !o);
        setDropdownOpen(false);
        setConfigMenuOpen(false);
        return;
      }

      if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
        if (e.code === 'Digit1') {
          e.preventDefault();
          navigate('/carpetas');
          return;
        }
        if (e.code === 'Digit2') {
          e.preventDefault();
          navigate('/casos');
          return;
        }
        if (e.code === 'Digit3') {
          e.preventDefault();
          navigate('/papelera');
          return;
        }
        if (e.code === 'Digit4') {
          e.preventDefault();
          navigate('/configuracion');
          return;
        }
        if (e.code === 'KeyN') {
          e.preventDefault();
          navigate('/casos/nuevo');
          return;
        }
        if (e.code === 'KeyC') {
          e.preventDefault();
          navigate('/carpetas', { state: { openNewFolderModal: true } });
          return;
        }
        if (e.code === 'KeyP') {
          e.preventDefault();
          navigate('/configuracion/plantillas/nueva');
          return;
        }
        if (e.code === 'KeyB') {
          e.preventDefault();
          setIsCollapsed(c => !c);
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navigate]);

  useEffect(() => {
    if (!dropdownOpen || !settings) return;
    setDraftName(settings.userName || '');
    setDraftEmail(settings.userEmail || '');
  }, [dropdownOpen, settings]);

  useEffect(() => {
    if (!estadoColorsManageOpen || !settings) return;
    setManageLocalColors([...normalizeEstadoCustomColors(settings.estadoCustomColors)]);
  }, [estadoColorsManageOpen, settings?.estadoCustomColors]);

  useEffect(() => {
    const fetchFolderName = async () => {
      const pathParts = location.pathname.split('/');
      if (pathParts[1] === 'carpetas' && pathParts[2]) {
        try {
          const res = await api.get('/folders');
          const folder = res.data.find(f => f._id === pathParts[2]);
          if (folder) setFolderName(folder.name);
        } catch (e) { console.error(e); }
      } else {
        setFolderName('');
      }
    };
    fetchFolderName();
  }, [location.pathname]);

  useEffect(() => {
    const pathParts = location.pathname.split('/').filter(Boolean);
    if (pathParts[0] === 'casos' && pathParts[2] === 'editar' && pathParts[1]) {
      const caseId = pathParts[1];
      api.get(`/cases/${caseId}`)
        .then(res => {
          const c = res.data;
          setCaseName(c.projectName || c.title || '');
        })
        .catch(() => setCaseName(''));
    } else {
      setCaseName('');
    }
  }, [location.pathname]);

  const getBreadcrumbs = () => {
    const path = location.pathname;
    if (path.startsWith('/carpetas')) {
      if (path === '/carpetas') return 'Carpetas';
      return `Carpetas / ${folderName || 'Cargando...'}`;
    }
    if (path.startsWith('/casos')) {
      if (path === '/casos') return 'Casos';
      if (path.includes('nuevo')) return 'Casos / Nuevo';
      if (path.includes('/editar')) return `Casos / ${caseName || 'Cargando...'} / Edición`;
      return 'Casos';
    }
    if (path.startsWith('/papelera')) return 'Papelera';
    if (path.startsWith('/configuracion')) {
      if (path === '/configuracion' || path === '/configuracion/') return 'Configuración';
      if (path.includes('/plantillas/nueva')) return 'Configuración / Plantillas / Nueva';
      if (path.includes('/plantillas/editar/')) return 'Configuración / Plantillas / Editar';
      if (path.includes('/plantillas')) return 'Configuración / Plantillas';
      return 'Configuración';
    }
    return 'Dashboard';
  };

  const profileDirty =
    settings &&
    (draftName.trim() !== (settings.userName || '').trim() ||
      draftEmail.trim() !== (settings.userEmail || '').trim());

  const activeTheme = settings?.theme === 'dark' ? 'dark' : 'light';

  const showPendingConfigApply =
    Boolean(pendingConfiguration) &&
    !/^\/configuracion\/?$/.test(location.pathname) &&
    !location.pathname.startsWith('/configuracion/plantillas');

  const saveProfile = async () => {
    if (!settings) return;
    setProfileSaving(true);
    try {
      await updateSettings({
        userName: draftName.trim(),
        userEmail: draftEmail.trim()
      });
      showToast({ variant: 'success', message: 'Perfil actualizado', duration: 3500 });
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error || err?.message || 'No se pudo guardar el perfil';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setProfileSaving(false);
    }
  };

  const applyPendingConfiguration = async () => {
    if (!pendingConfiguration) return;
    setConfigApplying(true);
    try {
      await updateSettings(pendingConfiguration);
      clearPendingConfiguration();
      showToast({ variant: 'success', message: 'Configuración aplicada', duration: 3500 });
      setConfigMenuOpen(false);
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error || err?.message || 'No se pudo aplicar la configuración';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setConfigApplying(false);
    }
  };

  const selectTheme = async t => {
    if (!settings || t === activeTheme) return;
    setThemeSaving(true);
    try {
      await updateSettings({ theme: t });
      showToast({ variant: 'success', message: 'Tema actualizado', duration: 2500 });
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error || err?.message || 'No se pudo cambiar el tema';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setThemeSaving(false);
    }
  };

  const addEstadoCustomColor = async () => {
    if (!settings) return;
    const fromText = estadoColorHexText.trim();
    const hex = isHexColor(fromText) ? fromText : estadoColorPickerVal;
    if (!isHexColor(hex)) {
      showToast({ variant: 'error', message: 'Indica un color hexadecimal válido (#RRGGBB)', duration: 4000 });
      return;
    }
    const list = normalizeEstadoCustomColors(settings.estadoCustomColors);
    if (list.some(c => c.toLowerCase() === hex.toLowerCase())) {
      showToast({ variant: 'error', message: 'Ese color ya está en la lista', duration: 3500 });
      return;
    }
    setEstadoColorSaving(true);
    try {
      await updateSettings({ estadoCustomColors: [...list, hex] });
      showToast({ variant: 'success', message: 'Color añadido', duration: 2500 });
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error || err?.message || 'No se pudo guardar el color';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setEstadoColorSaving(false);
    }
  };

  const openEstadoColorsManage = () => {
    setConfigMenuOpen(false);
    setEstadoColorsManageOpen(true);
  };

  const saveEstadoColorRow = async index => {
    if (!settings) return;
    const raw = (manageLocalColors[index] || '').trim();
    if (!isHexColor(raw)) {
      showToast({ variant: 'error', message: 'Color inválido. Usa #RRGGBB.', duration: 4000 });
      return;
    }
    const list = normalizeEstadoCustomColors(settings.estadoCustomColors);
    if (index < 0 || index >= list.length) return;
    const previous = list[index];
    if (raw.toLowerCase() === previous.toLowerCase()) return;
    if (list.some((x, i) => i !== index && x.toLowerCase() === raw.toLowerCase())) {
      showToast({ variant: 'error', message: 'Ese color ya está en la lista.', duration: 3500 });
      return;
    }
    setEstadoColorSaving(true);
    try {
      const next = [...list];
      next[index] = raw;
      await updateSettings({ estadoCustomColors: next });
      setManageLocalColors(next);
      showToast({ variant: 'success', message: 'Color actualizado', duration: 2500 });
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error || err?.message || 'No se pudo guardar el color';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setEstadoColorSaving(false);
    }
  };

  const removeEstadoColorRow = async index => {
    if (!settings) return;
    const list = normalizeEstadoCustomColors(settings.estadoCustomColors);
    const next = list.filter((_, i) => i !== index);
    setEstadoColorSaving(true);
    try {
      await updateSettings({ estadoCustomColors: next });
      setManageLocalColors(next);
      showToast({ variant: 'success', message: 'Color eliminado', duration: 2200 });
    } catch (err) {
      console.error(err);
      const msg =
        err?.response?.data?.error || err?.message || 'No se pudo eliminar el color';
      showToast({ variant: 'error', message: String(msg), duration: 5000 });
    } finally {
      setEstadoColorSaving(false);
    }
  };

  return (
    <div className="layout-container">
      <aside className={`layout-sidebar ${isCollapsed ? 'collapsed' : ''}`}>
        <div className="layout-sidebar-logo">
          {isCollapsed ? 'U' : 'USECASEPRO'}
        </div>
        <nav className="layout-sidebar-nav">
          <NavLink to="/carpetas" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'} title="Carpetas · Alt+Mayús+1">
            <Folder size={16} /> <span className="nav-text">Carpetas</span>
          </NavLink>
          <NavLink to="/casos" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'} title="Casos · Alt+Mayús+2">
            <FileText size={16} /> <span className="nav-text">Casos</span>
          </NavLink>
          <NavLink to="/papelera" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'} title="Papelera · Alt+Mayús+3">
            <Trash2 size={16} /> <span className="nav-text">Papelera</span>
          </NavLink>

          <div style={{ flex: 1 }}></div>

          <button className="nav-item collapse-btn" onClick={() => setIsCollapsed(!isCollapsed)} title={isCollapsed ? 'Expandir menú (Alt+Mayús+B)' : 'Contraer menú (Alt+Mayús+B)'}>
            {isCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            <span className="nav-text">Contraer</span>
          </button>
        </nav>
      </aside>

      <main className="layout-main">
        <header className="layout-topbar">
          <div className="topbar-breadcrumbs">
            <span className="topbar-breadcrumbs__trail">{getBreadcrumbs()}</span>
          </div>

          <div className="topbar-right" ref={dropdownRef}>
            {(settings?.userName?.trim() || settings?.userEmail?.trim()) ? (
              <div
                className="topbar-user-meta"
                title={[settings?.userName?.trim(), settings?.userEmail?.trim()].filter(Boolean).join(' · ')}
              >
                {settings?.userName?.trim() ? (
                  <span className="topbar-user-meta__name">{settings.userName.trim()}</span>
                ) : null}
                {settings?.userEmail?.trim() ? (
                  <span className="topbar-user-meta__email">{settings.userEmail.trim()}</span>
                ) : null}
              </div>
            ) : null}

            <div className="topbar-triggers">
              <div className="topbar-dropdown-anchor">
                <div
                  className="topbar-user"
                  onClick={() => {
                    setConfigMenuOpen(false);
                    setInfoMenuOpen(false);
                    setDropdownOpen(o => !o);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setConfigMenuOpen(false);
                      setInfoMenuOpen(false);
                      setDropdownOpen(o => !o);
                    }
                  }}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="true"
                  aria-label="Menú de perfil"
                >
                  <User size={18} />
                </div>

                {dropdownOpen && (
                  <div className="user-dropdown user-dropdown--panel" role="menu">
                    <div className="user-dropdown__field">
                      <label className="user-dropdown__label" htmlFor="layout-draft-name">Nombre</label>
                      <Input
                        id="layout-draft-name"
                        value={draftName}
                        onChange={e => setDraftName(e.target.value)}
                        placeholder="Tu nombre"
                        autoComplete="name"
                      />
                    </div>
                    <div className="user-dropdown__field">
                      <label className="user-dropdown__label" htmlFor="layout-draft-email">Correo</label>
                      <Input
                        id="layout-draft-email"
                        type="email"
                        value={draftEmail}
                        onChange={e => setDraftEmail(e.target.value)}
                        placeholder="correo@ejemplo.com"
                        autoComplete="email"
                      />
                    </div>
                    {profileDirty ? (
                      <Button
                        type="button"
                        className="user-dropdown__action-btn"
                        disabled={profileSaving || !settings}
                        onClick={saveProfile}
                      >
                        {profileSaving ? 'Guardando…' : 'Guardar perfil'}
                      </Button>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="topbar-dropdown-anchor">
                <div
                  className={`topbar-user${Boolean(pendingConfiguration) ? ' topbar-user--unsaved' : ''}`}
                  onClick={() => {
                    setDropdownOpen(false);
                    setInfoMenuOpen(false);
                    setConfigMenuOpen(o => !o);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setDropdownOpen(false);
                      setInfoMenuOpen(false);
                      setConfigMenuOpen(o => !o);
                    }
                  }}
                  aria-expanded={configMenuOpen}
                  aria-haspopup="true"
                  aria-label="Configuración"
                >
                  <Settings size={18} />
                </div>

                {configMenuOpen && (
                  <div className="user-dropdown user-dropdown--config-panel" role="menu">
                    <div className="user-dropdown__field">
                      <span className="user-dropdown__label">Tema</span>
                      <div className="user-dropdown__theme">
                        <button
                          type="button"
                          className={`user-dropdown__theme-btn${activeTheme === 'light' ? ' user-dropdown__theme-btn--active' : ''}`}
                          disabled={themeSaving || !settings}
                          onClick={() => selectTheme('light')}
                        >
                          Claro
                        </button>
                        <button
                          type="button"
                          className={`user-dropdown__theme-btn${activeTheme === 'dark' ? ' user-dropdown__theme-btn--active' : ''}`}
                          disabled={themeSaving || !settings}
                          onClick={() => selectTheme('dark')}
                        >
                          Oscuro
                        </button>
                      </div>
                    </div>
                    <div className="user-dropdown__field">
                      <div className="user-dropdown__toggle-row">
                        <span className="user-dropdown__toggle-label" id="layout-pref-notificaciones">
                          Mostrar notificaciones
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showCaseNuevoInLists}
                          aria-labelledby="layout-pref-notificaciones"
                          className={`user-dropdown__switch${showCaseNuevoInLists ? ' user-dropdown__switch--on' : ''}`}
                          onClick={() => {
                            const v = !showCaseNuevoInLists;
                            setShowCaseNuevoInLists(v);
                            setShowCaseNuevoBadge(v);
                          }}
                        >
                          <span className="user-dropdown__switch-knob" aria-hidden />
                        </button>
                      </div>
                    </div>
                    <div className="user-dropdown__field">
                      <span className="user-dropdown__label">Colores:</span>
                      <p className="user-dropdown__hint">Añade tonos; aparecerán en Configuración, formulario de casos y color de carpeta.</p>
                      <div className="user-dropdown__color-add">
                        <input
                          type="color"
                          className="user-dropdown__color-native"
                          value={estadoColorPickerVal}
                          onChange={e => {
                            const v = e.target.value;
                            setEstadoColorPickerVal(v);
                            setEstadoColorHexText(v);
                          }}
                          aria-label="Seleccionar color"
                        />
                        <Input
                          className="user-dropdown__color-hex-input"
                          value={estadoColorHexText}
                          onChange={e => setEstadoColorHexText(e.target.value)}
                          onBlur={() => {
                            const t = estadoColorHexText.trim();
                            if (isHexColor(t)) {
                              setEstadoColorPickerVal(t);
                              setEstadoColorHexText(t);
                            }
                          }}
                          placeholder="#RRGGBB"
                          spellCheck={false}
                          aria-label="Color en hexadecimal"
                        />
                        <div className="user-dropdown__color-add-actions">
                          <Button
                            type="button"
                            variant="outline"
                            className="user-dropdown__color-add-btn"
                            disabled={!settings || estadoColorSaving}
                            onClick={addEstadoCustomColor}
                          >
                            {estadoColorSaving ? '…' : 'Añadir'}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="user-dropdown__color-add-btn"
                            disabled={!settings}
                            onClick={openEstadoColorsManage}
                          >
                            Ver
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="user-dropdown__divider" />
                    {showPendingConfigApply ? (
                      <Button
                        type="button"
                        variant="primary"
                        className="user-dropdown__action-btn user-dropdown__action-btn--apply"
                        disabled={configApplying}
                        onClick={applyPendingConfiguration}
                      >
                        {configApplying ? 'Aplicando…' : 'Aplicar cambios'}
                      </Button>
                    ) : null}
                    <div
                      className="dropdown-item"
                      role="menuitem"
                      onClick={() => {
                        setConfigMenuOpen(false);
                        navigate('/configuracion');
                      }}
                    >
                      <Settings size={14} /> Abrir configuración
                    </div>
                    <div
                      className="dropdown-item"
                      role="menuitem"
                      onClick={() => {
                        setConfigMenuOpen(false);
                        navigate('/configuracion/plantillas');
                      }}
                    >
                      <ListOrdered size={14} /> Plantillas de pasos
                    </div>
                  </div>
                )}
              </div>

              <div className="topbar-dropdown-anchor">
                <div
                  className="topbar-user"
                  onClick={() => {
                    setDropdownOpen(false);
                    setConfigMenuOpen(false);
                    setInfoMenuOpen(o => !o);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setDropdownOpen(false);
                      setConfigMenuOpen(false);
                      setInfoMenuOpen(o => !o);
                    }
                  }}
                  aria-expanded={infoMenuOpen}
                  aria-haspopup="true"
                  aria-label="Atajos de teclado"
                >
                  <CircleHelp size={18} />
                </div>

                {infoMenuOpen && (
                  <div className="user-dropdown user-dropdown--shortcuts" role="menu" aria-label="Lista de atajos">
                    <div className="shortcuts-dropdown__title">Atajos de teclado</div>
                    {SHORTCUT_SECTIONS.map(section => (
                      <div key={section.title} className="shortcuts-dropdown__section">
                        <div className="shortcuts-dropdown__section-title">{section.title}</div>
                        <ul className="shortcuts-dropdown__list">
                          {section.items.map(row => (
                            <li key={`${section.title}-${row.keys}-${row.label}`} className="shortcuts-dropdown__row">
                              <span className="shortcuts-dropdown__label">{row.label}</span>
                              <kbd className="shortcuts-dropdown__kbd">{row.keys}</kbd>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="layout-content-wrapper">
          <div className="layout-content-inner">
            {children}
          </div>
        </div>
      </main>

      <Modal
        isOpen={estadoColorsManageOpen}
        onClose={() => setEstadoColorsManageOpen(false)}
        title="Colores personalizados"
        contentClassName="modal-content--wide"
      >
        {manageLocalColors.length === 0 ? (
          <p className="layout-estado-colors-manage__empty">No hay colores guardados. Añade uno con el selector del menú de configuración.</p>
        ) : (
          <ul className="layout-estado-colors-manage" role="list">
            {manageLocalColors.map((hexDraft, index) => (
              <li key={index} className="layout-estado-colors-manage__row">
                <span
                  className="layout-estado-colors-manage__swatch"
                  style={{ backgroundColor: isHexColor(hexDraft.trim()) ? hexDraft.trim() : '#ccc' }}
                  aria-hidden
                />
                <Input
                  value={hexDraft}
                  onChange={e =>
                    setManageLocalColors(prev => {
                      const n = [...prev];
                      n[index] = e.target.value;
                      return n;
                    })
                  }
                  onBlur={() => {
                    const t = hexDraft.trim();
                    if (t && isHexColor(t)) {
                      setManageLocalColors(prev => {
                        const n = [...prev];
                        n[index] = t;
                        return n;
                      });
                    }
                  }}
                  placeholder="#RRGGBB"
                  spellCheck={false}
                  aria-label={`Hex color ${index + 1}`}
                />
                <div className="layout-estado-colors-manage__actions">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={estadoColorSaving || !isHexColor(hexDraft.trim())}
                    onClick={() => saveEstadoColorRow(index)}
                  >
                    Guardar
                  </Button>
                  <button
                    type="button"
                    className="layout-estado-colors-manage__remove"
                    disabled={estadoColorSaving}
                    onClick={() => removeEstadoColorRow(index)}
                    aria-label="Eliminar color"
                  >
                    <Trash2 size={16} strokeWidth={2} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
