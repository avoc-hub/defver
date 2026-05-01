import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  ImageRun,
  AlignmentType
} from 'docx';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import api from '../api';
import { formatUploadCaption } from './exportFileNames';

const DOC_FONT = 'Calibri';

const IMAGE_OUTLINE = {
  width: 25400, // 2px exact approximately
  type: 'solidFill',
  solidFillType: 'rgb',
  value: '000000'
};

function dataUrlToImageParts(src) {
  if (typeof src !== 'string' || !src.startsWith('data:')) return null;
  const match = src.match(/^data:image\/(png|jpeg|jpg|gif|bmp);base64,(.+)$/i);
  if (!match) return null;
  let kind = match[1].toLowerCase();
  if (kind === 'jpeg') kind = 'jpg';
  const allowed = ['png', 'jpg', 'gif', 'bmp'];
  if (!allowed.includes(kind)) return null;
  try {
    const binary = atob(match[2]);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return { type: kind === 'jpg' ? 'jpg' : kind, data: bytes };
  } catch {
    return null;
  }
}

const MAX_IMG_WIDTH = 520;
const MAX_IMG_HEIGHT = 420;

function fitInsideBox(naturalW, naturalH, maxW, maxH) {
  if (!naturalW || !naturalH || naturalW <= 0 || naturalH <= 0) {
    return { width: maxW, height: maxH };
  }
  const scale = Math.min(maxW / naturalW, maxH / naturalH, 1);
  return {
    width: Math.max(1, Math.round(naturalW * scale)),
    height: Math.max(1, Math.round(naturalH * scale))
  };
}

function getNaturalSizeFromDataUrl(dataUrl) {
  return new Promise(resolve => {
    const img = new Image();
    const done = (w, h) => {
      img.onload = null;
      img.onerror = null;
      resolve({ width: w, height: h });
    };
    img.onload = () => done(img.naturalWidth || img.width, img.naturalHeight || img.height);
    img.onerror = () => done(0, 0);
    img.src = dataUrl;
  });
}

function metaParagraphs(caseDoc) {
  const device = caseDoc?.device;
  const deviceStr =
    device && typeof device === 'object'
      ? [device.used, device.brand, device.model].filter(Boolean).join(' · ')
      : '';

  const pairs = [
    ['ID de caso', caseDoc?.caseId || '—'],
    ['Entorno', caseDoc?.entorno || '—'],
    ['Canal', caseDoc?.canal || '—'],
    ['Estado', caseDoc?.estado || '—'],
    ['Dispositivo', deviceStr || '—'],
    ['Datos de prueba', caseDoc?.testData || '—']
  ];

  return pairs.map(
    ([k, v]) =>
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: `${k}: `, bold: true, size: 22, font: DOC_FONT }),
          new TextRun({ text: String(v), size: 22, font: DOC_FONT })
        ]
      })
  );
}

async function imageBlocksForEntry(src, addedAt) {
  const caption = formatUploadCaption(addedAt);
  const parts = dataUrlToImageParts(src);
  const out = [];

  if (caption) {
    out.push(
      new Paragraph({
        spacing: { before: 120, after: 80 },
        children: [
          new TextRun({
            text: caption,
            font: DOC_FONT,
            size: 18,
            italics: true,
            color: '525252'
          })
        ]
      })
    );
  }

  if (!parts) {
    return out;
  }

  let width = MAX_IMG_WIDTH;
  let height = MAX_IMG_HEIGHT;
  if (typeof src === 'string' && src.startsWith('data:')) {
    const { width: nw, height: nh } = await getNaturalSizeFromDataUrl(src);
    if (nw > 0 && nh > 0) {
      const fitted = fitInsideBox(nw, nh, MAX_IMG_WIDTH, MAX_IMG_HEIGHT);
      width = fitted.width;
      height = fitted.height;
    }
  }

  out.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 160 },
      children: [
        new ImageRun({
          type: parts.type,
          data: parts.data,
          transformation: { width, height },
          outline: IMAGE_OUTLINE
        })
      ]
    })
  );

  return out;
}

