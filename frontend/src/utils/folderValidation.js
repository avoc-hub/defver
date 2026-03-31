const FOLDER_NAME_RE = /^[\p{L}\p{N} .,\-_]+$/u;

export function validateFolderName(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, key: 'chars' };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, key: 'empty' };
  }
  const normalized = trimmed.replace(/\s+/g, ' ');
  if (!FOLDER_NAME_RE.test(normalized)) {
    return { ok: false, key: 'chars' };
  }
  return { ok: true, name: normalized };
}

export function folderNameErrorMessage(key) {
  switch (key) {
    case 'empty':
      return 'El nombre no puede estar vacío ni ser solo espacios.';
    case 'chars':
    default:
      return 'Solo se permiten letras, números, espacios entre texto y los caracteres . , - _ . No emojis ni otros símbolos.';
  }
}
