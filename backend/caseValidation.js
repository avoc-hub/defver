const crypto = require('crypto');

const DEFAULT_ESTADO_COLOR = '#9E9E9E';
const HEX6 = /^#[0-9A-Fa-f]{6}$/;

const MAX_STEPS = 200;
const MAX_IMAGES_PER_STEP = 60;
const MAX_SRC_LENGTH = 18 * 1024 * 1024;
const MAX_STEP_TITLE = 2000;
const MAX_STEP_ID_LEN = 128;
const MAX_CASE_ID_LEN = 200;
const MAX_TITLE_LEN = 400;
const MAX_ENTORNO_CANAL_ESTADO = 200;
const MAX_TESTDATA = 100000;
const MAX_STATUS_LEN = 64;
const MAX_DEVICE_FIELD = 200;

const ALLOWED_STATUS = new Set(['Draft']);

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const CASE_WRITE_KEYS = [
  'title',
  'projectName',
  'caseId',
  'entorno',
  'canal',
  'estado',
  'estadoColor',
  'status',
  'device',
  'testData',
  'testSteps',
  'imageOrderV2',
  'isViewed',
  'isDeleted',
  'folderId'
];

const DATA_URL_RE = /^data:image\/(png|jpeg|jpg|gif|webp|bmp);base64,/i;
const HTTP_URL_RE = /^https:\/\//i;
const HTTP_URL_RE_LOOSE = /^http:\/\//i;

function sanitizeBody(body) {
  if (body == null || typeof body !== 'object' || Array.isArray(body)) return {};
  const out = {};
  for (const key of Object.keys(body)) {
    if (BAD_KEYS.has(key)) continue;
    out[key] = body[key];
  }
  return out;
}

function normalizeEstadoColor(value) {
  if (typeof value !== 'string') return DEFAULT_ESTADO_COLOR;
  const c = value.trim();
  return HEX6.test(c) ? c : DEFAULT_ESTADO_COLOR;
}

function trimStr(v, max) {
  if (v === undefined) return undefined;
  if (typeof v !== 'string') return undefined;
  const t = v.trim().slice(0, max);
  return t;
}

function sanitizeDevice(raw) {
  if (raw == null) return undefined;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: 'device debe ser un objeto' };
  }
  const used = trimStr(raw.used, MAX_DEVICE_FIELD);
  const brand = trimStr(raw.brand, MAX_DEVICE_FIELD);
  const model = trimStr(raw.model, MAX_DEVICE_FIELD);
  if (!used && !brand && !model) return { value: undefined };
  return { value: { used: used || '', brand: brand || '', model: model || '' } };
}

function sanitizeImageEntry(raw) {
  if (!raw || typeof raw !== 'object') return { error: 'Entrada de imagen inválida' };
  const src = typeof raw.src === 'string' ? raw.src.trim() : '';
  if (!src) return { error: 'Imagen sin src' };
  if (src.length > MAX_SRC_LENGTH) return { error: 'Imagen demasiado grande' };
  const okData = DATA_URL_RE.test(src);
  const okHttp = HTTP_URL_RE.test(src) || HTTP_URL_RE_LOOSE.test(src);
  if (!okData && !okHttp) return { error: 'Formato de imagen no permitido' };
  let addedAt = null;
  if (raw.addedAt != null) {
    if (typeof raw.addedAt === 'string' && raw.addedAt.trim()) {
      const d = new Date(raw.addedAt);
      if (!Number.isNaN(d.getTime())) addedAt = raw.addedAt.trim().slice(0, 40);
    }
  }
  return { value: { src, addedAt: addedAt || new Date().toISOString() } };
}

