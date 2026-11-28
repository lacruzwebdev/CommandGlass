# Edge — correcciones de revisión final y reloj

## Aprobación física final — 2026-11-28

El usuario respondió exactamente **«Ahora está perfecto»** al comprobar la
muestra Electron actualizada a **`0443d4148dcc01c91835a897a4ec09fd09c280f6`**:
cinco modos centrados respecto a la pantalla completa y reloj/estado junto a
la barra derecha. Esta aprobación sustituye el pendiente de centro/reloj de
la entrega anterior.

Medición diagnóstica de la muestra real comunicada por la sesión coordinadora:
documento x=495, ancho=2560; grupo de tabs x=1453, ancho=644. Su centro relativo
al documento es **1453 + 644/2 − 495 = 1280 CSS px**. El extremo derecho del
reloj/estado es 2837 y el inicio de la barra 2847: separación **10 px**.
La medición corrobora la geometría; la aprobación humana procede de la respuesta
citada, no de la captura.

[Captura física aprobada](evidence/edge-final-review/physical-0443d41-approved.png),
copiada sin alterar la muestra desde
`C:/Users/Usuario/AppData/Local/Temp/opencode/edge-10-physical-tools/physical-0443d41.png`.

Evidencia final vigente: **147/147 UI**, tipos raíz/cliente y build correctos para
`0443d414`; **58/58 servidor** de la ejecución previa, sin cambios posteriores de
servidor. Revisión independiente de `88d4780`: Standards con **0 hallazgos
restantes**; Spec con **29 pruebas dirigidas aprobadas y 0 hallazgos restantes**.
El diff posterior de alineación `0443d414` fue revisado, además de su suite
integrada de 147 pruebas. Esta actualización documental no vuelve a ejecutarlas.

El alcance humano nuevo es exclusivamente centro de tabs y colocación del reloj.
No amplía la aprobación a paneles posteriores a #10, avisos globales, gestos
físicos del Mapa ni inyección/retorno al juego nativo. Permanecen los límites
registrados en `edge-17-completion.md`. Muestra y procesos se conservan;
integración y cierre de #17/#5 corresponden a la sesión coordinadora.

## Revisión vigente: centro de pantalla completa y reloj compacto

**2026-11-28, tras rechazo físico de `88d4780`.** El usuario indicó que el vacío
izquierdo del reloj había pasado a la derecha y que los modos seguían descentrados.
A la pregunta explícita por la referencia respondió **«Pantalla completa»**.
Base de esta revisión: integración `4485752`, incorporada antes de modificar.
Las correcciones previas de Contactos, Avisos y Comercio permanecen.

### Especificación local confirmada

- Centro del conjunto de cinco tabs = **ancho total del viewport / 2**, incluida
  navegación derecha: **x=1280 a 2560px**. Se sustituye el oráculo anterior basado
  en la cabecera/cuerpo (x=1183), no se amplía la tolerancia de 1px.
- El borde visible del texto de hora **y** estado termina junto a la barra derecha
  con el gap normal del marco. No basta con comprobar el borde de una caja vacía.
- Reloj compacto de ancho intrínseco. Los textos de distinta longitud se expanden
  hacia la izquierda desde un anclaje derecho estable; no desplazan dígitos,
  buscador, tabs ni navegación. Se retienen altura de 48px y lectura de 22/18px.
- Buscar queda junto a la marca para no depender del ancho variable del estado.
  Todos los tabs y controles de cabecera deben verse y no solaparse en EN/ES,
  listo/sin foco/comprobando/envío no disponible.
- 2048×576 y 1707×480 continúan siendo estrés. En el caso estrecho con navegación
  de dos columnas, los tabs ocupan otra fila de cabecera, manteniendo su centro
  de viewport y accesibilidad.

### Inspección de la muestra Electron en ejecución

Se leyeron `edge-10-physical-tools/main.cjs` y `/measurements` del controlador
4199, sin POST ni navegación. Procesos comunicados y comprobados:
preview **26676**, Electron **36464**. La muestra estaba en `/#ahora`,
XENEON EDGE en (494,1440), ventana/viewport **2560×720**, escala **1**,
zoom **1**, DPR **1**, no enfocada ni enfocable. El campo `commit=2922f57`
del controlador es una constante antigua; la revisión servida comunicada por
la coordinación era `88d4780`.

