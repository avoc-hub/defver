import { formatUploadCaption } from './exportFileNames';

function escapeHtml(s) {
  if (typeof s !== 'string') return '';
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildCaseHtmlString(caseDoc) {
  const title = caseDoc?.projectName || caseDoc?.title || 'Caso';
  const caseId = caseDoc?.caseId || '—';
  const steps = Array.isArray(caseDoc?.testSteps) ? caseDoc.testSteps : [];
  const device = caseDoc?.device;
  const deviceStr =
    device && typeof device === 'object'
      ? [device.used, device.brand, device.model].filter(Boolean).join(' · ')
      : '';

  const metaLines = [
    ['ID de caso', caseId],
    ['Título', caseDoc?.projectName || caseDoc?.title],
    ['Entorno', caseDoc?.entorno],
    ['Canal', caseDoc?.canal],
    ['Estado', caseDoc?.estado],
    ['Revisión', caseDoc?.status],
    ['Dispositivo', deviceStr],
    ['Datos de prueba', caseDoc?.testData]
  ];

  const metaHtml = metaLines
    .map(([k, v]) => {
      const val =
        v != null && String(v).trim() !== '' ? escapeHtml(String(v)) : '—';
      return `<p class="ev-meta-line"><strong>${escapeHtml(k)}:</strong> ${val}</p>`;
    })
    .join('');

  const stepBlocks = steps.map((step, idx) => {
    const stepTitle = escapeHtml(step?.title || `Paso ${idx + 1}`);
    const images = Array.isArray(step?.images) ? step.images : [];
    const imgs = images
      .map(img => {
        const src = typeof img === 'string' ? img : img?.src;
        if (!src || typeof src !== 'string') return '';
        if (!src.startsWith('data:') && !src.startsWith('http')) return '';
        const addedAt = typeof img === 'object' && img ? img.addedAt : null;
        const cap = formatUploadCaption(addedAt);
        const capHtml = cap
          ? `<figcaption class="ev-fig-cap">${escapeHtml(cap)}</figcaption>`
          : '';
        return `<figure class="ev-fig">${capHtml}<div class="ev-fig-frame"><img src="${src}" alt="" loading="lazy" /></div></figure>`;
      })
      .join('');
    const body = imgs || '<p class="ev-muted">Sin imágenes</p>';
    return `<div class="ev-step"><p class="ev-step-text">${stepTitle}</p>${body}</div>`;
  });

  const stepsSection =
    steps.length === 0
      ? `<div class="ev-steps"><p class="ev-steps-label"><strong>Pasos del caso:</strong></p><p class="ev-muted">Sin pasos definidos.</p></div>`
      : `<div class="ev-steps"><p class="ev-steps-label"><strong>Pasos del caso:</strong></p><div class="ev-steps-inner">${stepBlocks.join('\n')}</div></div>`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
:root { color-scheme: light; }
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, "Helvetica Neue", Arial, sans-serif;
  font-size: 15px;
  line-height: 1.5;
  color: #141414;
  background: #eeeff1;
}
.ev-wrap {
  max-width: 880px;
  margin: 0 auto;
  padding: 16px 14px 48px;
}
.ev-card {
  background: #fff;
  border: 1px solid #c8c8ce;
  border-radius: 0;
  padding: 20px 18px;
  margin-bottom: 16px;
}
.ev-card h1 {
  margin: 0 0 16px;
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, sans-serif;
  color: #141414;
}
.ev-meta-line {
  margin: 0 0 10px;
  font-size: 14px;
  font-family: inherit;
}
.ev-meta-line strong {
  font-weight: 700;
  color: #141414;
}
.ev-steps {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #e2e2e8;
}
.ev-steps-label {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 400;
  color: #141414;
  font-family: inherit;
}
.ev-steps-inner {
  margin: 0;
}
.ev-step {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid #e2e2e8;
}
.ev-step:first-child {
  border-top: none;
  padding-top: 0;
  margin-top: 0;
}
.ev-step-text {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 400;
  line-height: 1.5;
  color: #141414;
  font-family: inherit;
}
.ev-fig {
  margin: 14px 0;
}
.ev-fig-cap {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: #525252;
  letter-spacing: 0.02em;
}
.ev-fig-frame {
  display: inline-block;
  max-width: 100%;
  border: 1px solid #141414;
  padding: 0;
  line-height: 0;
  background: #fff;
}
.ev-fig-frame img {
  display: block;
  max-width: 100%;
  height: auto;
  vertical-align: top;
}
.ev-muted { color: #525252; font-size: 13px; margin: 0; }
@media (max-width: 600px) {
  .ev-wrap { padding: 12px 10px 36px; }
}
@media print {
  body { background: #fff; }
  .ev-wrap { max-width: none; padding: 0; }
  .ev-card { border: none; padding: 0; }
}
</style>
</head>
<body>
<div class="ev-wrap">
  <article class="ev-card">
    <h1>${escapeHtml(title)}</h1>
    <div class="ev-meta">${metaHtml}</div>
    ${stepsSection}
  </article>
</div>
</body>
</html>`;
}
