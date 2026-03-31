const LEADING_NUM_DOT = /^\d+\s*[\.\)]\s*/;
const LEADING_NUM_DASH = /^\d+\s*[-–—]\s*/;

export function parseTemplateStepLines(text) {
  if (!text || typeof text !== 'string') return [];
  const lines = text.split(/\r?\n/);
  const out = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    let title = line.replace(LEADING_NUM_DOT, '').trim();
    if (title === line.trim()) {
      title = line.replace(LEADING_NUM_DASH, '').trim();
    }
    if (title) out.push(title);
  }
  return out;
}

export function stepsToNumberedText(steps) {
  if (!Array.isArray(steps)) return '';
  return steps
    .map((s, i) => {
      const t = typeof s?.title === 'string' ? s.title.trim() : '';
      return t ? `${i + 1}. ${t}` : '';
    })
    .filter(Boolean)
    .join('\n');
}