Se capturó únicamente ese rectángulo del escritorio mediante CopyFromScreen:
[Electron real antes](evidence/edge-final-review/physical-before-full-screen-center.png).
Confirma visualmente el vacío derecho en Ahora. Ese controlador no expone
geometría DOM ni captura y Electron no tiene puerto de depuración en su línea
de arranque. No se modificó para inspeccionarlo, ni se cambió a Mandos.
Por ello las medidas detalladas de tabs/glifos siguientes proceden de Playwright
con componentes y fixtures existentes, separadas de la observación del dispositivo.

### Rojo → verde y medidas

Comando inicial rojo, puerto propio 4518:

```powershell
$env:CG_UI_PORT='4518'
npx.cmd playwright test header-clock.spec.ts -g 'full screen' --workers=2
```

**2 pruebas fallidas**, EN/ES, en todos los estados: desviación de centro
**97,0078125px**; fin del texto de hora a **117px** de la barra, frente al gap
normal de **10px**. Etiqueta lista a **99,203125px EN / 99px ES**. Estos fallos
prueban que los 143 tests anteriores podían pasar con el síntoma presente:
el oráculo elegía un centro incorrecto y no comprobaba el extremo derecho del texto.

Corrección: centro CSS referido a `50vw` y al inset real del marco; ancho
intrínseco del reloj, textos alineados a la derecha, buscador independiente.
No usa un desplazamiento fijo de 97px ni presupone el ancho de la barra.

Medidas finales ES 2560×720 (JSON conservados para los cuatro estados EN/ES):

| Medida | Antes (`88d4780`) | Después |
|---|---:|---:|
| Centro de tabs | 1182,9921875 | **1280** |
| Borde izquierdo de barra | 2352 | 2352 |
| Extremo derecho de texto de hora | 2235 | **2342** |
| Extremo derecho de etiqueta lista | 2253 | **2342** |
| Gap visible hora / etiqueta → barra | 117 / 99 | **10 / 10** |
| Ancho caja reloj listo ES | 200 | **111** |
| Ancho caja envío no disponible ES | 200 | **180,515625** |
| Caja del valor (todos los estados): x / ancho | 2155 / 80 | **2262 / 80** |
| Buscador (todos los estados): x / ancho | 2084 / 48 | **288,90625 / 48** |

La caja compacta cambia de ancho con la longitud real de la etiqueta, no es un
salto de los elementos anclados. La prueba de transición conserva igualdad exacta
de la caja de dígitos y su rango de texto con hora fija durante 40 frames; al
cambiar el minuto exige misma caja, borde derecho y posición vertical. La fuente
existente da distinta anchura de tinta a `11:11` (39,21875) y `11:12` (42,734375):
no se confunde un cambio de glifos con movimiento del reloj. Una primera pasada
integrada detectó esa expectativa demasiado fuerte (146/147); se corrigió el
oráculo de ticks manteniendo los de centro, gap y no solapamiento.

Capturas y datos nuevos:

- [Antes EN](evidence/edge-final-review/full-screen-before-en.png) /
  [Después EN](evidence/edge-final-review/full-screen-after-en.png).
- [Antes ES](evidence/edge-final-review/full-screen-before-es.png) /
  [Después ES](evidence/edge-final-review/full-screen-after-es.png).
- [Estrés 1707 ES](evidence/edge-final-review/full-screen-stress-1707-es.png).
- [Geometría lista ES](evidence/edge-final-review/geometry-es-true.json) /
  [Geometría indisponible ES](evidence/edge-final-review/geometry-es-unavailable.json);
  archivos `geometry-{en,es}-{true,false,null,unavailable}.json` junto a ellos.

Verificación final: **147/147 UI, 2 workers, puerto 4518**, tipos raíz/cliente y
build correctos. Los seis casos de centro/gap (dos idiomas × tres tamaños) y el
caso de estabilidad forman **7/7** en `header-clock.spec.ts`.
No se repitió servidor: esta revisión solo modifica CSS, pruebas y documentación;
se conserva la evidencia anterior **58/58**, sin atribuirle una ejecución nueva.

**Estado posterior:** la sesión coordinadora integró y actualizó la muestra;
el centro/reloj recibió la aprobación física registrada al inicio. El implementador
no navegó, recargó, detuvo ni modificó la muestra servida o su controlador, ni la
instalación. La coordinación gestiona #5/#17. Las instrucciones de preview aislada
al final siguen siendo aplicables.

---

