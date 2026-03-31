const HEX = /^#[0-9A-Fa-f]{6}$/;

export const DEFAULT_ESTADO_COLOR = '#9E9E9E';

export const ESTADO_PALETTE_DEFAULTS = [
  '#C7C7CC',
  '#FF3B30',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#007AFF',
  '#5856D6',
  '#FF2D55'
];

export function normalizeEstadoCustomColors(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const x of raw) {
    if (typeof x !== 'string') continue;
    const c = x.trim();
    if (!HEX.test(c)) continue;
    const k = c.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(c);
    if (out.length >= 48) break;
  }
  return out;
}

export function isHexColor(s) {
  return typeof s === 'string' && HEX.test(s.trim());
}

export function normalizeEstadoPresets(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const e of raw) {
    if (typeof e === 'string') {
      const name = e.trim();
      if (name) out.push({ name, color: DEFAULT_ESTADO_COLOR });
      continue;
    }
    if (e && typeof e === 'object') {
      const name = typeof e.name === 'string' ? e.name.trim() : '';
      if (!name) continue;
      const c = typeof e.color === 'string' ? e.color.trim() : '';
      out.push({ name, color: HEX.test(c) ? c : DEFAULT_ESTADO_COLOR });
    }
  }
  return out;
}

export function resolveCaseEstadoColor(caseDoc, presets = []) {
  const list = normalizeEstadoPresets(presets);
  if (caseDoc?.estadoColor && HEX.test(String(caseDoc.estadoColor).trim())) {
    return String(caseDoc.estadoColor).trim();
  }
  const name = (caseDoc?.estado || '').trim();
  const m = list.find(p => p.name === name);
  return m ? m.color : DEFAULT_ESTADO_COLOR;
}

export function colorForEstadoInput(estadoVal, presets, fallbackColor) {
  const list = normalizeEstadoPresets(presets);
  const t = (estadoVal || '').trim();
  if (!t) return fallbackColor != null ? fallbackColor : DEFAULT_ESTADO_COLOR;
  const m = list.find(p => p.name === t);
  return m ? m.color : fallbackColor != null ? fallbackColor : DEFAULT_ESTADO_COLOR;
}
