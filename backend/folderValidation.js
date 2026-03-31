const FOLDER_NAME_RE = /^[\p{L}\p{N} .,\-_]+$/u;

function validateFolderName(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_FOLDER_NAME' };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, code: 'EMPTY_FOLDER_NAME' };
  }
  const normalized = trimmed.replace(/\s+/g, ' ');
  if (!FOLDER_NAME_RE.test(normalized)) {
    return { ok: false, code: 'FOLDER_NAME_CHARS' };
  }
  return { ok: true, name: normalized };
}

module.exports = { validateFolderName };
