# Glosario de campos

Referencia alineada con la validación del servidor (`backend/caseValidation.js`, `backend/index.js`) y el formulario (`frontend/src/pages/UseCaseForm.jsx`). Los límites numéricos vienen del backend salvo que se indique otro origen.

## Casos de uso (`cases`)

| Campo | Descripción | Notas / límites |
|-------|-------------|-----------------|
| `_id` | Identificador NeDB del documento | Generado por la base de datos |
| `managementId` | Identificador interno único | Generado en `POST /api/cases`; no suele editarse en UI |
| `caseId` | **ID de caso** visible (referencia de negocio) | Obligatorio al crear; único entre casos no borrados; máx. 200 caracteres |
| `projectName` | Nombre / título principal mostrado en listas | Máx. 400; en creación, si falta `title` se puede duplicar desde uno de los dos |
| `title` | Título alternativo / compatibilidad | Máx. 400; sincronización con `projectName` en creación |
| `entorno` | Entorno de prueba (ej. preproducción) | Obligatorio al crear; máx. 200 |
| `canal` | Canal (web, app, etc.) | Obligatorio al crear; máx. 200 |
| `estado` | Estado funcional del caso | Obligatorio al crear; máx. 200; presets en configuración |
| `estadoColor` | Color hex asociado al estado | `#RRGGBB`; por defecto `#9E9E9E` si falta |
| `status` | Estado de **revisión** | Solo se acepta `Draft` en validación; máx. 64 |
| `device` | Dispositivo | Objeto `{ used, brand, model }` cadenas máx. 200 cada una |
| `testData` | Datos de prueba libres | Texto; máx. 100000 caracteres |
| `testSteps` | Pasos del caso | Array; máx. **200** pasos por caso |
| `testSteps[].id` | Id del paso | Si falta, se genera; máx. 128 |
| `testSteps[].title` | Título del paso | Máx. 2000 |
| `testSteps[].createdAt` | Fecha del paso | ISO string opcional |
| `testSteps[].images` | Imágenes del paso | Máx. **60** imágenes por paso; cada `src` data URL o `https://` / `http://`; data URL máx. ~18 MB por imagen |
| `imageOrderV2` | Flag de orden de imágenes (UI) | Boolean; por defecto `true` en creación |
| `folderId` | Carpeta contenedora | `null` o id string; al borrar carpeta, el backend pone `null` en los casos |
| `isViewed` | El usuario ya abrió el caso desde listas | Boolean; se usa para insignia “nuevo” / notificaciones de lista |
| `isDeleted` | En papelera (soft delete) | Boolean |
| `createdAt` / `updatedAt` | Auditoría | ISO; `updatedAt` en actualizaciones |

**Cuerpo HTTP:** el servidor acepta JSON hasta **20 MB** (`backend/index.js`); casos muy pesados pueden devolver 413.

## Carpetas (`folders`)

| Campo | Descripción | Notas |
|-------|-------------|--------|
| `_id` | Id NeDB | Automático |
| `name` | Nombre visible | Validación: no vacío, caracteres permitidos (`folderValidation.js`) |
| `color` | Color de acento | Hex `#RRGGBB` |
| `isDeleted` | En papelera | Al eliminar carpeta sin permanente: casos pasan a `folderId: null` |

## Configuración global (`/api/settings` → `appSettings`)

Documento `_id: 'app'`. Campos expuestos tras `mergeSettingsResponse`:

| Campo | Descripción |
|-------|-------------|
| `userName` | Nombre mostrado en perfil / barra |
| `userEmail` | Email (máx. 320 en PUT) |
| `theme` | `light` o `dark` |
| `entornoPresets` | Lista de strings sugeridos para entorno (máx. 100 entradas) |
| `canalPresets` | Lista de strings para canal |
| `estadoPresets` | Lista de `{ name, color }` para estados |
| `estadoCustomColors` | Colores hex adicionales para paletas (hasta 48 únicos) |
| `dispositivoPresets` / `marcaPresets` / `modeloPresets` | Listas de sugerencias |
| `stepTemplates` | Plantillas de pasos (plantillas de configuración) |

## Exportación DOCX

Los informes generados en cliente (`frontend/src/utils/exportCaseDocx.js`) usan **página A4** explícita y márgenes de 1" en el código, para coherencia entre entornos (ver el mismo fichero para valores DXA).