export async function buildCaseDocxBlob(caseDoc) {
  try {
    const settingsRes = await api.get('/settings');
    const settings = settingsRes.data;
    if (settings && settings.useCustomDocxTemplate && settings.activeDocxTemplate) {
      const templateRes = await api.get(`/template?name=${encodeURIComponent(settings.activeDocxTemplate)}`, { responseType: 'arraybuffer' });
      const content = templateRes.data;
      const zip = new PizZip(content);
      
      const ImageModule = (await import('docxtemplater-image-module-free')).default;
      const imageModule = new ImageModule({
        centered: false,
        getImage: (tagValue) => {
          const parts = dataUrlToImageParts(tagValue);
          return parts ? parts.data : null;
        },
        getSize: async (img, tagValue) => {
          const { width: nw, height: nh } = await getNaturalSizeFromDataUrl(tagValue);
          const fitted = fitInsideBox(nw || 600, nh || 400, MAX_IMG_WIDTH, MAX_IMG_HEIGHT);
          return [fitted.width, fitted.height];
        }
      });

      const doc = new Docxtemplater(zip, {
        paragraphLoop: true,
        linebreaks: true,
        modules: [imageModule],
        nullGetter() { return ""; }
      });
      
      const deviceStr = caseDoc?.device && typeof caseDoc.device === 'object'
        ? [caseDoc.device.used, caseDoc.device.brand, caseDoc.device.model].filter(Boolean).join(' · ')
        : '';
        
      const pasosData = [];
      if (Array.isArray(caseDoc?.testSteps)) {
        for (let i = 0; i < caseDoc.testSteps.length; i++) {
          const st = caseDoc.testSteps[i];
          const imgs = Array.isArray(st.images) ? st.images : [];
          const stepImages = [];
          for (const img of imgs) {
            const src = typeof img === 'string' ? img : img?.src;
            if (src && src.startsWith('data:')) {
              stepImages.push({ imagen: src });
            }
          }
          pasosData.push({
            idx: i + 1,
            titulo_paso: st.title || `Paso ${i + 1}`,
            imagenes: stepImages
          });
        }
      }

      doc.render({
        titulo: caseDoc?.projectName || caseDoc?.title || '—',
        caseId: caseDoc?.caseId || '—',
        entorno: caseDoc?.entorno || '—',
        canal: caseDoc?.canal || '—',
        estado: caseDoc?.estado || '—',
        dispositivo: deviceStr || '—',
        testData: caseDoc?.testData || '—',
        pasos: pasosData
      });
      const blob = doc.getZip().generate({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      return blob;
    }
  } catch (err) {
    console.warn("No se pudo usar la plantilla personalizada, usando por defecto.", err);
  }

  const title = caseDoc?.projectName || caseDoc?.title || 'Caso';
  const steps = Array.isArray(caseDoc?.testSteps) ? caseDoc.testSteps : [];

  const children = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 200 }
    }),
    ...metaParagraphs(caseDoc),
    new Paragraph({ text: '', spacing: { after: 200 } }),
    new Paragraph({
      spacing: { before: 120, after: 140 },
      children: [new TextRun({ text: 'Pasos del caso:', bold: true, size: 24, font: DOC_FONT, color: '141414' })]
    })
  ];

  if (steps.length === 0) {
    // No steps defined - do nothing
  } else {
    for (let idx = 0; idx < steps.length; idx++) {
      const step = steps[idx];
      const label = step?.title?.trim() || `Paso ${idx + 1}`;
      children.push(
        new Paragraph({
          spacing: { before: idx === 0 ? 0 : 200, after: 100 },
          children: [new TextRun({ text: label, font: DOC_FONT, size: 22, color: '141414' })]
        })
      );
      const images = Array.isArray(step?.images) ? step.images : [];
      if (images.length === 0) {
        // No images - do nothing
      } else {
        for (const img of images) {
          const src = typeof img === 'string' ? img : img?.src;
          if (!src) continue;
          const addedAt = typeof img === 'object' && img ? img.addedAt : null;
          const blocks = await imageBlocksForEntry(src, addedAt);
          children.push(...blocks);
        }
      }
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: DOC_FONT,
            size: 22
          }
        },
        title: {
          run: {
            font: DOC_FONT,
            bold: true,
            size: 56,
            color: '141414'
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838
            },
            margin: {
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440
            }
          }
        },
        children
      }
    ]
  });

  return Packer.toBlob(doc);
}