function sanitizeTestSteps(raw) {
  if (raw === undefined) return { value: undefined };
  if (!Array.isArray(raw)) return { error: 'testSteps debe ser un array' };
  if (raw.length > MAX_STEPS) {
    return { error: `Máximo ${MAX_STEPS} pasos permitidos` };
  }
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const step = raw[i];
    if (!step || typeof step !== 'object') return { error: `Paso ${i + 1}: formato inválido` };
    const id =
      typeof step.id === 'string' && step.id.trim()
        ? step.id.trim().slice(0, MAX_STEP_ID_LEN)
        : crypto.randomBytes(12).toString('hex');
    const title =
      typeof step.title === 'string' ? step.title.trim().slice(0, MAX_STEP_TITLE) : '';
    let createdAt = null;
    if (typeof step.createdAt === 'string' && step.createdAt.trim()) {
      const d = new Date(step.createdAt);
      if (!Number.isNaN(d.getTime())) createdAt = step.createdAt.trim().slice(0, 40);
    }
    const images = Array.isArray(step.images) ? step.images : [];
    if (images.length > MAX_IMAGES_PER_STEP) {
      return { error: `Paso ${i + 1}: demasiadas imágenes (máx. ${MAX_IMAGES_PER_STEP})` };
    }
    const sanitizedImages = [];
    for (let j = 0; j < images.length; j++) {
      const r = sanitizeImageEntry(images[j]);
      if (r.error) return { error: `Paso ${i + 1}, imagen ${j + 1}: ${r.error}` };
      sanitizedImages.push(r.value);
    }
    out.push({ id, title, createdAt, images: sanitizedImages });
  }
  return { value: out };
}

function extractCasePayload(body, { partial }) {
  const s = sanitizeBody(body);
  const out = {};
  const has = k => s[k] !== undefined;

  if (!partial || has('title')) {
    if (has('title')) {
      const t = trimStr(s.title, MAX_TITLE_LEN);
      if (t !== undefined) out.title = t;
    }
  }
  if (!partial || has('projectName')) {
    if (has('projectName')) {
      const t = trimStr(s.projectName, MAX_TITLE_LEN);
      if (t !== undefined) out.projectName = t;
    }
  }
  if (!partial || has('caseId')) {
    if (has('caseId')) {
      const t = trimStr(s.caseId, MAX_CASE_ID_LEN);
      if (t !== undefined) out.caseId = t;
    }
  }
  if (!partial || has('entorno')) {
    if (has('entorno')) {
      const t = trimStr(s.entorno, MAX_ENTORNO_CANAL_ESTADO);
      if (t !== undefined) out.entorno = t;
    }
  }
  if (!partial || has('canal')) {
    if (has('canal')) {
      const t = trimStr(s.canal, MAX_ENTORNO_CANAL_ESTADO);
      if (t !== undefined) out.canal = t;
    }
  }
  if (!partial || has('estado')) {
    if (has('estado')) {
      const t = trimStr(s.estado, MAX_ENTORNO_CANAL_ESTADO);
      if (t !== undefined) out.estado = t;
    }
  }
  if (!partial || has('estadoColor')) {
    if (has('estadoColor')) {
      out.estadoColor = normalizeEstadoColor(s.estadoColor);
    }
  }
  if (!partial || has('status')) {
    if (has('status')) {
      const st = trimStr(s.status, MAX_STATUS_LEN);
      if (st !== undefined) {
        if (!ALLOWED_STATUS.has(st)) {
          return { error: `Estado de revisión no válido: ${st}` };
        }
        out.status = st;
      }
    }
  }
  if (!partial || has('device')) {
    if (has('device')) {
      const d = sanitizeDevice(s.device);
      if (d.error) return { error: d.error };
      if (d.value !== undefined) out.device = d.value;
    }
  }
  if (!partial || has('testData')) {
    if (has('testData')) {
      if (typeof s.testData === 'string') {
        out.testData = s.testData.slice(0, MAX_TESTDATA);
      }
    }
  }
  if (!partial || has('testSteps')) {
    if (has('testSteps')) {
      const ts = sanitizeTestSteps(s.testSteps);
      if (ts.error) return { error: ts.error };
      if (ts.value !== undefined) out.testSteps = ts.value;
    }
  }
  if (!partial || has('imageOrderV2')) {
    if (has('imageOrderV2')) {
      out.imageOrderV2 = Boolean(s.imageOrderV2);
    }
  }
  if (!partial || has('isViewed')) {
    if (has('isViewed')) {
      out.isViewed = Boolean(s.isViewed);
    }
  }
  if (!partial || has('isDeleted')) {
    if (has('isDeleted')) {
      out.isDeleted = Boolean(s.isDeleted);
    }
  }
  if (has('folderId')) {
    if (s.folderId === null || s.folderId === '') {
      out.folderId = null;
    } else if (typeof s.folderId === 'string') {
      out.folderId = s.folderId.trim().slice(0, 64) || null;
    }
  }

  return { payload: out };
}

