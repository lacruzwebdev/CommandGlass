# Edge #10 — puerta física de la muestra completada y aprobada

## Estado vigente — aprobación final del usuario, 2026-11-28

El usuario respondió exactamente **«Ahora sí, todo ok»** a la comprobación final
de estabilidad del reloj al entrar/salir de Mandos y coherencia visual de
«HORA LOCAL» / «JUEGO LISTO». Implementación aprobada:
`e3903830c13523a9de0ccdad55b38650d2beca88`, integrada en
`b1843dd53e64261ce66adc3c49b8be1d57d53953`.

Con las confirmaciones anteriores, queda **completada y aprobada la puerta física
de la muestra #10 en Electron diagnóstico aislado**:

- Ahora: composición sin Salud, Sesión a toda altura, lectura y listas.
- Telemetría en nave y a pie: lectura, tacto y listas sin perder contexto ni recortes.
- Cinco modos de Mandos, buscador/foco, mantener/soltar y emergencias.
- Barra derecha estable, diez accesos, persistencia de idioma y tema de fabricante.
- Reloj estable y tratamiento visual coherente de sus etiquetas.
- Distancia aproximada declarada: un brazo, **60–70 cm**.

### Criterios aprobados para las siguientes slices

XENEON EDGE con viewport medido **2560×720 CSS**, escala Windows/Electron **100%**,
zoom **100%** y **DPR 1**. Mantener texto operativo **20–24 px**, secundario
**18 px** y controles de al menos **48×48 px**, con las composiciones y ajustes
aprobados en esta muestra. No usar zoom global para encajar.
2048×576 y 1707×480 siguen siendo **estrés automatizado**, sin nueva matriz de
soporte ni aprobación física de otras escalas.

**Límite de evidencia:** las acciones se simularon; no se verificó inyección real
al juego ni retorno nativo a un Star Citizen ausente. La aprobación del foco
corresponde a la muestra diagnóstica con gestor/preload de producción, no a esos
comportamientos nativos no ejercitados. No se afirma validación de otras secciones
ni gestos adicionales de cancelación no confirmados.

Última verificación de código: **46/46 UI**, tipos raíz/cliente y build correctos.
Esta actualización solo registra evidencia; no repite pruebas. Muestra y procesos
se conservan. La sesión coordinadora gestiona el cierre del tracker y la integración.

## Historial de preparación, feedback y correcciones

Las referencias siguientes a comprobaciones pendientes, falta de aprobación o
bloqueos describen su estado **en aquel momento**. Quedan sustituidas, para el
estado actual de la muestra, por la aprobación final y sus límites anteriores.

## Feedback físico y ajuste aprobado — 2026-11-28

Observación humana recibida mediante la sesión coordinadora: **Salud resulta bajo,
exige scroll con más de dos heridas, duplica información útil del HUD del juego
y no le resulta útil al usuario**.

El usuario confirmó el resumen completo y su implementación/documentación/pruebas:
eliminar Salud de Ahora **en todos los tamaños**, incluidas heridas, orientación
de camas, aviso de incapacitación/enlace a Mandos y mensaje de última muerte,
**sin reubicar contenidos**. Sesión ocupa toda la columna antes compartida;
contexto, contratos, bitácora, constantes de Telemetría, historial de eventos y
estadísticas de muertes permanecen. Sin opción alternativa ni diseño separado.

Implementación sobre integración `15b789b6bc76689bcc2c60bf0b8bc054787a3889`.
TDD en la UI completa acordada:

- Rojo: Salud seguía presente a 2560×720 y 1280×1000.
- Verde: panel eliminado, nueve estadísticas conservadas, incluidas dos muertes.
- Rojo geométrico: Sesión comenzaba a y=310,4375 frente a y=93 de Contratos.
- Verde: Sesión ocupa la altura completa entre Contratos y Bitácora; contexto,
  listas independientes y diez accesos siguen disponibles.
- **43/43 UI aprobadas**, incluyendo Telemetría en nave/a pie y Mandos;
  el patrón también selecciona las pruebas existentes de Contratos.
- `npm.cmd run typecheck`, `npm.cmd run build` y `git diff --check`: correctos.

La preview 4190 y Electron diagnóstico siguen ejecutándose en los mismos procesos.
Vite sirve los cambios de este worktree mediante HMR. Se recargó solo Ahora mediante
el controlador 4199 después de comprobar que la ventana seguía en `#ahora`,
sin input/textarea/select activo y no enfocable (respuesta HTTP 200).
El identificador `commit`
del controlador/mediciones permanece como **base de arranque 2922f57**: no es la
versión del código servido tras HMR. Consultar el commit de esta entrega.
No se reinició Electron ni se enviaron acciones al juego.

