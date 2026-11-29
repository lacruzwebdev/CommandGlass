# MFD #37 — revisión de la integración final

Repositorio: `lacruzwebdev/CommandGlass`. Rama `feat/mfd-visual-review`,
creada desde `integration/mfd-visual-spec-37` en
`d2a6ca7e6369ff33128efec95da5172e83f60f30`. Base de la revisión: `8ff6a8d`.

## Hallazgos

- Estándares: eliminado `StartupState`; los laterales utilizan
  `ElectricalState` con presentación compacta. Texto de alimentación y
  frescura comparten una implementación, conservando símbolos, clases y
  comportamiento de datos ausentes/desactualizados.
- Especificación: no se comunicaron defectos de código. Se sustituyó la
  evidencia visual parcial por capturas de la interfaz integrada.
- Skill TDD consultada. Refactor de revisión sin comportamiento nuevo:
  se verificaron las fronteras Playwright existentes, sin añadir pruebas
  acopladas a la extracción del componente.

## Comprobaciones

Puerto exclusivo `CG_UI_PORT=4237`, Chromium, dos workers:

- `npm.cmd --prefix client run test:ui -- mfd.spec.ts mfd-config.spec.ts mfd-left.spec.ts mfd-right.spec.ts theme --workers=2`:
  **51/51 MFD pasan**, 24/25 de tema pasan en esta ejecución.
- Un test de tema falló por `Execution context was destroyed` en
  `telemetry-fixture.ts:43`, al consultar la fecha mediante `page.evaluate`
  durante navegación.
- Reejecución completa de `theme.spec.ts`, junto al capturador temporal:
  **25/25 de tema pasan**, **2/2 capturas pasan**. Sin cambios al fixture.
- `npm.cmd run typecheck`: pasa.
- `npm.cmd run build`: pasa.
- `git diff --check`: pasa.
- `git merge integration/mfd-visual-spec-37`: ya actualizado en `d2a6ca7`.

## Evidencia final

Capturas Chromium de **2560×720**, escala 1, tema manual, página Energía
en modo Ship. Catálogo simulado con las acciones de los tres paneles y
Configuración habilitadas (`keys`, `sendable`, modo `press`); se comprobó
que no hubiera botones deshabilitados dentro del MFD antes de cada captura.
No representa bindings reales del usuario.

Telemetría simulada vigente: ANVL Arrow, 123 m/s, hidrógeno 75%;
planta/armas/generador con energía, motores/emisor sin energía;
tren fuera, VTOL recogida. Coupled sigue como estado desconocido,
sin deducirlo de IFCS. Las tapas abiertas no ejecutan las emergencias.

- [Anvil](../evidence/mfd-37/integrated-Anvil-2560x720.png)
- [Anvil, tapas abiertas](../evidence/mfd-37/integrated-Anvil-2560x720-emergencies-open.png)
- [RSI](../evidence/mfd-37/integrated-RSI-2560x720.png)
- [RSI, tapas abiertas](../evidence/mfd-37/integrated-RSI-2560x720-emergencies-open.png)

Se inspeccionaron visualmente Anvil con tapas abiertas y RSI cerrado:
los tres paneles integrados y la navegación global están visibles,
con estados de alimentación mixtos y las doce celdas General habilitadas.
El capturador puntual fue eliminado; las regresiones existentes se conservan.

## Comparación visual de la sesión principal

La sesión principal inspeccionó `integrated-Anvil-2560x720.png` e
`integrated-RSI-2560x720-emergencies-open.png` frente a la imagen original
visible en su conversación. Confirmó la composición prevista:

- Izquierda: Engine vertical a la izquierda de Power poligonal, Flight Ready
  ancho debajo y la pareja de emergencias en la parte inferior.
- Centro: tres columnas con grandes chevrones emparejados e iconos de
  sistemas separados.
- Derecha: cuadrícula de 3×4 encabezada visualmente por iconos.

La aplicación conserva su tipografía, navegación global, etiquetas compactas
de telemetría y colores de tema, conforme a lo acordado en Q1; no se afirma
una reproducción píxel a píxel de la referencia. No se observaron recortes
ni solapamientos evidentes en las capturas objetivo revisadas, incluidas las
tapas abiertas.

Siguen pendientes la validación física en Xeneon Edge (lectura y tacto)
y la comprobación del efecto real dentro de Star Citizen.
# Validación interactiva del toast — 2026-11-29

El usuario confirmó que los paneles se leen bien y detectó que el aviso de
acción desplazaba el layout. Una prueba de navegador reprodujo una reducción
de 68 px en la altura de los paneles: el aviso ocupaba una fila del flujo.
Se convirtió en una superposición y se retiró el ajuste condicional del cuerpo.
La regresión comprueba dimensiones y posiciones idénticas antes y después de
mensajes de éxito y error. Las 52 pruebas MFD y la compilación pasaron.
Tras reiniciar la aplicación, el usuario confirmó: «Ahora perfecto».
Esta confirmación valida la presentación y la corrección del desplazamiento;
no certifica por sí sola todos los efectos de las acciones dentro del juego.
