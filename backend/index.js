const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const crypto = require('crypto');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const { foldersDb, casesDb, appSettingsDb } = require('./db');
const { validateFolderName } = require('./folderValidation');
const { buildCreatePayload, buildUpdatePayload, normalizeFolderColor, sanitizeImageEntry } = require('./caseValidation');

function sanitizeTemplateStepImages(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw.slice(0, 60)) {
    const r = sanitizeImageEntry(item && typeof item === 'object' ? item : { src: typeof item === 'string' ? item : '' });
    if (r.value) out.push(r.value);
  }
  return out;
}

const DEFAULT_APP_SETTINGS = {
  _id: 'app',
  userName: '',
  userEmail: '',
  theme: 'light',
  entornoPresets: [],
  canalPresets: [],
  estadoPresets: [],
  dispositivoPresets: [],
  marcaPresets: [],
  modeloPresets: [],
  stepTemplates: [],
  estadoCustomColors: [],
  useCustomDocxTemplate: false,
  activeDocxTemplate: ''
};

function mergeSettingsResponse(doc) {
  const d = doc || {};
  return {
    _id: d._id ?? 'app',
    userName: typeof d.userName === 'string' ? d.userName : '',
    userEmail: typeof d.userEmail === 'string' ? d.userEmail : '',
    theme: d.theme === 'dark' ? 'dark' : 'light',
    entornoPresets: Array.isArray(d.entornoPresets) ? d.entornoPresets : [],
    canalPresets: Array.isArray(d.canalPresets) ? d.canalPresets : [],
    estadoPresets: Array.isArray(d.estadoPresets) ? d.estadoPresets : [],
    dispositivoPresets: Array.isArray(d.dispositivoPresets) ? d.dispositivoPresets : [],
    marcaPresets: Array.isArray(d.marcaPresets) ? d.marcaPresets : [],
    modeloPresets: Array.isArray(d.modeloPresets) ? d.modeloPresets : [],
    stepTemplates: Array.isArray(d.stepTemplates) ? d.stepTemplates : [],
    estadoCustomColors: Array.isArray(d.estadoCustomColors) ? d.estadoCustomColors : [],
    useCustomDocxTemplate: Boolean(d.useCustomDocxTemplate),
    activeDocxTemplate: typeof d.activeDocxTemplate === 'string' ? d.activeDocxTemplate : ''
  };
}

async function getAppSettings() {
  let doc = await appSettingsDb.findOne({ _id: 'app' });
  if (!doc) {
    await appSettingsDb.insert({ ...DEFAULT_APP_SETTINGS });
    doc = await appSettingsDb.findOne({ _id: 'app' });
  }
  return doc;
}

const TEMPLATES_DIR = path.join(__dirname, 'data', 'docx');
if (!fs.existsSync(TEMPLATES_DIR)) fs.mkdirSync(TEMPLATES_DIR, { recursive: true });

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas peticiones. Prueba de nuevo en unos minutos.' }
});

app.use(helmet());
app.use(compression());
app.use(cors());
app.use('/api/', apiLimiter);
app.use(bodyParser.json({ limit: '50mb' }));

