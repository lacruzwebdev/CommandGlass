# Mandos Nave / Combate — #8

Base: integración #6, `c15660ad5d5227562e7527bf526ad7e186afc3f3`.

## Composición

`client/src/views/mandos-edge.css` aplica únicamente a Nave/Combate en el
breakpoint Edge existente (ancho CSS ≥1600, alto ≤900).
Laterales y centro reparten el ancho 1:1,15:1; el control cuántico responde
a la altura disponible. Combate distribuye las mismas siete acciones centrales
en filas: fijar 1–3, fijación automática, marcar 1–3. No usa zoom.
Texto operativo 20–24 px, secundario 18 px, objetivos mínimos 48×48 px.
La navegación inferior de #6 sigue visible. No se añade otra copia del HUD.
En alturas de estrés la composición puede desplazarse manteniendo la
navegación global; no se declara una nueva matriz de soporte.

El protocolo de acciones no cambia. Los botones liberan una pulsación mantenida
al cancelar, desmontarse, cambiar modo/overlay/nave/sesión o perder foco.
Las confirmaciones siguen requiriendo mantener 1,5 s; cancelar antes no envía.
Los otros cuatro modos conservan su composición; #9 completa sus medidas y
las superficies auxiliares (buscador, emergencias y avisos).

## Evidencia automatizada

Playwright, Chromium táctil emulado a 2560×720 CSS, puerto aislado 4189.
`edge-fixture` aísla todas las APIs; `mandos-fixture` sustituye catálogo,
foco, SSE y envío. No se inicia backend ni se envían acciones al juego.

TDD:
- Rojo: objetivo de 46 px y texto original inferior a 20 px; verde tras CSS propio.
- Rojo: al cambiar de modo faltaba `up`; verde tras liberar durante limpieza.
- Rojo: fijación automática quedaba en una sola columna; verde al corregir
  la especificidad de su colocación.

Pruebas de lectura, etiquetas largas, ausencia de solapamientos, navegación,
idioma, tema independiente de la nave, foco teclado, toque, mantener/soltar,
cancelación de puntero, cambio de modo/sección/contexto SSE, pérdida de foco
y confirmación/cancelación de emergencia. Capturas en los artefactos Playwright.

Resultados: suite UI completa 21/21 (6 pruebas propias de Mandos), typecheck
raíz/cliente y build Vite correctos. `git diff --check` correcto.

La comprobación física a distancia de brazo, precisión táctil y foco temporal
de Electron sigue pendiente en #10. Las capturas no la sustituyen.
