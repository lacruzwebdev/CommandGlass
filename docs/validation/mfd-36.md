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

## Revisión final sobre `4b27467` (2026-11-28)

- Envíos ordenados por acción en el cliente, incluso tras desmontar. El servidor
  registra el down pendiente antes de esperar al ejecutor; up espera esa ejecución,
  comparte liberaciones simultáneas y permite reintentar una liberación fallida.
  Regresiones con down pendiente, navegación, rechazo/desconexión, siguiente hold
  y liberación fallida. El ejecutor de estas pruebas está inyectado y simulado.
- Un bloque vehicle caducado conserva los valores anteriores como desactualizados
  también cuando el enlace global todavía es live. Sin lectura previa sigue sin datos.
  La retención es exclusiva del MFD; Telemetría conserva su presentación independiente.
- La antigüedad avanza con tiempo monotónico aunque una consulta no responda.
  Consultas limitadas a 2 s, reintento, aborto al ocultar/desmontar y recuperación.
  La regresión exige desactualización antes del timeout y aborto al navegar.
- Configuración y accesos derechos prefieren el nombre del catálogo (incluido su
  fallback oficial inglés), limpiando la coletilla de pulsación. Solo las acciones
  ausentes usan etiquetas propias. Se conserva el grupo «Accesos del juego» y la
  excepción compacta de Energía. Comprobación de nombres largos sin recorte a 2560×720.
- Mapas numéricos de tren/VTOL compartidos con Telemetría, conservando las
  presentaciones distintas de ausencia. Fixture HTTP/SSE común para las cuatro
  suites MFD; catálogos y observaciones siguen explícitos en cada escenario.
- Tipos raíz/cliente, build y regresiones servidor: correctos (**64/64**).
  Suite cliente completa de revisión: **45/45**, con
  `$env:PLAYWRIGHT_PORT='4191'; npx.cmd playwright test --workers=2` desde `client`.
- Incidencia de ejecución: el primer intento de pruebas heredadas pasó un ejecutor
  a un constructor que todavía no lo aceptaba y arrancó el ayudante real de teclado.
  Se terminó inmediatamente el árbol de procesos y se retiró el script generado.
  No se puede certificar aislamiento de ese primer intento ni afirmar que no enviara
  entrada. Las ejecuciones posteriores usan el ejecutor simulado; no se arrancó el
  servidor del juego. Esta incidencia no constituye validación física.

## Seguimiento P2 sobre `751bce5` (2026-11-28)

- Cada envío tiene un límite de 8 s que abarca fetch y consumo del cuerpo JSON.
  El aborto devuelve el error de conexión habitual y el temporizador se limpia
  en `finally` tanto en éxito como en error.
- Un down sin respuesta no se considera no ejecutado ni se reintenta: la cola
  conserva el up solicitado al navegar y lo envía tras el timeout. El registro
  de holds del servidor sigue esperando la ejecución de down antes de liberar.
- Regresión roja antes del cambio: el down aceptado por la API simulada bloqueaba
  el up. Dos casos Playwright verifican respuesta ausente y cuerpo JSON parcial
  que nunca termina, aborto, liberación al navegar y otro ciclo down/up posterior.
- Tipos raíz/cliente y build correctos; suite cliente completa **47/47** con
  `PLAYWRIGHT_PORT=4191`, dos workers. Solo APIs simuladas para las entradas;
  no se arrancó servidor de entrada ni ayudante real. Sin cambios de servidor.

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