Revisión física posterior, recibida mediante la sesión coordinadora: a la pregunta
de si la nueva distribución resulta cómoda y las cifras de Sesión se leen bien,
el usuario respondió exactamente **«Está bien así»**. Aprueba únicamente la
composición y legibilidad del Ahora actualizado, sin Salud y con Sesión a toda
altura, en implementación `21daa898a918a2cfa2e527bf632da738d73e2e1b`
(merge de integración `3f8c23acd1c7b1542b7046a6886a1e74ad0c8d0e`).

Revisión física de **Telemetría en nave y a pie**, recibida mediante la sesión
coordinadora: el usuario respondió exactamente **«Está ok»** a la petición de
comprobar ambas vistas. Se registra aprobación de las comprobaciones solicitadas:
etiquetas y cifras legibles a su distancia habitual, listas desplazables sin
perder contexto, sin recortes ni dificultad táctil. No se proporcionó una distancia
medida; esta respuesta no aprueba foco, Mandos ni mantener/liberar acciones.

Revisión física de **Mandos**, recibida mediante la sesión coordinadora: el usuario
respondió exactamente **«Que los he probado y esta´ok»** a la aclaración que enumeraba
los cinco modos, buscador/foco, mantener/soltar y emergencias. Confirma haber probado
esas comprobaciones y que están bien **en la muestra aislada**. No acredita inyección
real de acciones ni retorno nativo al juego ausente, que sigue sin verificarse.

Corroboración de solo lectura, separada del testimonio: el registro simulado consultado
contiene **19 acciones `tap`**, todas con `confirm: false`, entre 07:09:23.447 y
07:09:40.338 UTC del 2026-11-28; no contiene pares `down/up` ni confirmaciones de
emergencia en esta consulta. Por tanto, esos aspectos constan por confirmación humana,
no por corroboración del registro disponible. `events.jsonl` registra el puente real
de teclado activado a 06:54:15.005 UTC (`focusable=true`, `focused=true`) y desactivado
a 06:54:48.084 UTC (`focusable=false`, `focused=false`). No se generaron acciones ni
se cambió la muestra para obtener estos datos.

Nueva observación humana: distancia aproximada de un brazo, **60–70 cm**;
**las listas de Ahora funcionan bien**; ligero desplazamiento de la barra derecha
al entrar en Mandos. No constituye aprobación de idioma/tema ni de todos los accesos.

Revisión humana posterior: **la barra derecha ya permanece estable; funcionan bien
los diez accesos y la persistencia de idioma/tema**. El usuario detecta aún un salto
del reloj al entrar en Mandos y diferencias visuales entre «HORA LOCAL» y «JUEGO
LISTO», y pide unificar esos estilos.

En ese momento quedaba pendiente la revisión física del reloj y sus etiquetas.
Fue aprobada posteriormente con «Ahora sí, todo ok», como se registra arriba.
No se infieren postura ni comprobaciones adicionales de cancelación
por cambio de contexto a partir de la aprobación de mantener/soltar.
El feedback de Salud **no certifica el conjunto de #10**; la incidencia sigue abierta.
Las listas de comprobación históricas sobre Salud quedan sustituidas por esta decisión.

### Corrección del salto de navegación — 2026-11-28

Base integrada: `b3867e56302e22b9ce1de289627acea695cda113`.
Reproducción UI aislada a 2560×720, primero con datos y después minimizada sin
snapshot de juego; ambos recorridos fallan con la misma geometría:

```powershell
$env:CG_UI_PORT='4198'
npm.cmd --prefix client run test:ui -- edge.spec.ts --grep 'right navigation stays fixed' --reporter=line
```

Rojo: `1 failed`, `expect(settled).toEqual(baseline)`.
Barra Ahora `(x=2352, y=14, ancho=184, alto=692)` frente a Mandos
`(2352, 20, 184, 682)`. Los botones pasan de ~63,8 a ~62,8 px de alto.
El cambio es persistente, no solo transitorio, y concuerda con el síntoma descrito;
su correspondencia física final queda pendiente de revisión del usuario.

