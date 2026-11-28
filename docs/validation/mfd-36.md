# Validación integrada MFD — #36 / #31

Fecha: 2026-11-28. Base integrada: `214e86d` (#32–35).
Superficie acordada: pantalla completa con Playwright/Chromium y APIs HTTP/SSE
simuladas. No se ejecutó el servidor de entrada ni se enviaron entradas al juego.
No hay acceso acreditado a una Xeneon Edge física en esta sesión.

## Resultado automatizado

- Matriz de Nave y Combate × Energía / Configuración-Vuelo / Armas / HUD:
  2560×720, 2048×576 y 1707×480 **CSS**, escala de dispositivo de Playwright
  predeterminada (1), sin medir escala Windows.
- Diez accesos globales comprobados por geometría y hit-testing, resumen presente,
  controles de al menos 48×48 CSS px alcanzables. En 2560×720 se comprueba además
  que los tres paneles no desbordan verticalmente y no se recortan etiquetas.
  La matriz incluye telemetría desactualizada y acciones laterales/configuración
  ausentes: los motivos de indisponibilidad también deben caber.
- En estrés se admite desplazamiento interno del panel; no demuestra que todos sus
  controles sean visibles simultáneamente. Resumen y navegación permanecen fuera
  del desplazamiento. No constituye soporte universal ni validación de escalas reales.
- Corregido solapamiento de Configuration/acciones ausentes con navegación global;
  corregidos recortes de etiquetas de accesos laterales y espacio para vigencia de
  los dos estados eléctricos de escudos. Se conserva texto operativo 20–24 px y
  secundario 18 px en el objetivo; no se reduce el zoom.
- Regresiones: persistencia de página, navegación circular sin envío, tema,
  seis modos y selección manual/automática por Game.log, Telemetría independiente,
  duplicados motores/acoplado, ausencia/parcialidad/pérdida/recuperación, foco,
  errores de envío, binding de Quantum, cancelación de emergencias y liberación
  down/up al cambiar página, pestaña, modo, sección y desmontar.
- Interacción táctil emulada: tapa, flechas, pestañas, cambio de modo y asignación
  con API de envío simulada. No acredita precisión táctil física.

Pruebas: `client/tests/mfd*.spec.ts` y `client/tests/theme.spec.ts`.
La matriz guarda capturas por modo/vista en
`client/test-results/mfd-integrated-panels-*/{Ship,Combat}-{Energy,Flight,Weapons,HUD}.png`
(artefactos locales regenerables, no versionados).

Comandos desde este worktree (PowerShell):

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
# Desde client; puerto dedicado para evitar reutilizar otro worktree:
$env:PLAYWRIGHT_PORT='4186'
npx.cmd playwright test --workers=2
```

Tipos raíz/cliente y compilación: correctos. Regresiones servidor: 59/59.
Suite cliente completa final, incluida interacción táctil emulada: **39/39**.
Las pruebas antiguas de tema pueden registrar ECONNREFUSED de consultas no
simuladas a 8777; no se arranca un servidor de juego para silenciarlas.

## Bloqueo: aceptación física pendiente

El segundo y tercer criterio de aceptación de #36 **no están completados
físicamente**. La emulación no acredita tacto, distancia de lectura ni escala.
Para completarlos, una persona con el dispositivo debe registrar:

- [ ] Modelo Xeneon Edge, resolución activa real 2560×720, fecha, versión/commit.
- [ ] Escala Windows real, zoom de aplicación/Electron, `innerWidth × innerHeight`
  CSS y `devicePixelRatio` medidos en esa ventana/pantalla.
- [ ] Evidencia (capturas/fotos y observaciones) de Nave y Combate, Energía y las
  tres pestañas de Configuración, resumen y diez accesos sin desplazamiento global.
- [ ] Lectura cómoda a distancia de brazo: texto operativo 20–24 CSS px y
  secundario 18 CSS px; ausencia de recortes/solapamientos con datos vigentes,
  desactualizados y motivos de indisponibilidad. Anotar idioma y tema probados.
- [ ] Precisión/separación de objetivos de al menos 48 CSS px usando el dedo:
  laterales, flechas, pestañas, modos y navegación global.
- [ ] Mantenimiento/liberación, cancelación de tapa/confirmación y navegación
  táctil usando APIs simuladas, sin activar emergencias contra una partida real.
- [ ] Resultado explícito aprobado/fallido y correcciones necesarias si el viewport
  efectivo difiere del objetivo CSS automatizado.

Hasta disponer de esta evidencia, no declarar validado físicamente ni cerrar #36
por las capturas de Playwright.
