# #21 — Contratos legibles

## Alcance y decisiones

- Rama `feat/ui-review-21`, creada desde `integration/ui-review-18`; merge-base inicial verificado: `e866657133dcd425a5a916ed26d5c53d8b33014b`.
- Frontera confirmada en #18: aplicación completa en Playwright, API y eventos simulados; sin interfaces de prueba en producción.
- `client/src/views/contracts-edge.css`, importado solo por Contratos, aplica a ≥1600 px y ≤900 px de alto.
- Dos columnas: briefings/resumen/tipos/facciones con desplazamiento propio; historial más ancho, con búsqueda y filtros fijos sobre registros desplazables. Ambas regiones se pueden enfocar con teclado. No se ocultan objetivos, metadatos, estadísticas ni información de comunidad/wiki.
- Texto operativo 20–22 px; secundario, fechas, insignias y etiquetas 18 px; cifras 24–28 px. Botones/búsqueda ≥48 px. Títulos, facciones y etiquetas largas envuelven sin elipsis. Estados conservan los colores semánticos.
- Se distingue el fallo de carga inicial de una espera y se permite reintentar, en ambos idiomas.
- El CSS tradicional sigue aplicándose fuera de Edge. Los temas, las fuentes y las superficies usan los tokens existentes.

## Verificación ejecutada (2026-11-27)

- TDD rojo: título de contrato calculado a **15 px**, mínimo requerido 20 px.
- TDD rojo de estados: respuesta 503 seguía mostrando carga y no había alerta; verde con error legible y reintento.
- `CG_UI_PORT=4321 npx playwright test contracts-edge --workers=1`: **6/6**.
- `CG_UI_PORT=4321 npx playwright test --workers=2`: **48/48**, incluyendo Ahora, navegación, temas, Telemetría y Mandos.
- `npm run typecheck`: correcto (servidor y cliente).
- `npm run build`: correcto.
- `git diff --check`: correcto.
- Viewports: **2560×720**, estrés **2048×576 / 1707×480**, escritorio no Edge **1280×1000**. Chromium, entrada táctil emulada y movimiento reducido.
- Datos: 75 contratos con títulos largos, 24 objetivos por contrato, facción larga, importes grandes, wiki y comunidad. Búsqueda de objetivos/sin coincidencias, filtros por tipo/resultado, apertura de objetivos/briefing, cargar más hasta registro 75, foco visible y desplazamiento sin mover controles/registros vecinos.
- Matriz RSI/Anvil × EN/ES en los cuatro tamaños; persistencia al navegar a Ahora y volver, diez accesos visibles en Edge, sin scroll horizontal de página. Loading/error/retry/empty probados.

## Evidencia visual

Directorio externo:
`C:\Users\Usuario\AppData\Local\Temp\opencode\ui-21-evidence`

- Antes: `before/contracts-edge-contracts-k-8c1e1-endently-scrollable-history/contracts.png`.
- Después equivalente: `after/contracts-edge-contracts-k-8c1e1-endently-scrollable-history/contracts.png`.
- Mismo viewport 2560×720, tema RSI, idioma EN y datos; ambos tras llevar el primer registro a la vista. El reloj de cabecera sigue siendo real.
- Matriz visual: `after/contracts-edge-active-brie-759fe-s-and-languages-at-2560×720/active-{RSI,Anvil}-{EN,ES}.png`; directorios hermanos para otros tamaños.
- Rojo/trace: `before/` y `states-red/`. Capturas de la suite completa: `full/`.
- Revisión visual realizada sobre antes/después e imagen Anvil/ES con briefing activo: historial gana jerarquía, títulos completos y filtros permanecen contiguos; el briefing largo se recorre en su columna.

La unión inicial a `client/node_modules` compartido impedía a Vite servir fuentes por su allow-list. Se sustituyó **solo esa unión local** por una copia de las dependencias; las capturas antes/después documentadas y las verificaciones finales cargaron las fuentes reales. No se modificó configuración de producción ni dependencias compartidas.

## Pendientes

Lectura a distancia de brazo y precisión táctil en la Edge física corresponden a la validación integrada #26; no se han certificado mediante estas pruebas de navegador. Las resoluciones de estrés tampoco certifican escalado físico de Windows.