## Registro histórico de la primera corrección

El centro respecto a cabecera/cuerpo y la caja fija de 200px documentados a
continuación fueron rechazados y quedan sustituidos por la especificación anterior.
Las restantes correcciones y sus evidencias siguen vigentes.

2026-11-28. Rama `fix/edge-final-review`, worktree independiente
`commandglass-spec-5-final-fixes`, base `c4e21ff`.
Alcance vigente leído en #5/#17 y coordinación: cinco modos, selector del Mapa,
Ahora sin Salud. No cambia dominio, API ni semántica de acciones.

## Diagnóstico y regresiones

Frontera acordada: UI completa con Playwright, componentes reales y fixtures
existentes en las fronteras HTTP/SSE. Cada defecto tuvo una ejecución roja antes
de su corrección, seguida de comprobación verde. Puerto propio **4518**, workers **2**.

| Hallazgo | Causa confirmada / corrección | Evidencia roja → verde |
|---|---|---|
| Contactos fuera de Edge | `.contacts-edge` siempre presente activaba tipografía, tres columnas y overflow sin media query. Se acota a ≥1600×≤900; wrappers nuevos tienen flujo vertical con separación fuera del rango. | Tres casos 1280×800, 1707×1100, 800×1100 recibían 18px. La expectativa tradicional inicial de 12px se corrigió a los 11px definidos en `styles.css`; verde con tamaño tradicional, sin scroll horizontal local y con historial accesible. Suite Contactos: 7/7. |
| Hover y foco de avisos | Un único booleano perdía el hover al salir el foco. Estados independientes combinados con OR. | Contrato y alerta desaparecían tras 15s aun manteniendo puntero. Ahora sobreviven también a la operación inversa (sale puntero, queda foco), y caducan cuando salen ambos. |
| Cierre parcial enfocado | El desmontaje del botón enfocado no emite necesariamente blur. Se reconcilia `document.activeElement` contra el contenedor después de cambiar el contenido. No se fuerza foco sobre otro aviso. | Dos alertas, foco en primer cierre, Enter, foco fuera: quedaba una después de 11s. Ahora caducan tanto la restante como el siguiente aviso desatendido. |
| Duplicación de caducidad | Hook pequeño `useNoticeExpiry`: ventana, foco/puntero y reconciliación comunes; llegada/sonido/contenido siguen en sus componentes. | Suite Avisos: 9/9, incluidas preferencias, colores semánticos, overlays, ventanas originales 10s/14s y las tres regresiones nuevas. |
| Fallo de refresco de Comercio | Los paneles conservaban altura calculada del viewport al insertar el banner. Ahora la rejilla usa la altura disponible real, fila auto para fallo y fila restante reducible; Mercado tiene un contenedor estable también en carga/error/configuración. | Tras carga y selección reales, evento económico dispara HTTP503: solo 70,17% de Economía visible a 2560×720 (54,34%/28% en estrés). Ahora Economía/Mercado/Detalle íntegramente dentro, scroll local y reintento funcional. Suite Comercio: 14/14. |
| Espacio del reloj y centro de Mandos | Alineación derecha dentro de la caja fija, no un margin-left excesivo. Etiqueta alineada al inicio; caja/dígitos estables. Cabecera con pistas laterales simétricas y grupo buscar/reloj. | Dos regresiones EN/ES rojas por 102px de vacío inicial; ahora 13px. Todos los estados listo/sin foco/comprobando/no disponible mantienen cinco tabs visibles y sin solapamiento. Prueba existente de navegación, frames, minuto y estilo sigue verde. |

Comandos de los ciclos, desde `client`, con `$env:CG_UI_PORT='4518'`:

```powershell
npx.cmd playwright test contacts-edge.spec.ts -g 'traditional sizing' --workers=2
npx.cmd playwright test notices-edge.spec.ts -g 'pointer remains' --workers=2
npx.cmd playwright test notices-edge.spec.ts -g 'others remaining' --workers=2
npx.cmd playwright test trade-review.spec.ts -g 'refresh failure' --workers=2
npx.cmd playwright test header-clock.spec.ts -g 'geometrically' --workers=2
```

Los avisos comparten exclusivamente el ciclo de expiración. La reconciliación
de foco elimina el estado obsoleto por desmontaje sin perder un hover vigente.
Comercio mantiene sus datos anteriores durante el fallo, permitiendo consultar
y desplazar las listas mientras el reintento permanece visible.

