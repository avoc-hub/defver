export const UI_PREFS_STORAGE_VERSION = 1;

const HIDE_CASE_NUEVO_KEY = 'defver-hideCaseNuevoBadge';

export function getShowCaseNuevoBadge() {
  try {
    return localStorage.getItem(HIDE_CASE_NUEVO_KEY) !== '1';
  } catch {
    return true;
  }
}

export function setShowCaseNuevoBadge(show) {
  try {
    if (show) localStorage.removeItem(HIDE_CASE_NUEVO_KEY);
    else localStorage.setItem(HIDE_CASE_NUEVO_KEY, '1');
  } catch {
    /* noop */
  }
  window.dispatchEvent(new Event('defver-ui-prefs-changed'));
}
