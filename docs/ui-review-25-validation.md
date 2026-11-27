# #25 — Mapa panorámico

## Base y alcance

- Especificación #18 y ticket #25 consultados con `gh`; #19 confirmado CLOSED.
- Rama `feat/ui-review-25`, worktree `commandglass-ui-25`, creada desde
  `integration/ui-review-18` en `876436577c79785b3997e08fd786f00763c492fd`.
  `merge-base HEAD integration/ui-review-18` confirmó ese mismo ancestro antes de editar.
- Cambios propios: Mapa, StarMap, CSS de vista, pruebas `client/tests/map-25.spec.ts`.
  Frontera de pruebas: aplicación completa en Chromium con API/EventSource aislados,
  la frontera ya confirmada en #18. Puerto exclusivo `CG_UI_PORT=4325`, un worker.

## Decisiones visuales

- Composición Edge 2:1; dibujo SVG realmente rectangular, no un cuadrado centrado
  dentro de un panel mayor. El `viewBox` sigue el tamaño disponible mediante ResizeObserver.
- Proyección **esquemática**: posiciones, órbitas, cinturones, disco enfocado y ruta
  adaptan el eje horizontal. No se estiran los símbolos, textos ni objetivos táctiles.
  Se mantienen los datos originales y su compresión radial; los ángulos visuales
  en Edge no son rumbos de navegación. La ayuda lo indica expresamente.
  Fuera de Edge se conserva la proyección cuadrada anterior.
- Texto operativo 20–24 px, secundario 18 px, símbolos seleccionables y controles
  de zoom con objetivos de 48 px. Las etiquetas SVG conservan tamaño físico al ampliar.
- Detalle, ruta y saltos contiguos, con desplazamiento local y foco de teclado.
  Saltos en Edge usan enlaces de sistema con número de visitas y estado sin datos;
  el gráfico original continúa fuera de Edge.
- A alturas de estrés ≤600 px, ayuda/leyenda y columna de detalle disponen de
  desplazamiento propio para conservar el mapa y sus controles. No se oculta información.
- Se explicita «lugares registrados, no posición exacta». Carga y error de petición
  tienen texto legible y reintento; la ausencia del starmap conserva los lugares.

## Red → green y resultados

- Primer test, con fuentes locales disponibles: ancho dibujado **532.8 px**,
  **25.5%** del interior de 2088 px; falla el requisito ≥60%.
- Resultado: **1359.3 × 354.1 px**, **65.1%** del interior (medida conservadora
  respecto a todo `main`). El test mide `viewBox × getScreenCTM`, no solo la caja
  del SVG. Comprueba además separación horizontal de planetas >60% del dibujo.
- Segundo rojo: carga a 14 px; verde a 20 px con fallo/reintento.
- Estrés 1707×480 detectó mapa recortado; se corrigió mediante desplazamiento local.
- Otra comprobación de estrés detectó Reset view visible solo al 27%; controles
  en fila horizontal a ≤600 px conservan los tres objetivos completamente visibles.
- Revisión de captura detectó salto Pyro parcialmente recortado; un nuevo test falló
  con visibilidad 66.7%, y pasó al reservar altura suficiente al panel.
- Pruebas de selección, doble toque/clic, migas, ubicación actual, sistemas y saltos;
  nombre largo de luna; 35 lugares y paradas largas; teclado End alcanza el último
  registro sin mover el mapa; controles de zoom y ruta dibujada.
- Pan con ratón, rueda, pan táctil y pellizco con dos dedos mediante
  `Input.dispatchTouchEvent` de Chromium/CDP: se comprueba movimiento visible de
  planetas y restauración, no solo presencia de manejadores.
- Matriz EN/ES × RSI/Anvil a 2560×720, 2048×576, 1707×480 y 1280×960,
  navegación de diez destinos, persistencia de preferencias, sin overflow horizontal.
- Suite ampliada de regresión: **38/38** antes del último ajuste local del panel de
  saltos; incluye Now, marco/Bitácora #19, Contratos y Telemetría (el patrón
  `edge.spec.ts` también selecciona esos archivos).
- `npm run typecheck` en raíz (servidor y cliente) y `npm run build`: correctos.

### Verificación final después de integrar

- Commit de implementación: `d842674`.
- Merge de `integration/ui-review-18` en `2e580c4` (incluye #20) hacia esta rama:
  `0d53ae0`; sin conflictos.
- **45/45 Playwright**, incluidos **9/9 de Mapa**, después del merge:
  `CG_UI_PORT=4325 npm --prefix client run test:ui -- map-25.spec.ts edge.spec.ts ui-review-19.spec.ts ui-review-20.spec.ts --workers=1`.
- Tipos raíz/cliente y build repetidos después del merge: correctos.
- Evidencias finales copiadas al directorio externo indicado abajo.

## Evidencia comparable

Directorio externo persistido:
`C:\Users\Usuario\AppData\Local\Temp\opencode\map-25-evidence\`

- `before.png`: base 8764365, 2560×720, EN, RSI, mismos lugares y ruta.
- `after.png`: nueva composición, mismo viewport/idioma/tema/datos.
- `RSI-EN.png`, `RSI-ES.png`, `Anvil-EN.png`, `Anvil-ES.png`: matriz final.

Las capturas muestran la hora real de cada ejecución. Fixtures deterministas en
`client/tests/map-25.spec.ts`; las capturas originales se generan en
`client/test-results/` (directorio ignorado). Se revisaron visualmente antes/después.
Se copiaron dependencias del cliente localmente porque la junction de node_modules
impedía a Vite servir fuentes desde fuera de su allow-list; no se cambiaron dependencias.

## Límites reales

Chromium/CDP ejercita eventos táctiles del navegador, no el digitalizador Corsair,
Electron ni la escala física de Windows. Pendiente #26: lectura a distancia de brazo,
precisión táctil real, comodidad del formato esquemático y pellizco/pan físico.
Las resoluciones de estrés no son certificación de soporte físico.
