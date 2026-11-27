# Edge #6 — Ahora y marco compartido

Fecha: 2026-11-27. Base: `7fc73824b6b6b307f363b5385dab1d0ee9317206`.
Spec: lacruzwebdev/CommandGlass#5; slice: #6.

## Medición previa a la composición

Consulta de solo lectura con Electron 45.3.4 (`screen.getAllDisplays()`):

| Pantalla | Bounds DIP | scaleFactor |
| --- | --- | --- |
| AW3425DW | 3440×1440, posición 0,0 | 1 |
| LG HDR WFHD | 2560×1080, posición 3440,548 | 1 |
| XENEON EDGE | 2560×720, posición 494,1440 | 1 |

La Edge anuncia una superficie física de 2560×720 (size DIP × scaleFactor).
Escala efectiva informada por Electron en Windows: 1 (100%).
Se creó y destruyó una ventana **oculta**, sin marco y no enfocable en los bounds
de la Edge; un documento vacío devolvió `innerWidth=2560`, `innerHeight=720`,
`devicePixelRatio=1`; `webContents.getZoomFactor()` devolvió 1.
No se inició el servidor de juego ni se cambió configuración de pantalla.
El script temporal de consulta se eliminó.

Es una medición real del monitor disponible, pero el viewport y zoom del renderer
son **provisionales**: no se inspeccionó la ventana instalada con su sesión de usuario.
La comprobación final en esa ventana y la lectura/tacto físicos corresponden a #10.
2048×576 y 1707×480 se ejercitan como estrés CSS, no como escalas Windows medidas
ni como matriz de soporte. Cambiar DPR solo no representa esos tamaños.

## Implementación y límites

- CSS panorámico separado, acotado a ancho ≥1600 y alto ≤900 CSS.
- Diez accesos inferiores compartidos, también dentro del marco inmersivo.
- Ahora en cuatro columnas, regiones con scroll independiente; sesión con más
  altura que salud para conservar las nueve cifras simultáneas a 2560×720.
- Contexto integrado en Ahora; el HUD tradicional se sustituye solo allí y en Edge.
  Shard pasa a la tarjeta de sesión. Las demás vistas mantienen su contenido/HUD.
- Texto operativo 20–24 px, secundario 18 px, objetivos ≥48 px en la superficie
  de esta slice. El contenido específico de Mandos y Telemetría tiene slices propias.
- API y dominio sin cambios; los fallos de carga de eventos se muestran con reintento.
  Se cancelan lógicamente respuestas obsoletas al desmontar/cambiar de sesión.

## Evidencia automatizada

Frontera acordada: UI completa con Playwright. Datos deterministas a través de
EventSource sustituido y respuestas HTTP interceptadas. Todas las rutas `/api/**`
fallan cerradas por defecto, también en las pruebas previas de tema: no alcanzan
el proxy del PC ni envían mandos reales.

Ciclos red→green observados:

1. Archivo parcialmente fuera del viewport y navegación ausente en Mandos →
   diez botones visibles y pulsables sin desplazar el menú.
2. Composición vertical sin regiones/contexto único → siete regiones simultáneas,
   contexto estable al desplazar contratos, heridas y eventos.
3. Sin estado de carga/error de eventos → mensajes explícitos y reintento.
4. Vacío a 14 px → vacío/secundario ≥18 px y eventos operativos ≥20 px.
5. Cifras inferiores de sesión fuera del panel → mayor reparto de altura a sesión.
6. Geometría detectó 2 px de overflow por el margen de cabecera → padding coherente,
   sin overflow horizontal en las siete regiones.

Suite UI: navegación táctil por las diez secciones; nombres largos, 15 contratos,
seis heridas, 14 eventos, nueve estadísticas; espera/sin conexión, vacío, carga,
error y reintento; ambos idiomas y temas; foco/teclado, enlace de rescate, persistencia
del tema al entrar/salir de Mandos; geometría sin solapes y capturas en los tres
viewports. Las capturas se generan en `client/test-results/` al ejecutar la suite.

Comandos: `npm --prefix client run test:ui`, `npm run typecheck`, `npm run build`,
`npm test`. Sin dependencias nuevas; instalación reproducible con `npm ci`
y `npm --prefix client ci`.
Para evitar reutilizar el servidor de otro worktree, la ejecución final establece
`CG_UI_PORT=4186`; Playwright crea su propio Vite con puerto estricto y lo detiene
al terminar. Sin esa variable se mantiene el puerto habitual 4173.

Resultados: **15/15 pruebas UI**, **58/58 pruebas de servidor**, typecheck y
compilación Vite correctos. Las ocho pruebas existentes de tema también pasan
con las APIs aisladas; siete pruebas cubren esta slice. `git diff --check` limpio.

## Pendiente físico

No se certifican lectura a distancia de brazo, precisión táctil, foco temporal
Electron ni mantener/liberar acciones de juego. No se interactuó con una partida.
El montaje físico y la confirmación del viewport/zoom de la aplicación instalada
quedan para #10. Los tamaños de estrés pueden necesitar scroll adicional dentro
de paneles; no se reduce la tipografía ni se aplica zoom para hacerlos caber.
