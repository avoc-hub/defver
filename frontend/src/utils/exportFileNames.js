const ILLEGAL = /[\\/:*?"<>|]/g;

export function sanitizeFileNamePart(s) {
  if (typeof s !== 'string' || !s.trim()) return 'sin_nombre';
  return s
    .trim()
    .replace(ILLEGAL, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 120) || 'sin_nombre';
}

export function formatDdMmYyyy(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  }
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
}

export function formatUploadCaption(addedAt) {
  if (addedAt == null || addedAt === '') return '';
  const d = new Date(addedAt);
  if (Number.isNaN(d.getTime())) return '';
  const date = formatDdMmYyyy(d);
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `Subida: ${date} ${hh}:${min}`;
}

export function buildFolderZipBaseName(folderName, caseCount) {
  const base = sanitizeFileNamePart(folderName);
  const n = Math.max(0, Number(caseCount) || 0);
  const date = formatDdMmYyyy(new Date());
  return `${base}_${n}T_${date}`;
}

export function buildCaseExportBaseName(caseDoc) {
  const caseId = sanitizeFileNamePart(String(caseDoc?.caseId || 'caso'));
  const created = caseDoc?.createdAt ? new Date(caseDoc.createdAt) : new Date();
  const date = formatDdMmYyyy(created);
  return `EVIDENCIA_${caseId}_${date}`;
}

export function caseExportFileName(caseDoc, ext) {
  const e = ext.startsWith('.') ? ext : `.${ext}`;
  return `${buildCaseExportBaseName(caseDoc)}${e}`;
}