Causa verificada por una única sonda CSS temporal: el padding vertical del marco
inmersivo (inset+14 arriba / inset+12 abajo) sobrescribe el del marco de poca altura
(inset+8 en ambos extremos). Al igualarlos desaparece el desplazamiento completo.
La solución comparte esos insets en la regla Edge para `.app` y `.app.immersive`;
la sonda se retiró. No se modificaron contenido, acciones ni datos.

Verde: barra `(2352,14,184,692)` idéntica al entrar y salir; diez objetivos con
posición/tamaño estable. Regresión captura 40 frames por transición y compara
también la geometría final, tanto en caso mínimo como con snapshot representativo.
Se conserva el feedback intencional `:active` (escala 0,97 solo del botón pulsado):
durante esa pulsación se comprueban barra y vecinos; al terminar, todos los botones.
Los JSON de geometría quedan adjuntos al resultado Playwright.

**45/45 UI aprobadas**, tipos raíz/cliente y build correctos. Mapa #16 sin cambios.
La preview sigue en el mismo worktree y sirve el CSS actualizado mediante HMR;
no se cambió la pantalla del usuario, no se reinició Electron y no se enviaron
acciones al juego. #10 permanece abierto.

### Reloj y etiquetas de cabecera unificados — 2026-11-28

Base integrada: `d52afc9cdcac91345f65d8145555dfff42bb0e93`. Reproducción con UI
completa, fixtures españolas, hora fija 11:11 y capturas inspeccionadas:

```powershell
$env:CG_UI_PORT='4198'
npm.cmd --prefix client run test:ui -- header-clock.spec.ts --reporter=line
```

Rojo: `1 failed`, `expect(after).toEqual(baseline)`. Ahora muestra caja de reloj
`145,265625×44`, x=2196,734375, y=17; Mandos `111,109375×45,6875`,
x=2230,890625, y=17,15625. «Hora local» usa peso 500, espaciado 3,24 px,
interlineado 18 px; «Juego listo», 600, 0,54 px y 20,7 px.
La cifra cambia además de 22 a 21 px, y el punto de disponibilidad participa en
su ancho. Son reglas independientes con ancho intrínseco y alineación centrada en
cabeceras de distinta altura.

Se comparten reglas CSS Edge para ambos relojes, sin nuevo componente:
caja fija **200×48 px**, alineación superior/derecha, cifra de 22 px y caja de
80 px con números tabulares, etiquetas de 18 px, peso 500, mayúsculas,
espaciado 0,03 em e interlineado 20 px. El punto de disponibilidad se posiciona
sin desplazar la cifra; conserva sus colores semánticos, al igual que el aviso
ámbar «Juego sin foco». Las etiquetas y estados mantienen su información.

Verde: geometría y estilos coinciden al entrar/salir de Mandos; se comprueban
40 frames por transición y ticks de minuto en ambas vistas. También se comprueban
«Juego sin foco» (incluido color ámbar) y «Envío no disponible», sin recorte.
**46/46 UI aprobadas**, tipos raíz/cliente y build correctos. Incluyen regresión
de barra estable; Mapa #16 no se modifica.

La muestra recibe el CSS mediante HMR en los procesos existentes, sin cambiar
la vista del usuario ni enviar acciones. La revisión física posterior aprobó esta
corrección expresamente; véase el estado vigente al inicio del documento.

## Preparación histórica de la nueva sesión — 2026-11-28

Esta sección sustituye las instrucciones de versión/arranque históricas de abajo.
Se consultaron #5/#10 y comentarios en vivo: cinco modos de Mandos
(Nave, Combate, Minería, Chatarreo y Social), Telemetría a pie conservada,
selector Detalle / Ruta / Saltos del Mapa conservado. #10 permanece abierto.

- Worktree nuevo: `C:\Users\Usuario\AppData\Local\Temp\opencode\commandglass-edge-10-physical`.
- Rama: `feat/edge-10-physical`; muestra de código en
  `2922f570b47ab3d2422ce0c7df268ca80fac152b`, base `integration/edge-spec-5`.
- Dependencias instaladas con ambos `npm ci`; preview propia en
  `http://127.0.0.1:4190`, iniciada con `npm.cmd --prefix client run preview:edge`.
- Electron **45.3.4** diagnóstico iniciado directamente con ejecutable disponible
  en `commandglass-edge-integration/node_modules/electron/dist/electron.exe`.
  No ejecuta `desktop/main.ts`, `desktop:restart`, servidor ni app instalada.
