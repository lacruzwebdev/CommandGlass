# Ship #48 — integración visual y funcional

Base confirmada: `0c755c5baebc58b6d282def6b6ae95af1ea92c83`,
`feat/mfd-redesign`, con #42–47 integrados. Trabajo en `implement/ship-48`,
worktree independiente, puerto de pruebas 4198.

## Composición entregada

Cuatro bloques de tamaños próximos: Power, Flight, Ship Systems y MFD.
Franja roja estrecha de emergencias a su derecha; header y los diez accesos
globales permanecen visibles. Encabezados angulares con borde de acento y
rayado diagonal; controles con esquinas recortadas. Power conserva los cuatro
pares +/- arriba y Flight Ready destacado abajo. Flight agrupa operaciones
y asistencias. Systems mantiene observaciones de módulos junto a sus acciones,
con accesos secundarios paginados. El MFD dispone su cuadrícula sobre la
navegación local inferior, con ajustes secundarios de Salvage independientes.

RSI, Anvil, Grey y Drake conservan sus colores; Auto resuelve el fabricante
observado. La franja de emergencia conserva el rojo semántico.
Los indicadores son observaciones reales, no cuotas de energía ni temperatura
simuladas. Identidad/hidrógeno/vigencia e instrumentos de Flight permanecen
visibles al cambiar páginas.

La imagen original y el HTML no están adjuntos a esta sesión ni versionados.
Se ha trabajado con la descripción de composición, formas y jerarquía aportada
por el usuario y la especificación prioritaria. No se afirma contraste de
píxeles ni coincidencia exacta con una imagen no disponible.

## Regresiones y TDD

- La prueba cruzada detectó que cambiar Flight o MFD reiniciaba la selección
  de Systems. Se conserva ahora la selección y se desmontan solo sus acciones
  al cambiar contexto, manteniendo la liberación down/up. Paginar Systems
  también comparte la cancelación y el cierre de tapas.
- La navegación local del MFD se sitúa abajo, comprobada geométricamente
  después de observar la prueba fallar con su posición anterior.
- Carga/error de catálogo y toast empujaban controles fuera del panel. La prueba
  integrada reprodujo ambos recortes; esos avisos ahora comparten la fila de
  resumen, conservando espacio vertical y su semántica status/alert. Durante
  búsqueda, el toast vuelve a su fila externa para que su cierre no quede inert.
- La inspección de capturas detectó iconos encima de «No disponible» en Power
  y los interruptores de Systems. Se reprodujo con geometría de icono/texto;
  icono y motivo comparten ahora una fila con anchura reservada, sin reducir
  tipografía ni ocultar el motivo.
- Las pruebas legacy limitan el conteo de cinco tabs al selector de modos;
  las tabs locales de Flight/Systems son adicionales. ATC y la antigua
  pestaña Weapons usan los accesos de Ship actuales. Se conserva la cobertura
  de Combat, sus tres zonas y Energy/Configuration.

## Superficies de prueba

Playwright usa la interfaz completa y las fronteras HTTP existentes. Envía
intenciones a un interceptor, nunca entradas a una partida.

- `ship-integration.spec.ts`: ambas lenguas × cuatro temas y Auto, geometría
  2560×720, diez accesos, controles ≥48 px y texto visible ≥18 px, columnas
  sin recortes ni desplazamiento global, iconos sin superponer texto, navegación
  MFD inferior, cero/apagado y ausencia; capturas PNG por combinación.
  Carga/error de catálogo y toast con los controles completos visibles.
- Matriz de mantener/soltar/cancelar desde Power, Flight, Systems y MFD:
  pointerup, pointercancel, blur, cambio de cada panel, búsqueda y modo.
  Ambas emergencias cancelan antes de 1,5 s en Flight, Systems, MFD,
  subpágina Salvage, búsqueda, blur y modo.
- Suites Ship específicas: inventarios nativos y exclusiones, indisponibilidad,
  persistencia inválida/sin almacenamiento, textos largos y feedback, ausencias,
  datos antiguos/interrupción/recuperación, cero y apagado válidos, ausencia de
  actualización optimista, confirmación nativa y envíos pendientes.
- Regresión general: Combat, Mining, Salvage, Social, Telemetry, navegación,
  temas, overlays, toast, foco y resto de secciones.

## Evidencia y reproducción

Desde `client` en PowerShell:

```powershell
$env:CG_UI_PORT='4198'
npm.cmd run test:ui -- --workers=4
```

Las capturas regenerables están en `client/test-results/ship-integration-*`;
las pruebas de geometría producen `ship-en-RSI.png`, equivalentes para el resto
de temas/idiomas, `ship-loading.png`, `ship-error.png` y `ship-toast.png`. Los fallos guardan
captura y trace. Las capturas seleccionadas de esta entrega se conservan junto
a este documento en `ship-48/`.

Resultado final (2026-11-29), tras corregir también iconos y toast:

- Suite UI completa: **235/235 aprobadas**, Chromium, 4 workers, puerto 4198
  (2,8 minutos). Sin exclusiones ni retries para ocultar fallos.
- `npm.cmd test`: 77 pruebas aprobadas, incluidas ausencia de bloques y
  valores protobuf cero/apagado.
- `npm.cmd run typecheck`: aprobado (servidor y cliente).
- `npm.cmd run build`: aprobado.

Evidencia seleccionada (13 PNG, 2560×720):
[RSI inglés](ship-48/ship-en-RSI.png),
[Drake español](ship-48/ship-es-Drake.png),
[Auto español](ship-48/ship-es-Auto.png),
[error y toast simultáneos](ship-48/ship-toast.png).
La carpeta incluye además los otros temas/idiomas y carga/error.

## Límite físico

Objetivo automatizado: 2560×720 CSS, DPR 1, zoom 1; controles ≥48 px, texto
operativo 20–24 px y secundario 18 px. Los tamaños 2048×576 y 1707×480
siguen siendo estrés, no configuraciones certificadas.

**Pendiente en Xeneon Edge:** lectura a 60–70 cm, precisión del digitalizador,
escala real Windows/Electron, foco y mantener/liberar con el juego nativo.
No se hereda aprobación física de versiones anteriores ni se certifica
inyección nativa a partir de HTTP simulado.
