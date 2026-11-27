# Combate legible — #22 / #18

## Implementación

- Frontera de prueba: aplicación completa en Playwright, confirmada en #18. API y
  stream aislados con el mecanismo existente; fixture propio determinista.
- CSS exclusivo de Combate, activo desde 1600 px y hasta 900 px de alto.
  Nombres, cifras de ranking e incidentes: 20 px; etiquetas, fechas, horas,
  causas auxiliares y estados: mínimo 18 px; cifras protagonistas: 36 px.
- Resumen fijo arriba; cuatro paneles de comparaciones y una columna de historial.
  Cada lista tiene foco visible y desplazamiento independiente. Barras bajo el
  nombre completo y su cifra, sin truncar nombres. Se mantienen las seis piezas
  de contexto y los diez accesos del marco.
- Hasta 600 px de alto, una sola fila de cinco paneles desplazables evita listas
  inutilizables de dos filas. Conserva tamaños de texto; es estrés, no
  certificación de esas resoluciones físicas.
- Mantiene límites previos (10 delitos, 40 incidentes), causas, estadísticas,
  valores y colores semánticos favorable/desfavorable/neutro. Fuera de Edge se
  conserva la composición fluida tradicional.
- Carga, vacío y fallo son explícitos; reintento de 48 px. Un fallo de
  actualización conserva el último resumen y muestra el aviso.

## Red → green y comprobaciones

27-11-2026, Chromium Playwright, Windows, puerto exclusivo `CG_UI_PORT=4322`.

1. Prueba de legibilidad falla con nombres de 14 px frente al mínimo de 20 px.
2. Implementación: prueba pasa y End en historial muestra el incidente 40 sin
   mover estadísticas ni contexto.
3. Prueba de fallo API falla: no existía aviso, permanecía «Loading combat…».
   Se añade aviso bilingüe y reintento; pasa carga → fallo → vacío.
4. Matriz de regresión: RSI/Anvil × EN/ES en 2560×720, 2048×576,
   1707×480 y 1280×960 (fuera de Edge). Comprueba nombres y causas finales,
   cifras localizadas, desplazamiento, ausencia de overflow horizontal,
   tamaño mínimo de todo texto del panel y persistencia tras navegar a Ahora.
   El estrés detectó paneles demasiado bajos y margen de cabecera desbordado;
   corregidos mediante una fila de listas y márgenes correspondientes.
5. `npm --prefix client run test:ui -- --workers=2`: **48/48 pasan**.
6. `npm run typecheck` y `npm run build`: **pasan**.
7. Tras integrar `integration/ui-review-18` (`b593da7`, incluye #21) en esta rama:
   suite UI completa **54/54 pasan**, tipos y build pasan de nuevo. Evidencia
   adicional en `post-merge/` y `post-merge-build.log` del directorio externo.

Las dependencias del cliente se copiaron localmente: los junctions provocaban
rechazo de fuentes por el allow-list de Vite. Se repitió la captura anterior con
fuentes cargadas antes de implementar.

## Evidencia visual

Directorio externo persistente en esta máquina:
`C:\Users\Usuario\AppData\Local\Temp\opencode\ui-review-22-evidence`.

- Antes: `ui-review-22-before/combat-review-Combat-keeps-00173-beside-essential-statistics/combat.png`.
- Después comparable: `ui-review-22-full/combat-review-Combat-keeps-00173-beside-essential-statistics/combat.png`.
- Matriz visual: `ui-review-22-full/combat-review-Combat-langu-0da98-d-full-rankings-at-2560×720/combat-{RSI,Anvil}-{EN,ES}.png`.
- Fallos iniciales y trazas: directorios `ui-review-22-before` y
  `ui-review-22-error-red`.

Comparación revisada a 2560×720, RSI/EN, mismos datos y reloj fijo:
antes, nombres estrechos y pequeños y listas que expulsaban naves perdidas,
ley e historial fuera del viewport; después, los seis bloques están visibles y
los nombres utilizan el ancho del panel, con cifras y barras independientes.
También revisada captura Anvil/ES: conserva rojo/verde semánticos e idioma.

## Pendientes y límites

Lectura a distancia de brazo y precisión táctil física pendientes para #26.
La emulación táctil, capturas y geometría no certifican comodidad física.
La integración de otros tickets puede cambiar el marco compartido; el coordinador
consolidará estas decisiones en `client/DESIGN.md`.
