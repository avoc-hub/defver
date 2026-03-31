import JSZip from 'jszip';

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function zipNamedBlobs(entries) {
  const zip = new JSZip();
  const used = new Set();
  for (const { name, data } of entries) {
    let finalName = name;
    let n = 1;
    while (used.has(finalName)) {
      const dot = name.lastIndexOf('.');
      const base = dot > 0 ? name.slice(0, dot) : name;
      const ext = dot > 0 ? name.slice(dot) : '';
      finalName = `${base}_${n}${ext}`;
      n += 1;
    }
    used.add(finalName);
    zip.file(finalName, data);
  }
  return zip.generateAsync({ type: 'blob' });
}
