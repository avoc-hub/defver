const STORAGE_KEY = 'defver-preset-usage';
const EVENT_NAME = 'defver-preset-usage';

export const PRESET_USAGE_KINDS = ['entorno', 'canal', 'estado', 'dispositivo', 'marca', 'modelo'];

function readRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const o = JSON.parse(raw);
    return typeof o === 'object' && o !== null ? o : {};
  } catch {
    return {};
  }
}

function writeRaw(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

function getBucket(kind) {
  const data = readRaw();
  if (!data[kind] || typeof data[kind] !== 'object') return {};
  return { ...data[kind] };
}

function setBucket(kind, bucket) {
  const data = readRaw();
  data[kind] = bucket;
  writeRaw(data);
}

export function getUsageCount(kind, name) {
  if (!name || typeof name !== 'string') return 0;
  const b = getBucket(kind);
  return Number(b[name.toLowerCase()]) || 0;
}

export function sortStringsByUsage(tags, kind) {
  if (!Array.isArray(tags)) return [];
  const usage = getBucket(kind);
  const list = [...tags];
  list.sort((a, b) => {
    const ca = Number(usage[a.toLowerCase()]) || 0;
    const cb = Number(usage[b.toLowerCase()]) || 0;
    if (cb !== ca) return cb - ca;
    return String(a).localeCompare(String(b), 'es', { sensitivity: 'base' });
  });
  return list;
}

export function sortEstadoItemsByUsage(items, kind = 'estado') {
  if (!Array.isArray(items)) return [];
  const usage = getBucket(kind);
  const list = [...items];
  list.sort((a, b) => {
    const na = (a?.name || '').trim();
    const nb = (b?.name || '').trim();
    const ca = Number(usage[na.toLowerCase()]) || 0;
    const cb = Number(usage[nb.toLowerCase()]) || 0;
    if (cb !== ca) return cb - ca;
    return na.localeCompare(nb, 'es', { sensitivity: 'base' });
  });
  return list;
}

function bump(kind, value) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v) return;
  const key = v.toLowerCase();
  const bucket = getBucket(kind);
  bucket[key] = (Number(bucket[key]) || 0) + 1;
  setBucket(kind, bucket);
}

export function recordPresetUsage({ entorno, canal, estado, device }) {
  bump('entorno', entorno);
  bump('canal', canal);
  bump('estado', estado);
  if (device && typeof device === 'object') {
    bump('dispositivo', device.used);
    bump('marca', device.brand);
    bump('modelo', device.model);
  }
  try {
    window.dispatchEvent(new Event(EVENT_NAME));
  } catch {
    /* ignore */
  }
}

export function subscribePresetUsage(callback) {
  window.addEventListener(EVENT_NAME, callback);
  return () => window.removeEventListener(EVENT_NAME, callback);
}
