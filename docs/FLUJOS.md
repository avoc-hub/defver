# Flujos de uso (ejemplos)

## Carpeta → caso → editar

1. Abre **Carpetas** (`/carpetas`).
2. Crea una carpeta (nombre y color) o entra en una existente.
3. Dentro de la carpeta, crea un **nuevo caso** o abre uno de la lista.
4. En el **formulario del caso**, rellena ID, título, entorno, canal, estado, pasos e imágenes.
5. **Guarda**; los cambios se persisten vía API.

## Listar todos los casos

1. Ve a **Casos** (`/casos`) para ver casos de todas las carpetas.
2. Usa búsqueda, ordenación y vista cuadrícula o lista según la barra superior.

## Exportar evidencia (un caso o varios)

1. Desde **Casos** o desde una **carpeta**, activa **Habilitar selección**, marca uno o más casos y usa **Exportar selección** (o exporta desde las acciones de una sola tarjeta).
2. Elige formato: **DOCX**, **HTML** o, si exportas varios, **ZIP** con varios ficheros.
3. El navegador descargará el archivo generado en el cliente.

## Selección y eliminación en bloque

En **Carpetas** (`/carpetas`), **Casos** (`/casos`), la **vista de una carpeta** (lista de casos dentro de la carpeta) y la **Papelera** (`/papelera`) puedes usar **Habilitar selección**, marcar elementos y actuar sobre todos a la vez (confirmación en modal cuando corresponde).

| Pantalla | Qué puedes hacer con lo seleccionado |
|----------|--------------------------------------|
| Carpetas | **Eliminar seleccionados**: borra varias carpetas; los casos no se eliminan, solo se **desvinculan** (`folderId` queda sin carpeta). |
| Casos (global o dentro de carpeta) | **Eliminar seleccionados**: envía varios casos a la **papelera** (eliminación suave). |
| Papelera | **Restaurar seleccionados** o **Eliminar seleccionados**: borrado **permanente** de lo marcado (casos y/o carpetas); no se puede deshacer. «Vaciar la papelera» sigue eliminando todo el contenido de la papelera. |

## Mover a la papelera (eliminación suave)

1. Elimina un **caso** o una **carpeta** desde el icono de papelera en la tarjeta, o marca varios con modo selección y **Eliminar seleccionados**, y confirma en el modal.
2. Los casos eliminados quedan marcados como borrados; las carpetas eliminadas desaparecen de la lista principal y los casos asociados se **desvinculan** (no se borran en bloque).

## Papelera: restaurar o borrar definitivamente

1. Abre **Papelera** (`/papelera`).
2. **Restaurar** un elemento (icono en la tarjeta) o **Restaurar seleccionados** / **Restaurar todo** cuando quieras recuperar varios o todo.
3. **Eliminar permanentemente** en la tarjeta afecta a un solo elemento; con selección activa, **Eliminar seleccionados** borra solo lo marcado de forma permanente.
4. **Vaciar la papelera** elimina de un golpe todo lo que quede en la papelera; confirma en el modal.

## Configuración

1. **Configuración** (`/configuracion`): perfil, tema, presets (entorno, canal, estado, dispositivo, etc.) y colores personalizados para estados/carpetas.
2. **Plantillas** (`/configuracion/plantillas`): plantillas reutilizables para pasos de caso.

## Preferencias de interfaz (barra superior)

En el menú de **Configuración** del usuario (icono de engranaje) puedes activar o desactivar la indicación visual de casos no abiertos (notificación en listas), según la opción disponible en tu versión.
