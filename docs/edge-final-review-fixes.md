# Edge — correcciones de revisión final y reloj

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
