# Ship #44

Base: `58c2c05` de `feat/mfd-redesign`.

La consola Ship tiene cuatro columnas y franja roja de emergencias, encabezados
angulares y rayado decorativo usando el acento del tema efectivo. Header,
navegación y Combat conservan sus superficies. Resumen permanente arriba e
instrumentos dentro de Flight. Sin reparto numérico ni temperatura simulados.

Power usa tres pares de asignación, reset, dos alimentaciones y Flight Ready.
Refrigeración usa `spaceship_general.v_cooler_throttle_up/down`, comprobados en
el catálogo extraído local. La observación eléctrica procede del contexto
compartido y nunca se modifica al enviar.

## Integración

- `ShipControls.tsx`: composición y contexto observado mediante `Mfd`; conserva
  resumen, instrumentos y emergencias. `zones` es una ranura opcional del Mfd
  compartido; Combat sigue usando sus tres zonas.
- `ShipFlight.tsx`: punto de #45. Recibe `action: MfdAction`; instrumentos fuera
  del componente para mantenerlos visibles al paginar.
- `ShipSystems.tsx`: punto de #46, misma interfaz y `useObservedShip()` disponible.
- `ShipPages.tsx`: punto de #47, recibe `action` y `onContextChange`. Invocar el
  callback al cambiar página/subpágina libera controles externos mediante remount.
  Los controles de la página saliente deben desmontarse también.
- `ShipPower.tsx` y `ship-console.css`: Power y composición. Las clases
  `ship-action-grid` y `ship-column-content` permiten evolución local.

Flight/Systems conservan accesos previos no urgentes; las páginas conservan
Configuration como entrega intermedia. Su inventario final, eliminación de
duplicados heredados y paginación corresponden a #45–47. No reutilizar Energy
en Ship: su reparto ya está permanentemente en Power.

## Verificación

Playwright sobre HTTP simulado, sin inyección al juego: cuatro columnas ordenadas
y emergencias, 2560×720, botones Power >=48 px, todos los envíos nativos,
alimentación sin actualización optimista, bindings ausentes/ratón/sin tecla,
motivos visibles, confirmación de 1,5 s y cancelación de ambas emergencias.
Se reutilizan las pruebas de observaciones y startup/confirmaciones compartidas.
La validación física en Edge sigue pendiente.

Resultado: 11 escenarios Playwright pertinentes aprobados (4 de composición y
Power, 5 de startup/confirmación, 2 de observaciones). Geometría con bindings
ausentes en inglés/español y RSI/Anvil/Grey/Drake. `npm run typecheck` y
`npm run build` aprobados. Dependencias instaladas solo localmente, sin versionar.
