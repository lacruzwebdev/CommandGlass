# Mandos: cuatro modos y superficies auxiliares — #9

Fecha: 2026-11-27. Padre: #5. Frontera confirmada: UI completa con Playwright.

## Base e integración

- Worktree: `C:\Users\Usuario\AppData\Local\Temp\opencode\commandglass-edge-9`.
- Rama: `feat/edge-9`.
- Base comprobada: `7c5324edc80eb3668c3deb9a95df6b4ccad18132` (#6 y #8).
- Implementación inicial: `cfcafe7`.
- Integración incorporada en esta rama: `efb6bfbc50aa6f03b36e4b332532f7120d4cdeac`
  (incluye #7); merge sin conflictos `dfa9cc92eb5bb80778818cadee7b6f93b0d8e8da`.

## Composición implementada

`client/src/views/mandos-edge.css` extiende las medidas de #8 a los seis modos
en el breakpoint existente: ancho CSS ≥1600 y alto ≤900.

- A pie redistribuye las seis selecciones de arma en dos filas y enfundar en
  una fila completa. Se conserva cada acción, sin reducir mediante zoom.
- Minería da anchura útil al control de potencia y conserva láser, tipo,
  módulos, escáner y confirmación de carga.
- Chatarreo conserva disposición de cabezales, separación, tractor y escáner;
  la fila de selección de cabezales admite etiquetas en varias líneas.
- Social conserva invitaciones, gestos y cruceta de señales.
- Texto operativo 20–24 px, secundario 18 px y objetivos mínimos 48×48 px.
- Buscador con campo flexible, resultados en tres columnas y desplazamiento
  independiente. Las filas crecen con etiqueta, tecla e insignia; cierres y
  filtros permanecen accesibles. Emergencias conserva sus cinco acciones.
- Avisos con cierre táctil, texto legible y fila propia. Mientras hay aviso,
  el cuerpo puede desplazarse para mantener accesibles el dock y la navegación.
  Se conservan los tiempos de desaparición existentes.
- Estado explícito de carga; errores, envío no disponible, resultados vacíos y
  acciones sin tecla mantienen mensajes legibles.

Estas reglas sustituyen en Edge las medidas fijas/reducción de la rueda descritas
en la sección tradicional de Mandos de `client/DESIGN.md`. Fuera del breakpoint
se mantiene la composición tradicional; foco, teclado y confirmaciones son
comportamiento común de Mandos.

## Interacción

- Abrir buscador enfoca su campo nativo; emergencia enfoca el cierre. Escape o
  el cierre devuelven el foco al control de apertura si sigue montado.
- Los controles cubiertos por una hoja quedan inertes. Los modos y navegación
  siguen disponibles. No se añade teclado virtual ni se modifica el puente
  de foco temporal de Electron.
- Espacio/Intro mantienen y liberan las acciones continuas; perder foco,
  cancelar, cambiar de modo/contexto o abrir una hoja libera la pulsación.
- Las confirmaciones requieren 1,5 s también con teclado. La búsqueda reutiliza
  las confirmaciones declaradas en los modos y emergencias, incluida la carga
  volátil; una pulsación breve no las envía.
- Se conserva el protocolo existente `tap/down/up` y `confirm`; las pruebas
  interceptan todas las APIs, SSE y foco. No se inició backend ni se enviaron
  acciones a una partida.

## Evidencia TDD

Ciclos rojo → verde observados:

1. Etiqueta de arma a 14 px → 20 px y geometría completa de los cuatro modos.
2. Campo del buscador a 15 px → 20 px; secundarios y controles auxiliares.
3. Buscador sin foco inicial → foco nativo y retorno con Escape.
4. Mantener con teclado sin envío → `down/up`, cancelación y confirmación.
5. Aviso a 14 px y sin cierre → fila propia, 20 px y cierre accesible.
6. Carga sin mensaje → estado explícito de 18 px.
7. Emergencia en búsqueda sin contrato de confirmación → mantener 1,5 s.
8. Revisión visual: resultado con tecla/insignia recortado y dock parcialmente
   oculto durante un aviso → regresiones geométricas y composición corregida.

`client/tests/mandos-extra.spec.ts` añade 12 pruebas. La fixture complementa la
de #8 sin alterar sus casos. Cubre acciones representativas, etiquetas largas,
separación de objetivos, ausencia de recortes, desplazamiento, foco, teclado,
toque emulado, cancelación, errores, carga, vacío, sin tecla, idioma y tema.
Las seis pruebas de #8 conservan cobertura de Nave/Combate, foco del juego,
cancelación de puntero, cambio de modo/sección y cambios SSE.

## Comprobaciones y reproducción

PowerShell, PATH del proceso:

```powershell
$env:PATH = "C:\Program Files\nodejs;C:\Program Files\Git\cmd;$env:PATH"
$env:CG_UI_PORT = '4189'
npm.cmd --prefix client run test:ui
npm.cmd run typecheck
npm.cmd run build
git diff --check
```

Servidor Vite propio en 4189, con puerto estricto y sin reutilizar otro servidor.
Chromium táctil emulado, 2560×720 CSS, movimiento reducido.
2048×576 y 1707×480 se prueban únicamente como estrés: permiten desplazamiento
del cuerpo y conservan cierre/buscador y navegación; no constituyen una matriz
de soporte ni acreditan tamaños derivados de una escala física nueva.

Resultado final tras incorporar #7: suite UI **41/41**, typecheck raíz/cliente,
build Vite y `git diff --check` correctos.

Capturas locales reproducibles en `client/test-results/mandos-extra-*/`:
`On foot.png`, `Mining.png`, `Salvage.png`, `Social.png`, `search.png`,
`emergency.png`, `feedback.png`, `stress-2048.png` y `stress-1707.png`.
Se adjuntan también a los resultados Playwright. Los artefactos generados no
se incorporan al repositorio.

## Pendiente físico — #10

La lectura a distancia de brazo, precisión táctil real, mantenimiento/liberación
en hardware y retorno del foco temporal al escribir en Electron requieren
comprobación física con el usuario. Esta slice no vuelve a medir DPI/escala:
la medición inicial está en `edge-6-validation.md`. Las capturas y Chromium
emulado no sustituyen esa evidencia ni desbloquean por sí mismos #10.
