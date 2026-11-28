# Edge #11 — Bitácora y Archivo: verificación de finalización

Fecha: 2026-11-28. Entrega de evidencia sobre la implementación existente de
#19 y #24; no se encontraron ajustes de producción necesarios para #11.

## Base y criterios vigentes

- Consultados los cuerpos y comentarios **en vivo** de #5, #11, #19 y #24.
  #19/#24 están cerradas; #11 sigue abierta para la sesión coordinadora.
- Rama nueva `verify/edge-11-completion`, worktree
  `C:\Users\Usuario\AppData\Local\Temp\opencode\commandglass-edge-11-verification`.
  Creada desde `integration/edge-spec-5` en `b1843dd`; la integración avanzó
  durante la preparación. Se incorporó por fast-forward
  `742249420a87c7f9eca0f1f6a02193f5ba0d4f7f` antes de verificar/editar.
  `git merge-base --is-ancestor integration/edge-spec-5 HEAD` pasó.
- Leídos AGENTS, instrucciones de dominio/tracker, GLOSSARY, coordinación,
  `docs/edge-10-validation.md` y documentos de validación #19/#24.
  Skill TDD cargada; frontera ya acordada: UI completa con fixtures existentes.
- #10 está aprobada según su registro final: 2560×720 CSS, Windows/Electron
  100%, zoom 100%, DPR 1; operativo 20–24 px, secundario 18 px y objetivos
  táctiles mínimos 48×48 px. Se heredan esos criterios, no una aprobación
  física de estas dos vistas. 2048×576 y 1707×480 siguen siendo estrés.

## Cotejo de aceptación

| Criterio #11 | Implementación y evidencia actual |
| --- | --- |
| Filtros legibles y eventos con ancho útil | `Bitacora.tsx`/`bitacora-edge.css`: filtros fijos, contexto lateral compacto, eventos de 20 px y horas/fechas de 18 px. La suite #19 comprueba nombres largos completos, tamaño de filtros y búsqueda, categorías, detalles, sesiones y paginación con 125 registros largos. Captura actual inspeccionada: horas/categorías próximas al texto, filtros y contexto visibles mientras se recorre la lista. |
| Sesiones y resumen contiguos; actualización visible | `Archivo.tsx`/`archivo-edge.css`: tres regiones contiguas para sesiones, resumen seleccionado y resumen anual/historial. La suite #24 selecciona las sesiones 1/60 y verifica el nuevo contenido visible sin desplazar el documento; también comprueba que una respuesta antigua no sustituye una selección posterior. |
| Conservar resumen, copia, cifras, rankings y funciones | #24 lee el portapapeles real de Chromium y compara el texto; comprueba cifras anuales, ranking, selección 2026/2025 e historial. Revisión de `SessionSummary.tsx`: resumen visual, cifras de sesión y texto conservados. Archivo mantiene `/api/sessions?limit=60`; Bitácora mantiene su selector con límite 200 y páginas de 120 eventos. No se amplían históricos. |
| Listas independientes conservando contexto | #19 recorre y pagina eventos con End, manteniendo búsqueda y contexto estable. #24 recorre 60 sesiones y el resumen independientemente, con geometría estable, selección visible y copia disponible; el resumen anual/historial se desplaza sin perder la copia. |
| Medidas aprobadas, datos comunes y estados | CSS local: controles de al menos 48 px en ambos ejes, texto operativo 20 px y secundario 18 px; cifras destacadas de Archivo 32 px. Contexto común en el lateral, separado de los datos históricos seleccionados. Suites comprueban tamaños de texto/controles representativos, carga, vacío, errores y reintentos; Bitácora conserva eventos al fallar paginación. Archivo verifica espera de resumen y descarte de respuestas obsoletas. |

Ambas suites recorren EN/ES y RSI/Anvil, listas largas y nombres extensos,
foco/teclado, regiones visibles y ausencia de desbordamiento horizontal.
Archivo verifica además preferencias después de navegar a Ahora y volver.
Se inspeccionaron los CSS y componentes existentes, sin modificar documentos
compartidos ni fabricar pruebas para producir un diff.

## Ejecución reproducible

Dependencias propias reales: `npm.cmd --prefix client ci` y
`npm.cmd ci --ignore-scripts` en este worktree. Sin enlaces a fuentes de otro
worktree ni cambios de instalaciones compartidas.

```powershell
$env:CG_UI_PORT='4511'
$env:CG_EVIDENCE='C:/Users/Usuario/AppData/Local/Temp/opencode/edge-11-evidence'
New-Item -ItemType Directory -Force $env:CG_EVIDENCE | Out-Null
npm.cmd --prefix client run test:ui -- ui-review-19.spec.ts archive-24.spec.ts --workers=1 --reporter=line --output=C:/Users/Usuario/AppData/Local/Temp/opencode/edge-11-evidence/results
npm.cmd run typecheck
npm.cmd run build
git merge integration/edge-spec-5
git diff --check
```

- **18/18 aprobadas, 34,0 s**, Windows/Chromium, un worker, puerto exclusivo
  4511: nueve pruebas completas de #19 y nueve de #24. Sin reintentos.
- Tipos raíz y cliente: correctos.
- Build Vite: correcto, 1715 módulos transformados.
- Merge previo a entrega: `Already up to date`, integración y HEAD en
  `742249420a87c7f9eca0f1f6a02193f5ba0d4f7f`; los checks corresponden a esa base.
- `git diff --check`: correcto.
- Matriz existente: objetivo 2560×720; estrés 2048×576 y 1707×480;
  regresión fuera de Edge 1280×900/1000 (Bitácora) y 1280×960 (Archivo).

Artefactos locales externos a git:
`C:\Users\Usuario\AppData\Local\Temp\opencode\edge-11-evidence`.
Inspección visual actual de `archive-after-es-anvil.png` y
`results/ui-review-19-logbook-langu-69386-stable-controls-at-2560×720/RSI-en.png`:
paneles contiguos, contenido largo envuelto, filtros/contexto y diez accesos
visibles. También se generaron `archive-after-en-rsi.png` y las capturas de
Bitácora por tamaño/idioma/tema.

## Límites y entrega

No se realizó validación física de Bitácora ni Archivo. La aprobación humana
de #10 corresponde a Ahora, Telemetría, Mandos y elementos compartidos,
incluidos navegación/reloj; no certifica lectura o precisión táctil de estas
vistas. Las suites ejecutadas usan clic y teclado, no gestos táctiles emulados:
verifican geometría de objetivos táctiles, no comodidad física ni gestos nativos.
La revisión CSS complementa las aserciones representativas; estas no miden
exhaustivamente cada texto/control en cada estado.

No se detectaron gaps de implementación requeridos por #11. La entrega es
solo este registro. La validación física específica disponible sigue siendo
la de #10; cualquier comprobación humana adicional de estas vistas debe
registrarse separadamente en la validación integrada. No se afirma ejecución
de la suite global ni resolución de las pruebas de Mapa, a cargo de #16.
La sesión coordinadora integra y decide el cierre del tracker.