- Herramientas temporales externas al repositorio:
  `C:\Users\Usuario\AppData\Local\Temp\opencode\edge-10-physical-tools`.
  `build.mjs` empaqueta **sin modificaciones** `desktop/screens.ts` y
  `desktop/screen-preload.ts`; `main.cjs` usa ese gestor con URL de fixtures,
  perfil propio `profile` y persistencia propia `screens.json`.
  Las peticiones del renderer se limitan al origen 4190 y sus assets/HMR;
  los enlaces externos se registran sin abrirlos.
- Ventana creada en XENEON EDGE mediante el gestor real (`showInactive`,
  inicialmente no enfocable). PID Electron al preparar: **36464**.
  El puente temporal de teclado y `focusGame()` son los de producción.
  No había proceso StarCitizen al preparar; no se inició ninguno. El retorno
  nativo a un juego ausente no puede certificarse con esta muestra.
- Control externo: **http://127.0.0.1:4199/**. Sus botones cambian la ventana
  Electron entre Ahora, Telemetría nave/a pie y Mandos; incluye parada solo
  del diagnóstico. No es una API añadida a la aplicación.
- Medidas actuales: `http://127.0.0.1:4199/measurements`.
  Acciones simuladas: `http://127.0.0.1:4190/api/preview/actions`.
  Evidencia local: `measurements.json` y `events.jsonl` en herramientas;
  el segundo registra foco y mensajes del puente de teclado. Los fallos iniciales
  de arranque de la herramienta (`fetch failed`) se resolvieron usando HTTP
  local de Node; no fueron fallos del renderer.

### Mediciones reales del diagnóstico visible (06:50:53 UTC)

| Dato | Medición |
| --- | --- |
| Monitor | XENEON EDGE, ID 4052825491 |
| Bounds Windows/Electron (DIP) | x=494, y=1440, 2560×720 |
| scaleFactor Windows informado por Electron | 1 (100%) |
| Resolución derivada de size × scaleFactor | 2560×720 |
| Viewport del renderer cargado con muestra | 2560×720 CSS |
| DPR / zoom Electron / visualViewport.scale | 1 / 1 / 1 |
| Foco inicial | focusable=false, focused=false |

Son mediciones de la ventana diagnóstica con el gestor/preload reales, no
de la aplicación instalada ni aprobación humana de legibilidad.

### Petición concreta al usuario (mediante la sesión coordinadora)

1. Confirmar que ve la muestra en la Edge; sentado a distancia habitual,
   indicar distancia aproximada y si puede leer Ahora y desplazar sus listas.
2. Desde el control 4199, elegir Telemetría nave y a pie; anotar etiquetas
   ilegibles, recortes o scroll incómodo en cada una.
3. En Mandos recorrer los cinco modos; indicar pulsaciones equivocadas,
   controles difíciles y lectura de etiquetas. Probar buscador y emergencias.
4. Con una ventana inocua del escritorio enfocada, tocar controles normales
   y después tocar el campo del buscador, escribir y salir con Intro/Escape.
   Indicar si las pulsaciones normales conservan el foco, si se puede escribir
   y si al terminar Electron libera el foco. El retorno concreto a Star Citizen
   queda separado y pendiente; no abrir el juego para esta prueba.
5. Mantener/soltar `invoke ping`, cambiar modo/abrir overlay y comprobar
   `down` seguido de `up` en el registro simulado. Indicar gesto, hora y
   cualquier envío accidental; probar confirmación de emergencia breve/larga.

Registrar respuesta por superficie: **bien / problema concreto**, distancia,
gesto y captura cuando aporte contexto. Observaciones físicas recibidas hasta
esta preparación: **NINGUNA**. No hay criterios nuevos aprobados todavía.

### Verificación de esta preparación

- TDD cargada; no se cambió producción ni se añadieron interfaces de prueba.
- `CG_UI_PORT=4198 npm.cmd --prefix client run test:ui -- edge.spec.ts
  telemetry-edge.spec.ts mandos.spec.ts mandos-extra.spec.ts --reporter=line`:
  **41/41 aprobadas** (el patrón `edge.spec.ts` también seleccionó
  `contracts-edge.spec.ts`; no se modificó esa slice).
- `npm.cmd run typecheck` y `npm.cmd run build`: correctos.
- Pruebas de 2560×720 coinciden con el viewport medido; los viewports reducidos
  siguen siendo estrés, no escalas físicas validadas.
