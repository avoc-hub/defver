# Arranque paso a paso

## 1. Comprobar Node y npm

```bash
node -v
npm -v
```

Se recomienda Node **18** u **20** (LTS).

## 2. Instalar dependencias

En la **raíz del proyecto** (donde está el `package.json` con `workspaces`):

```bash
npm install
```

Esto instala dependencias de la raíz y enlaza `frontend` y `backend` como workspaces.

Si prefieres instalar cada parte por separado:

```bash
npm run install:all
```

## 3. Arrancar en desarrollo

Desde la raíz:

```bash
npm run dev
```

Verás dos procesos (backend y frontend). Por defecto:

| Servicio | URL |
|----------|-----|
| Interfaz (Vite) | http://localhost:5173 |
| API REST | http://localhost:5000/api |

El cliente en `frontend/src/api.js` usa `baseURL: http://localhost:5000/api`. Si cambias el puerto del backend, ajusta esa URL o usa variables de entorno en tu flujo de despliegue.

## 4. Variables de entorno (backend)

El servidor carga `dotenv` si existe un fichero `.env` en `backend/`. Lo habitual es:

- `PORT` — puerto HTTP (por defecto **5000**).

No es obligatorio crear `.env` para desarrollo local si el puerto 5000 te sirve.

## 5. Dónde se guardan los datos

NeDB persiste en ficheros bajo:

- `backend/data/folders.db`
- `backend/data/cases.db`
- `backend/data/appSettings.db`

Haz copias de seguridad de esa carpeta si quieres respaldar el contenido. No commitees datos personales al repositorio si no deben ser públicos.

## 6. Problemas frecuentes

### El frontend no carga datos / errores de red

- Comprueba que el **backend** esté en marcha y escuchando en el mismo host/puerto que `frontend/src/api.js`.
- El backend usa **CORS** abierto en desarrollo; si cambias dominios, revisa `backend/index.js`.

### Puerto 5000 u ocupado

- Cambia `PORT` en `.env` del backend o al lanzar el proceso, y actualiza `baseURL` en el frontend en consecuencia.

### Puerto 5173 ocupado

- Vite elegirá otro puerto y lo mostrará en consola; abre la URL que indique.

### Cuerpo de petición demasiado grande (413)

- El servidor acepta JSON hasta **20 MB** (`bodyParser` en `backend/index.js`). Casos con muchas imágenes en base64 pueden acercarse al límite; reduce tamaño de imágenes o número de pasos.

### Demasiadas peticiones (429)

- Hay un **rate limit** suave en `/api/` (ventana de 15 minutos). Espera unos minutos o ajusta límites en desarrollo solo si es necesario.
