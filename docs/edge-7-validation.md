# Edge #7 — Telemetría

Fecha: 2026-11-27. Spec: lacruzwebdev/CommandGlass#5; slice: #7.
Base verificada: `c15660ad5d5227562e7527bf526ad7e186afc3f3`, integración de #6.

## Composición visual

`client/src/views/telemetry-edge.css` aplica la composición desde 1600 px de
ancho y hasta 900 px de alto CSS, con el mismo ámbito panorámico de #6.

- Cuatro zonas contiguas: personaje, nave, energía y armas. El ancho favorece
  instrumentos y nombres de armas; energía ocupa una columna propia.
- Constantes del personaje en dos columnas, saldo junto a la cabecera y entorno
  en tres columnas. Nave agrupa las diez luces en dos filas, conservando código,
  significado y estado, más rumbo, velocidad y seis instrumentos.
- Texto operativo de 20–24 px, secundario de 18 px y controles de al menos
  48×48 px. Nombres e identificadores completos envuelven sin elipsis.
- Lista de armas y tabla de fotogramas desplazables y enfocables. Sus registros
  no desplazan los otros bloques. Los encabezados de columnas permanecen fijos.
- A pie se conservan constantes, entorno, saldo y explicación de la ausencia
  de nave. Espera usa espacio horizontal, con instrucciones siempre disponibles.
- El HUD existente se integra como franja de contexto de seis columnas legibles:
  ubicación, jurisdicción, nave del registro, contratos, sesión y shard.
  No se copia ese contexto en las tarjetas. La clase de nave de la telemetría
  sigue siendo un dato distinto del nombre de nave del registro.
- Carga inicial diferenciada de telemetría apagada. Error HTTP diferenciado de
  apagada; conserva los últimos instrumentos como antiguos. Los datos antiguos
  mantienen opacidad completa, con aviso explícito de antigüedad.
- En los tamaños menores de estrés se conserva el texto mediante desplazamiento
  local adicional. Las armas mantienen un área mínima de lectura; las
  contramedidas pueden requerir desplazar su panel en esos tamaños.

Se conservan semántica de colores, temas independientes de la nave, idioma,
ayuda, pausa/reanudación y copia de depuración. Sin cambios de esquema, transporte
ni API, dependencias nuevas o modificaciones en Mandos/marco compartido.

## Evidencia automatizada

Frontera acordada en #5: interfaz completa con Playwright. Se reutilizan
`isolate` y `liveFixture` de #6; `/api/telemetry` se sustituye en HTTP.
Las rutas `/api/**` fallan cerradas y no llegan al proxy del PC.

Ciclos rojo → verde observados:

1. Etiquetas de 13 px y nombres comprimidos → tipografía, cuatro zonas y armas
   con desplazamiento independiente; instrumentos y contramedidas permanecen.
2. Carga presentada como apagada y datos antiguos atenuados → estados explícitos
   y conservación de instrumentos tras fallo/reconexión.
3. Contexto a pie de 14–17 px → lectura operativa y franja contextual sin recortes.
4. Asiento/saldo fuera del área del personaje → reparto de constantes y saldo.
5. Registros de depuración de 12 px → tabla legible, scroll, pausa/reanudación.
6. Vacío/ayuda pequeños → instrucciones legibles con desplazamiento local.
7. Desbordamientos de estrés y solapes en cabeceras españolas → envoltura,
   distribución de luces y ancho suficiente para estados/columnas.

Ocho pruebas propias cubren nave y a pie, 24 armas con nombres largos,
80 registros, carga, espera, apagada, vacío, error, antigüedad y recuperación;
lectura de etiquetas/valores, objetivos táctiles, regiones sin solapes,
scroll independiente, foco, navegación, idioma, ambos fabricantes y colores.
Capturas reproducibles en `client/test-results/`, adjuntas a Playwright.

Comandos ejecutados con Node en PATH del proceso:

```powershell
$env:CG_UI_PORT = '4188'
npm.cmd --prefix client run test:ui -- --reporter=line
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
git diff --check
```

Resultados: **23/23 UI** (8 propias y 15 existentes), **58/58 servidor**,
typecheck y build correctos; diff sin errores de whitespace. Vite propio en
4188, iniciado y detenido por Playwright. Instalación mediante `npm ci` en raíz
y cliente; lockfiles intactos.

Antes de entregar se fusionó `integration/xeneon-edge` en esta rama:
`7c5324edc80eb3668c3deb9a95df6b4ccad18132` (incluye #8). Merge sin conflictos.
Comprobaciones posteriores: **29/29 UI**, typecheck, build y diff correctos.
Las seis pruebas nuevas de Mandos pasan junto con las ocho de Telemetría.
El servidor no cambió durante ese merge; mantiene el resultado anterior 58/58.

## Hardware y límites

Se reutiliza la evidencia de [#6](edge-6-validation.md): Edge 2560×720,
escala efectiva 100%, renderer diagnóstico CSS 2560×720, DPR 1 y zoom 1.
No se realizó una nueva medición ni se interactuó con una partida.

2560×720 es el objetivo automatizado. 2048×576 y 1707×480 son **estrés CSS**,
no escalas Windows validadas ni una nueva matriz de soporte. Sus regiones
pueden necesitar scroll adicional sin reducir tipografía ni aplicar zoom.

La legibilidad a distancia de brazo, precisión táctil, foco temporal Electron
y viewport/zoom de la ventana instalada siguen pendientes de **#10**.
Las capturas y geometría no certifican esas comprobaciones físicas.
