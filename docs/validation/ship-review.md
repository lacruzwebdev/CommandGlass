# Ship — revisión de etiquetas del catálogo

Base: `318ce2cee0dcba007c43ad634a3d4a335d547660` (`feat/mfd-redesign`).

Los botones normales de Flight, Power y los accesos de Systems usan
`fallbackLabel`: el nombre localizado recibido del catálogo tiene prioridad,
pasando por `cleanLabel`. Los textos propios solo aparecen cuando falta la
acción. Se conservan las excepciones deliberadas de +/- y los interruptores
de módulos con icono, incluidos sus nombres accesibles.

La regresión UI reprodujo primero la sustitución de 25 nombres por textos
propios. Al corregirla, los nombres españoles largos revelaron desbordamiento
en alimentación y en la última fila de Systems. Se limita la anchura de las
etiquetas Power y se permite envolverlas; las observaciones de alimentación
comparten línea cuando caben. Systems utiliza el mismo espaciado interior
compacto que Flight. No se reduce la tipografía ni el objetivo táctil.

`client/tests/ship-labels.spec.ts` comprueba la interfaz completa mediante HTTP
simulado: 26 nombres representativos del catálogo en inglés/español × RSI,
Anvil, Grey y Drake; limpieza de la coletilla de modo, prioridad del catálogo,
fallback al faltar la acción y todos los tabs locales. Comprueba límites del
texto real mediante Range, botones ≥48 px, etiquetas 20–24 px y motivos
secundarios ≥18 px en 2560×720. Los nombres son fixtures representativos,
no una extracción certificada de una versión del juego.

Reproducción desde `client`:

```powershell
$env:CG_UI_PORT='4208'
npm.cmd run test:ui -- --workers=4
```

Las capturas nuevas de catálogo se generan en
`client/test-results/ship-labels-*/catalogue-*.png`; las seleccionadas se
conservan en `ship-review/`. Las capturas de `ship-48/` documentan la entrega
anterior, no la revisión de etiquetas.

Ejemplos: [RSI inglés](ship-review/catalogue-en-RSI.png) y
[Drake español](ship-review/catalogue-es-Drake.png).

Resultado final (2026-11-29): **243/243 UI aprobadas**, Chromium, cuatro
workers, puerto 4208 (3,1 minutos), sin retries ni exclusiones. Incluye los
48 escenarios Ship. `npm.cmd test`: **77/77**. `npm.cmd run typecheck`
(servidor y cliente), `npm.cmd run build` y `git diff --check`: aprobados.
Las pruebas antiguas usan ahora nombres de catálogo en sus fixtures o
selectores, conservando las comprobaciones de envío, mantener/liberar,
indisponibilidad y observaciones.

La geometría automatizada no certifica lectura física, tacto en Xeneon Edge
ni envío nativo al juego. Sigue pendiente la aceptación física descrita en
`ship-48.md`.