function normalizeFolderColor(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return { error: 'Color inválido' };
  const c = value.trim();
  if (!HEX6.test(c)) return { error: 'El color debe ser un hex #RRGGBB' };
  return { value: c };
}

function validateCaseCreate(payload) {
  const caseId = payload.caseId;
  if (!caseId || typeof caseId !== 'string' || !caseId.trim()) {
    return 'Falta caseId (ID de caso)';
  }
  const name = (payload.projectName || payload.title || '').trim();
  if (!name) return 'Falta el título del caso';
  if (!payload.entorno || !String(payload.entorno).trim()) return 'Falta entorno';
  if (!payload.canal || !String(payload.canal).trim()) return 'Falta canal';
  if (!payload.estado || !String(payload.estado).trim()) return 'Falta estado';
  return null;
}

function validateCaseUpdate(payload) {
  if (Object.prototype.hasOwnProperty.call(payload, 'estado')) {
    if (!payload.estado || !String(payload.estado).trim()) {
      return 'El estado no puede estar vacío';
    }
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'entorno')) {
    if (!payload.entorno || !String(payload.entorno).trim()) return 'El entorno no puede estar vacío';
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'canal')) {
    if (!payload.canal || !String(payload.canal).trim()) return 'El canal no puede estar vacío';
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'caseId')) {
    if (!payload.caseId || !String(payload.caseId).trim()) return 'El caseId no puede estar vacío';
  }
  const nameKeys = ['projectName', 'title'];
  for (const k of nameKeys) {
    if (Object.prototype.hasOwnProperty.call(payload, k)) {
      const v = payload[k];
      if (v !== undefined && v !== null && typeof v === 'string' && !v.trim()) {
        return 'El título del caso no puede estar vacío';
      }
    }
  }
  return null;
}

function buildCreatePayload(body) {
  const r = extractCasePayload(body, { partial: false });
  if (r.error) return r;
  const { payload } = r;
  const err = validateCaseCreate(payload);
  if (err) return { error: err };
  if (payload.estadoColor === undefined) {
    payload.estadoColor = normalizeEstadoColor(body.estadoColor);
  }
  if (payload.status === undefined) payload.status = 'Draft';
  if (payload.imageOrderV2 === undefined) payload.imageOrderV2 = true;
  if (payload.testSteps === undefined) payload.testSteps = [];
  if (payload.testData === undefined) payload.testData = '';
  const t = (payload.title || '').trim();
  const p = (payload.projectName || '').trim();
  if (!t && p) payload.title = p;
  if (!p && t) payload.projectName = t;
  return { payload };
}

function buildUpdatePayload(body) {
  const s = sanitizeBody(body);
  const hasAny = CASE_WRITE_KEYS.some(k => Object.prototype.hasOwnProperty.call(s, k));
  if (!hasAny) {
    return { error: 'No hay campos válidos para actualizar' };
  }
  const r = extractCasePayload(body, { partial: true });
  if (r.error) return r;
  const { payload } = r;
  if (Object.keys(payload).length === 0) {
    return { error: 'No hay campos válidos para actualizar' };
  }
  const err = validateCaseUpdate(payload);
  if (err) return { error: err };
  return { payload };
}

module.exports = {
  sanitizeBody,
  normalizeEstadoColor,
  DEFAULT_ESTADO_COLOR,
  HEX6,
  extractCasePayload,
  validateCaseCreate,
  validateCaseUpdate,
  buildCreatePayload,
  buildUpdatePayload,
  sanitizeTestSteps,
  normalizeFolderColor,
  pickCasePayload: extractCasePayload,
  sanitizeImageEntry
};
