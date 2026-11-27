# Edge #10 — muestra preparada; validación física pendiente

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
| Mandos, seis pestañas | http://127.0.0.1:4190/#mandos |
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
3. Mandos: **Nave, Combate, A pie, Minería, Chatarreo, Social**.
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
| Mandos A pie / Minería | PENDIENTE |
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

## Puerta de validación

Faltan colaboración física y mediciones del usuario, en particular Electron.
No hay criterios físicos nuevos aprobados ni ajustes justificados todavía.
Mantener #10 abierto y no continuar #11–17 hasta recoger/resolver esa evidencia.
