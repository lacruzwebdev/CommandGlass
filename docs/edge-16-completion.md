# #16 — selector del Mapa: evidencia de finalización

Fecha: 2026-11-28. Rama: `implement/edge-16-selector`.

## Alcance confirmado

Leídos #16 y #5 vivos y la coordinación de implementación. Se conserva la
decisión expresa del usuario: Detalle / Ruta / Saltos muestra un solo panel
lateral cada vez. Es una excepción a la simultaneidad y a no añadir pulsaciones
para compactar. La producción de a06a821 ya implementa este recorrido; no se
encontró un fallo de comportamiento que requiriera cambiarla.

Worktree nuevo desde `integration/edge-spec-5` (b1843dd al crearlo). Integrada
su actualización 7422494 antes de editar y confirmada su ascendencia. Antes de
la entrega se fusionó e379825, incluyendo #11/#13/#14, sin conflictos.
Dependencias locales instaladas con `npm.cmd ci`; servidor exclusivo 4516,
un worker. La frontera acordada es la UI completa con Playwright y fixtures
existentes, sin llamadas al juego.

## Cambios y recorridos

- Reproducido el baseline: 4 aprobadas y 6 fallidas en `map-25.spec.ts`,
  todas por buscar paneles aún no elegidos.
- Conservadas las aserciones de contenido, geometría, gestos, navegación,
  tipografía y scroll; ahora se pulsa expresamente Ruta/Saltos para consultarlos.
- Comprobados panel único y `aria-pressed`, selector táctil ≥48×48, foco por
  teclado, foco visible de listas y retorno a Detalle al seleccionar/acercar un
  planeta, seleccionar luna desde Saltos y volver a la ubicación actual desde Ruta.
- Listas de 35 lugares/ruta y 26 conexiones de salto: llegar al final mantiene
  mapa y selector visibles, sin desplazar el documento. Destinos sin cartografía
  siguen deshabilitados y explicados; Pyro permite navegación.
- Carga, error inicial/reintento, error de actualización conservando cartografía,
  espera de descarga, ausencia de cartografía y vacíos de lugares/ruta/saltos.
- RSI/Anvil y EN/ES, navegación de diez accesos y conservación de preferencias.
  Tamaño secundario ≥18 px comprobado en cada panel seleccionado.
- `client/DESIGN.md` y las cláusulas del Mapa de la spec local reflejan la
  decisión aprobada. No se reescriben las decisiones de otras slices.

## Comprobaciones

Desde `client`, PowerShell:

```powershell
$env:CG_UI_PORT='4516'
npx.cmd playwright test map-25.spec.ts edge.spec.ts theme.spec.ts --workers=1
npm.cmd run typecheck
npm.cmd run build
```

Resultado: **60 aprobadas**, tipos y build correctos. El filtro `edge.spec.ts`
también incluyó las suites contracts-edge y telemetry-edge.

Después de mover la comprobación tipográfica dentro de cada panel y fusionar
e379825 (cambios funcionales de Contratos), se ejecutó:

```powershell
$env:CG_UI_PORT='4516'
npx.cmd playwright test map-25.spec.ts contracts-edge.spec.ts --workers=1
npm.cmd run typecheck
npm.cmd run build
```

Resultado: **20 aprobadas**, incluidas las **12 del Mapa**, tipos y build correctos.
`git diff --check` correcto. Geometría medida: mapa dibujado
1359,33×354,125 CSS px sobre 2088 px de ancho interior: **65,1%** (mínimo 60%).
Se conservan mouse pan, rueda, zoom/reset, desplazamiento táctil de un dedo y
pellizco de dos dedos ejecutados mediante Chromium CDP, con aserciones sobre
movimiento visible de objetos y rutas.

Última sincronización de entrega: fusionado también 4556a90 (#15) sin conflictos.
Revalidación posterior:
`npx.cmd playwright test map-25.spec.ts trade-review.spec.ts --workers=1`
con `CG_UI_PORT=4516`: **23 aprobadas**; typecheck y build repetidos, correctos.

## Límites de la evidencia

#10 está cerrado por validación humana de la muestra a 2560×720 CSS, escala/zoom
100%, DPR1 y distancia aproximada de 60–70 cm; véase `edge-10-validation.md`.
Se usan sus criterios de 20–24 px operativos, 18 px secundarios y objetivos de
48 px. Esto no declara una nueva aprobación física del Mapa. CDP emula contactos
táctiles en navegador; no certifica precisión ni pellizco del hardware Edge.
2048×576 y 1707×480 siguen siendo estrés; 1280×960 comprueba la composición fuera
de Edge. Sin gaps automatizados conocidos en el alcance del selector.