- No se tocaron las seis pruebas obsoletas del Mapa (#16).

## Preparación histórica — 2026-11-27

Fecha: 2026-11-27. Spec #5. **#10 no completado; #11–17 siguen bloqueados.**
No se ha solicitado cerrar ni modificado el tracker.

## Versión y aislamiento

- Worktree: `C:\Users\Usuario\AppData\Local\Temp\opencode\commandglass-edge-10`.
- Rama: `feat/edge-10`; base confirmada:
  `dc0611e4e37298c3ec491ae5b4019f21e89694a3`, `integration/xeneon-edge`.
- Registrar `git rev-parse HEAD` al comenzar la sesión física.
- Antes de entregar se ejecutó `git merge integration/xeneon-edge`:
  `Already up to date`, tip aún `dc0611e4e37298c3ec491ae5b4019f21e89694a3`.
- `client/vite.edge-preview.config.ts` es una configuración independiente:
  **sin proxy** ni importación del servidor, Electron o módulos de envío al juego.
  Escucha solo en `127.0.0.1:4190`, puerto estricto.
- Reutiliza snapshot/eventos de #6, telemetría de #7 y catálogo de #8/#9.
  Todas las APIs desconocidas devuelven 503; ninguna alcanza la app instalada.
  SSE sirve el snapshot y mantiene la conexión con comentarios heartbeat.
- Idioma y últimas 200 acciones simuladas viven solo en memoria del proceso.
  Tema de fabricante vive en localStorage del origen 4190 del navegador;
  usar una ventana privada para aislar también ese almacenamiento.
- `Game ready`/`En juego` y la conexión son **simulados**, no evidencian juego real.
  Las etiquetas de acciones/contratos largas proceden de fixtures inglesas,
  incluso con interfaz española; no son un catálogo real localizado.
- El reloj y la duración de sesión avanzan; los datos del juego son fijos.
  El contexto HUD conserva la nave del registro incluso con telemetría a pie.
  No se cargan datos/configuración de la aplicación instalada.

## Arrancar y abrir la muestra

PowerShell desde este worktree:

```powershell
$env:PATH = "C:\Program Files\nodejs;C:\Program Files\Git\cmd;$env:PATH"
# Solo si aún faltan dependencias:
npm.cmd --prefix client ci
npm.cmd --prefix client run preview:edge
```

El servidor quedó iniciado en background durante la preparación. Si ya responde
4190, no arrancar otra instancia. Para detener una ejecución propia en terminal:
Ctrl+C. Reiniciar borra idioma y registro simulado. No usar `npm start`,
`npm run desktop` ni el Vite ordinario para esta muestra.

| Superficie | URL |
| --- | --- |
| Ahora | http://127.0.0.1:4190/#ahora |
| Telemetría en nave | http://127.0.0.1:4190/#telemetria |
| Telemetría a pie | http://127.0.0.1:4190/?sample=foot#telemetria |
| Mandos, cinco pestañas actuales | http://127.0.0.1:4190/#mandos |
| Registro de acciones simuladas | http://127.0.0.1:4190/api/preview/actions |

Abrir en navegador local, mover su ventana a la **Corsair Xeneon Edge**,
poner zoom 100% y F11. Maximizar sin F11 deja barras que reducen el viewport.
El nombre Edge del navegador no identifica el monitor: comprobar dónde está
realmente la ventana. No reducir zoom para encajar.

Registrar resolución/escala Windows de esa pantalla y el zoom mostrado por
el navegador. Con DevTools **desacopladas**, obtener:

```js
({
  css: [innerWidth, innerHeight],
  dpr: devicePixelRatio,
  screen: [screen.width, screen.height],
  visualViewport: [visualViewport?.width, visualViewport?.height, visualViewport?.scale],
  userAgent: navigator.userAgent
})
```

DPR no equivale por sí solo a escala Windows: puede incluir zoom.
Las medidas 2560×720/DPR 1 de #6 pertenecen a un renderer diagnóstico oculto,
no a esta sesión ni al renderer instalado. 2048×576 y 1707×480 siguen siendo
estrés automatizado, no escalas físicas acordadas.

## Sesión física que se pide al usuario

Sentado a distancia habitual de brazo, sin acercarse:

1. Ahora: leer ubicación, jurisdicción, nave, contratos, heridas, cifras y
   bitácora; desplazar las tres listas sin perder el contexto. Comprobar los
   diez accesos inferiores, idioma y ambos temas de fabricante.
2. Telemetría nave: constantes, nombre de nave, luces, energía, armas y
   contramedidas. Desplazar armas y registros de depuración; abrir/cerrar ayuda.
   Repetir con URL a pie: constantes, entorno, saldo y explicación sin nave.
3. Mandos: **Nave, Combate, Minería, Chatarreo, Social**.
   Leer etiquetas, tocar controles vecinos, abrir buscador, escribir, recorrer
   resultados, cerrar y comprobar emergencias/confirmación mantenida.
   Los envíos en esta URL solo se registran en memoria.
4. Mantener `invoke ping` (Nave) y soltar, cancelar/cambiar de modo/abrir hoja.
   Consultar el registro: deben aparecer `down` y después `up`.
   La confirmación de emergencia requiere 1,5 s; la pulsación breve no debe
   enviar. Anotar acción, gesto, hora, resultado y cualquier pulsación accidental.
   Esto comprueba interacción con el simulador, no inyección real al juego.
5. Anotar por separado solapes, textos ilegibles, scroll incómodo, pérdida de
   contexto o precisión táctil, indicando superficie y captura si ayuda.

**Navegador no sustituye Electron.** Esta preview permite recoger lectura y
tacto físicos sobre la web en pantalla completa. No reproduce las ventanas
Electron no focusables/showInactive ni `screen-preload.ts`, activación temporal
de inputs/select, devolución de foco o su zoom efectivo. Esos puntos siguen
pendientes de una sesión Electron aislada y coordinada; no se ha arrancado la
app real ni preparado un launcher Electron que pueda confundirse con ella.
Tampoco certifica liberación/inyección nativa mediante un juego activo.

### Registro pendiente (rellenar solo con observaciones confirmadas)

| Dato | Resultado |
| --- | --- |
| Fecha, usuario, commit exacto | PENDIENTE |
| Monitor, resolución, escala Windows | PENDIENTE esta sesión |
| Navegador/versión, zoom, viewport CSS, DPR | PENDIENTE físico |
| Electron/versión, zoom, viewport CSS, DPR | PENDIENTE |
| Distancia y postura habituales | PENDIENTE |
| Ahora: lectura/listas/tacto | PENDIENTE |
| Telemetría nave | PENDIENTE |
| Telemetría a pie | PENDIENTE |
| Mandos Nave / Combate | PENDIENTE |
| Mandos Minería | PENDIENTE |
| Mandos Chatarreo / Social | PENDIENTE |
| Buscador / emergencias / overlays | PENDIENTE |
| Foco temporal y retorno Electron | PENDIENTE |
| Mantener / liberar / cancelar, simulador vs nativo | PENDIENTE físico |
| Ajustes y criterios aprobados para próximas slices | NINGUNO todavía |

## Evidencia automatizada de preparación

Sin cambios de composición/producción; solo preview, exposición del catálogo de
fixture existente, script npm y cobertura de tipos de la configuración.
No se añadieron pruebas espejo de datos. Skill TDD cargada; se conservó la
frontera acordada UI completa.

```powershell
$env:CG_UI_PORT = '4191'
npm.cmd --prefix client run test:ui -- --reporter=line
npm.cmd run typecheck
npm.cmd run build
git diff --check
```

- **41/41 UI** correctas, Chromium con tacto emulado; 2560×720 y casos de estrés
  existentes. Servidor de pruebas propio en 4191, distinto de la preview.
- Tipos raíz/cliente y build Vite correctos. Configuración de preview incluida
  en el typecheck cliente, comprobado de nuevo tras añadirla.
- Smoke adicional Playwright contra 4190 **sin interceptar API**: Ahora poblado,
  nave, a pie y las seis pestañas accesibles; sin errores de página.
  Endpoint desconocido POST devuelve 503. Mantener/soltar ping desde UI produjo
  `down/up` en memoria (16:47:23 UTC); no se envió ninguna acción al juego.
- Capturas locales `client/test-results/preview-*.png`; las suites también
  producen sus capturas/artefactos. Son automatizadas y no acreditan lectura
  física. No se incorporan imágenes generadas al repositorio.
- Los primeros comandos de smoke se corrigieron por selectores ambiguos,
  codificación de acentos en stdin PowerShell y nombre accesible con insignia
  “While held”; no fueron fallos de la aplicación.

## Puerta de validación histórica — antes de la sesión física

Faltan colaboración física y mediciones del usuario, en particular Electron.
No hay criterios físicos nuevos aprobados ni ajustes justificados todavía.
Mantener #10 abierto y no continuar #11–17 hasta recoger/resolver esa evidencia.