## Medidas del reloj y los cinco modos

Chromium, viewport **2560×720 CSS**, fuentes cargadas, fixtures existentes de
Mandos. Las aserciones obtienen cajas de cabecera, cuerpo, cinco tabs, reloj,
valor y rangos de texto; no fijan coordenadas esperadas.

| Medida CSS | Antes | Después |
|---|---:|---:|
| Cabecera/cuerpo: centro horizontal | 1183 | 1183 |
| Centro del conjunto de tabs EN/ES | 1181,46094 | 1182,99219 |
| Desviación del centro | −1,53906 | −0,00781 |
| Caja de reloj x / y / ancho / alto | 2142 / 14 / 200 / 48 | igual |
| Inicio de etiqueta «Game ready» | 2244,20313 | 2155 |
| Inicio de etiqueta «Juego listo» | 2244 | 2155 |
| Vacío inicial hasta etiqueta lista EN / ES | 102,20313 / 102 | 13 / 13 |
| Caja del valor (incluye reserva de punto de foco): x / ancho | 2262 / 80 | 2155 / 80 |

Otros estados antes: etiqueta EN sin foco a 2188,79688, comprobando a
2253,78125; ES sin foco a 2215,23438, comprobando a 2213,29688. Después las
etiquetas comienzan todas a 2155. Etiquetas largas de indisponibilidad caben;
la caja de valor, la caja del reloj y las cajas de tabs no cambian con el estado.

**No se reprodujo un gran desplazamiento geométrico de tabs** en esta base:
eran aproximadamente 1,54px. Sí se reprodujo el vacío visual importante.
La nueva rejilla elimina la dependencia del centro respecto a anchos desiguales
de controles laterales. No se atribuye aprobación física a estas medidas.

Capturas conservadas:

- [Antes EN](evidence/edge-final-review/clock-before-en.png) /
  [Después EN](evidence/edge-final-review/clock-after-en.png).
- [Antes ES](evidence/edge-final-review/clock-before-es.png) /
  [Después ES](evidence/edge-final-review/clock-after-es.png).
- [Comercio tras fallo de refresco](evidence/edge-final-review/trade-refresh-after.png).

Playwright adjunta además JSON de geometría para los cuatro estados en EN/ES.
La prueba histórica comprueba 40 frames por transición, igualdad de cajas/estilos
y ticks de minuto. La navegación derecha conserva su propia regresión integrada.

## Verificación integrada

- `CG_UI_PORT=4518 npx.cmd playwright test --workers=2`: **143/143**, 2,2 minutos.
  Base anterior: 132; añadidas 11 regresiones (3 Contactos, 3 Avisos, 3 Comercio,
  2 Reloj).
- `npm.cmd test`: **58/58** servidor.
- `npm.cmd run typecheck`: raíz y cliente correctos.
- `npm.cmd run build`: compilación de producción correcta.
- 2048×576 y 1707×480 siguen siendo estrés CSS, sin certificar escalas Windows.

## Preview y validación física pendiente

La muestra física #10 sigue en su worktree/procesos originales (puertos 4190/4199).
Estos cambios **no aparecen automáticamente allí**. No se ha cambiado la
instalación ni la muestra aprobada.

Después de integrar, desde el nuevo worktree integrado, para una muestra
independiente del código actualizado:

```powershell
npm.cmd run build
npm.cmd --prefix client run preview:edge -- --port 4518 --strictPort
```

Abrir `http://127.0.0.1:4518/#mandos` y `/#ahora`. Esa configuración sirve los
componentes actualizados con APIs fixture locales (acciones simuladas), sin proxy
al backend instalado. La preview usa fuentes de la misma revisión, no el bundle
compilado; el build anterior verifica aparte la entrega de producción. No ejecutar
Playwright en 4518 simultáneamente. La preview no se dejó arrancada en esta entrega.

Para repetir en Electron/Edge, la sesión coordinadora puede preparar una instancia
diagnóstica separada apuntando a ese origen con perfil/controlador propios, o
autorizar explícitamente el cambio de muestra tras integrar. Conservar la instancia
#10 hasta esa decisión. El resultado físico debe registrarse después de observar
el nuevo reloj/centrado a 60–70cm; también siguen pendientes las vistas y avisos
posteriores a #10 y los gestos físicos del Mapa. Las aprobaciones históricas de #10
no se amplían a esta corrección.
