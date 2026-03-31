import { buildCaseDocxBlob } from './exportCaseDocx';
import { buildCaseHtmlString } from './exportCaseHtml';
import { buildFolderZipBaseName, caseExportFileName } from './exportFileNames';
import { downloadBlob, zipNamedBlobs } from './exportZip';

export async function exportCaseDocuments(caseDocs, format) {
  if (!Array.isArray(caseDocs) || caseDocs.length === 0) {
    throw new Error('EMPTY');
  }
  if (caseDocs.length === 1) {
    await exportSingleCase(caseDocs[0], format);
    return;
  }
  await exportCasesAsZip(caseDocs, format);
}

export async function exportSingleCase(caseDoc, format) {
  if (format === 'html') {
    const html = buildCaseHtmlString(caseDoc);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    downloadBlob(caseExportFileName(caseDoc, 'html'), blob);
    return;
  }
  const blob = await buildCaseDocxBlob(caseDoc);
  downloadBlob(caseExportFileName(caseDoc, 'docx'), blob);
}

export async function exportCasesAsZip(caseDocs, format) {
  if (!Array.isArray(caseDocs) || caseDocs.length === 0) {
    throw new Error('EMPTY');
  }
  const entries = [];
  for (const c of caseDocs) {
    if (format === 'html') {
      const html = buildCaseHtmlString(c);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      entries.push({ name: caseExportFileName(c, 'html'), data: blob });
    } else {
      const blob = await buildCaseDocxBlob(c);
      entries.push({ name: caseExportFileName(c, 'docx'), data: blob });
    }
  }
  const stamp = new Date();
  const dd = String(stamp.getDate()).padStart(2, '0');
  const mm = String(stamp.getMonth() + 1).padStart(2, '0');
  const yyyy = stamp.getFullYear();
  const zipName = `export_casos_${caseDocs.length}_${dd}-${mm}-${yyyy}.zip`;
  const zipBlob = await zipNamedBlobs(entries);
  downloadBlob(zipName, zipBlob);
}

export async function exportFolderAsZip(folder, caseDocs) {
  if (!folder || !Array.isArray(caseDocs)) {
    throw new Error('INVALID');
  }
  if (caseDocs.length === 0) {
    throw new Error('EMPTY');
  }
  const base = buildFolderZipBaseName(folder.name || 'Carpeta', caseDocs.length);
  const entries = [];
  for (const c of caseDocs) {
    const blob = await buildCaseDocxBlob(c);
    entries.push({ name: caseExportFileName(c, 'docx'), data: blob });
  }
  const zipBlob = await zipNamedBlobs(entries);
  downloadBlob(`${base}.zip`, zipBlob);
}
