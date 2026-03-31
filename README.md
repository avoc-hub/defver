# Defver (incidencias-app)

Aplicación full stack para **gestionar casos de prueba / incidencias**: organizas trabajo en **carpetas**, creas **casos de uso** con pasos e imágenes, exportas evidencia en **DOCX**, **HTML** o **ZIP**, y usas una **papelera** con restauración y borrado permanente. En carpetas, listas de casos y papelera puedes usar **selección en bloque** (eliminar o restaurar varios elementos a la vez). Los datos se guardan en **NeDB** (ficheros locales en el servidor). Interfaz en **React (Vite)** y API **Express**.

**Alcance:** uso local o en red interna; **no** incluye autenticación multi-usuario, organizaciones tipo SaaS ni Better Auth (ver [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)).

## Requisitos

- **Node.js** LTS (18 o 20 recomendado)
- **npm** (incluido con Node)

## Estructura del monorepo

| Ruta | Rol |
|------|-----|
| `package.json` | Workspaces `frontend` y `backend`; script `npm run dev` arranca API + Vite |
| `frontend/` | SPA React, Vite, cliente HTTP hacia `/api` |
| `backend/` | Express, NeDB en `backend/data/*.db` |

## Inicio rápido

Desde la **raíz del repositorio**:

```bash
npm install
npm run dev
```

- **Frontend (Vite):** [http://localhost:5173](http://localhost:5173) (puerto por defecto de Vite)
- **API:** [http://localhost:5000/api](http://localhost:5000/api) (configurable con `PORT` en el backend)

Si es la primera vez o faltan dependencias en subcarpetas:

```bash
npm run install:all
```

## Documentación

- [Arranque paso a paso y solución de problemas](docs/GETTING_STARTED.md)
- [Flujos de uso de ejemplo](docs/FLUJOS.md)
- [Glosario de campos (casos, carpetas, configuración)](docs/CAMPOS.md)

## Scripts útiles (raíz)

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Backend + frontend en paralelo (`concurrently`) |
| `npm run dev:backend` | Solo API |
| `npm run dev:frontend` | Solo Vite |
| `npm run install:all` | Instala dependencias en raíz, `backend` y `frontend` |