app.get('/api/templates', (req, res) => {
  try {
    const files = fs.existsSync(TEMPLATES_DIR) ? fs.readdirSync(TEMPLATES_DIR) : [];
    res.json({ templates: files.filter(f => f.endsWith('.docx')) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/template', (req, res) => {
  const name = req.query.name || 'custom-template.docx';
  const targetPath = path.join(TEMPLATES_DIR, path.basename(name));
  if (fs.existsSync(targetPath)) {
    res.download(targetPath, name);
  } else {
    res.status(404).json({ error: 'No template found' });
  }
});

app.post('/api/template', async (req, res) => {
  try {
    if (req.body && req.body.base64) {
      const buffer = Buffer.from(req.body.base64, 'base64');
      const name = req.body.name ? path.basename(req.body.name) : 'custom-template.docx';
      const targetPath = path.join(TEMPLATES_DIR, name);
      fs.writeFileSync(targetPath, buffer);
      return res.json({ success: true, message: 'Template guardado correctamente' });
    } else {
      return res.status(400).json({ error: 'Falta el archivo base64' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/template', (req, res) => {
  try {
    const name = req.query.name || 'custom-template.docx';
    const targetPath = path.join(TEMPLATES_DIR, path.basename(name));
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    res.json({ success: true, message: 'Plantilla eliminada' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/settings', async (req, res) => {
  try {
    const doc = await getAppSettings();
    const merged = mergeSettingsResponse(doc);
    const body = JSON.stringify(merged);
    const etag = `W/"${crypto.createHash('sha1').update(body).digest('base64')}"`;
    if (req.headers['if-none-match'] === etag) {
      res.set('Cache-Control', 'private, max-age=60');
      res.set('ETag', etag);
      return res.status(304).end();
    }
    res.set('Cache-Control', 'private, max-age=60');
    res.set('ETag', etag);
    res.json(merged);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    await getAppSettings();
    const patch = {};
    if (typeof req.body.userName === 'string') patch.userName = req.body.userName.trim().slice(0, 200);
    if (typeof req.body.userEmail === 'string') patch.userEmail = req.body.userEmail.trim().slice(0, 320);
    if (req.body.theme === 'light' || req.body.theme === 'dark') patch.theme = req.body.theme;
    if (typeof req.body.useCustomDocxTemplate === 'boolean') patch.useCustomDocxTemplate = req.body.useCustomDocxTemplate;
    if (typeof req.body.activeDocxTemplate === 'string') patch.activeDocxTemplate = req.body.activeDocxTemplate;
    if (Array.isArray(req.body.entornoPresets)) {
      patch.entornoPresets = req.body.entornoPresets
        .map(s => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
        .slice(0, 100);
    }
    if (Array.isArray(req.body.canalPresets)) {
      patch.canalPresets = req.body.canalPresets
        .map(s => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
        .slice(0, 100);
    }
    if (Array.isArray(req.body.estadoPresets)) {
      const hexOk = s => typeof s === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.trim());
      const list = req.body.estadoPresets
        .filter(e => e && typeof e === 'object')
        .map(e => {
          const name = typeof e.name === 'string' ? e.name.trim().slice(0, 200) : '';
          let color = typeof e.color === 'string' ? e.color.trim() : '';
          if (!hexOk(color)) color = '#9E9E9E';
          return { name, color };
        })
        .filter(e => e.name.length > 0)
        .slice(0, 100);
      const byName = new Map();
      for (const e of list) {
        byName.set(e.name, e);
      }
      patch.estadoPresets = Array.from(byName.values());
    }
    if (Array.isArray(req.body.estadoCustomColors)) {
      const hexOk = s => typeof s === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.trim());
      const seen = new Set();
      const out = [];
      for (const x of req.body.estadoCustomColors) {
        if (typeof x !== 'string') continue;
        const c = x.trim();
        if (!hexOk(c)) continue;
        const k = c.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(c);
        if (out.length >= 48) break;
      }
      patch.estadoCustomColors = out;
    }
    if (Array.isArray(req.body.dispositivoPresets)) {
      patch.dispositivoPresets = req.body.dispositivoPresets
        .map(s => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
        .slice(0, 100);
    }
    if (Array.isArray(req.body.marcaPresets)) {
      patch.marcaPresets = req.body.marcaPresets
        .map(s => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
        .slice(0, 100);
    }
    if (Array.isArray(req.body.modeloPresets)) {
      patch.modeloPresets = req.body.modeloPresets
        .map(s => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
        .slice(0, 100);
    }
    if (Array.isArray(req.body.stepTemplates)) {
      patch.stepTemplates = req.body.stepTemplates
        .filter(t => t && typeof t === 'object')
        .slice(0, 50)
        .map(t => {
          const name = typeof t.name === 'string' ? t.name.trim().slice(0, 200) : '';
          const steps = Array.isArray(t.steps)
            ? t.steps
              .filter(st => st && typeof st === 'object' && typeof st.title === 'string')
              .map(st => {
                const title = st.title.trim().slice(0, 2000);
                if (!title) return null;
                const images = sanitizeTemplateStepImages(st.images);
                return images.length ? { title, images } : { title };
              })
              .filter(Boolean)
              .slice(0, 200)
            : [];
          let id = typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 64) : crypto.randomBytes(12).toString('hex');
          return { id, name, steps };
        })
        .filter(t => t.name.length > 0);
    }
    if (Object.keys(patch).length === 0) {
      const doc = await getAppSettings();
      return res.json(mergeSettingsResponse(doc));
    }
    await appSettingsDb.update({ _id: 'app' }, { $set: patch });
    const doc = await getAppSettings();
    res.json(mergeSettingsResponse(doc));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/folders', async (req, res) => {
  try {
    const folders = await foldersDb.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 });
    res.json(folders);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/folders', async (req, res) => {
  try {
    const v = validateFolderName(req.body.name);
    if (!v.ok) return res.status(400).json({ error: v.code });
    let color = '#9E9E9E';
    if (req.body.color !== undefined && req.body.color !== null && String(req.body.color).trim() !== '') {
      const nc = normalizeFolderColor(req.body.color);
      if (nc.error) return res.status(400).json({ error: nc.error });
      color = nc.value;
    }
    const newFolder = {
      name: v.name,
      color,
      createdAt: new Date().toISOString(),
      isDeleted: false
    };
    const doc = await foldersDb.insert(newFolder);
    res.status(201).json(doc);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/folders/:id', async (req, res) => {
  try {
    const existingFolder = await foldersDb.findOne({ _id: req.params.id });
    if (!existingFolder) return res.status(404).json({ error: 'Carpeta no encontrada' });
    if (existingFolder.isDeleted === true && req.body.isDeleted !== false) {
      return res.status(404).json({ error: 'Carpeta no encontrada' });
    }

    const updatedFields = { updatedAt: new Date().toISOString() };
    if (req.body.name !== undefined) {
      const v = validateFolderName(req.body.name);
      if (!v.ok) return res.status(400).json({ error: v.code });
      updatedFields.name = v.name;
    }
    if (req.body.color !== undefined) {
      const nc = normalizeFolderColor(req.body.color);
      if (nc.error) return res.status(400).json({ error: nc.error });
      updatedFields.color = nc.value;
    }
    if (req.body.isDeleted === true || req.body.isDeleted === false) {
      updatedFields.isDeleted = Boolean(req.body.isDeleted);
    }
    await foldersDb.update({ _id: req.params.id }, { $set: updatedFields });
    const doc = await foldersDb.findOne({ _id: req.params.id });
    res.json(doc);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/folders/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (req.query.permanent) {
      await foldersDb.remove({ _id: id });
    } else {
      await foldersDb.update({ _id: id }, { $set: { isDeleted: true } });
      await casesDb.update({ folderId: id }, { $set: { folderId: null } }, { multi: true });
    }
    res.json({ success: true });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/cases', async (req, res) => {
  try {
    const cases = await casesDb.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 });
    res.json(cases);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/cases/:id', async (req, res) => {
  try {
    const doc = await casesDb.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
    if (!doc) return res.status(404).json({ error: 'Caso no encontrado' });
    res.json(doc);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/cases', async (req, res) => {
  try {
    const built = buildCreatePayload(req.body);
    if (built.error) return res.status(400).json({ error: built.error });
    const payload = built.payload;

    const existing = await casesDb.findOne({ caseId: payload.caseId, isDeleted: { $ne: true } });
    if (existing) return res.status(409).json({ error: 'Ya existe un caso con ese caseId' });

    const makeManagementId = async () => {
      for (let i = 0; i < 5; i++) {
        const managementId = crypto.randomBytes(16).toString('hex');
        const collision = await casesDb.findOne({ managementId, isDeleted: { $ne: true } });
        if (!collision) return managementId;
      }
      throw new Error('No se pudo generar managementId de forma única');
    };

    const managementId = await makeManagementId();
    const newCase = {
      ...payload,
      managementId,
      createdAt: new Date().toISOString(),
      isDeleted: false,
      isViewed: payload.isViewed === true
    };
    const doc = await casesDb.insert(newCase);
    res.status(201).json(doc);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/cases/:id', async (req, res) => {
  try {
    const built = buildUpdatePayload(req.body);
    if (built.error) return res.status(400).json({ error: built.error });
    const payload = built.payload;

    if (payload.caseId) {
      const existing = await casesDb.findOne({
        caseId: payload.caseId,
        _id: { $ne: req.params.id },
        isDeleted: { $ne: true }
      });
      if (existing) return res.status(409).json({ error: 'Ya existe un caso con ese caseId' });
    }

    const existingCase = await casesDb.findOne({ _id: req.params.id });
    if (!existingCase) return res.status(404).json({ error: 'Caso no encontrado' });
    if (existingCase.isDeleted === true && payload.isDeleted !== false) {
      return res.status(404).json({ error: 'Caso no encontrado' });
    }

    await casesDb.update(
      { _id: req.params.id },
      { $set: { ...payload, updatedAt: new Date().toISOString() } }
    );
    const doc = await casesDb.findOne({ _id: req.params.id });
    res.json(doc);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/cases/:id', async (req, res) => {
  try {
    if (req.query.permanent) {
      await casesDb.remove({ _id: req.params.id });
    } else {
      await casesDb.update({ _id: req.params.id }, { $set: { isDeleted: true } });
    }
    res.json({ success: true });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/trash', async (req, res) => {
  try {
    const cases = await casesDb.find({ isDeleted: true }).sort({ createdAt: -1 });
    const folders = await foldersDb.find({ isDeleted: true }).sort({ createdAt: -1 });
    res.json({ cases, folders });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/trash/restore', async (req, res) => {
  try {
    // Restaura todos los elementos en papelera; si la API es accesible en red amplia, evalúa desactivar o acotar por IDs.
    await casesDb.update({ isDeleted: true }, { $set: { isDeleted: false } }, { multi: true });
    await foldersDb.update({ isDeleted: true }, { $set: { isDeleted: false } }, { multi: true });
    res.json({ success: true });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/trash/empty', async (req, res) => {
  try {
    await casesDb.remove({ isDeleted: true }, { multi: true });
    await foldersDb.remove({ isDeleted: true }, { multi: true });
    res.json({ success: true });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.use((err, req, res, next) => {
  if (err.status === 413 || err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Cuerpo de la petición demasiado grande' });
  }
  next(err);
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status && err.status < 600 ? err.status : 500).json({
    error: err.message || 'Error interno'
  });
});

async function start() {
  try {
    await casesDb.ensureIndex({ fieldName: 'caseId' });
    await casesDb.ensureIndex({ fieldName: 'isDeleted' });
    await casesDb.ensureIndex({ fieldName: 'folderId' });
  } catch (e) {
    console.error('NeDB ensureIndex:', e.message);
  }
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`CWD: ${process.cwd()}`);
  });
  server.on('error', err => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Puerto ${PORT} ya está en uso. Cierra la otra instancia (otro terminal o proceso node) o define PORT distinto en .env.`);
    } else {
      console.error(err);
    }
    process.exit(1);
  });
}

start();
