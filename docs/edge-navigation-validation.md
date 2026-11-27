# Iteración física: navegación derecha (#5, #10)

Fecha: 2026-11-27. Base confirmada `integration/xeneon-edge`,
`dc0611e4e37298c3ec491ae5b4019f21e89694a3`. Rama `feat/edge-navigation`.

## Observación física comunicada por el usuario

La app real de integración mostraba pestañas inferiores y status bar que consumían
demasiada altura. Solicita navegación vertical a la derecha. Este feedback no
equivale a aprobar la nueva composición ni a cerrar #10.

## Ajuste

- Diez accesos derechos visibles, también en Mandos; texto 20 px, separación 6 px.
- Ahora mantiene contexto integrado sin HUD duplicado. Las otras vistas reciben
  los seis datos comunes en un lateral izquierdo: ubicación, jurisdicción, nave,
  contratos, sesión y shard, valores 20 px y etiquetas 18 px. Se elimina solamente
  el logo repetido del HUD; se conserva la marca de la cabecera.
- Se recupera la fila de navegación (58+10 px) y, donde existía, la fila del HUD.
  No se modifica el contenido de las vistas bloqueadas.
- En ≤600 px de alto se usan cinco filas/dos columnas derechas; con HUD este vuelve
  a una fila horizontal para evitar recortar instrumentos. Diez filas necesitan
  480 px de objetivos +54 px de separación + márgenes: no caben a 480 px de viewport.
  2048×576 y 1707×480 son estrés, no soporte prometido.

## Evidencia automatizada

Frontera acordada en #5: UI completa Playwright, APIs simuladas, puerto 4191.
TDD: la regresión de navegación falló antes del cambio (primer botón x=24,
esperado >2300); pasó después. Se añadió protección de contexto único legible
y altura recuperada. La primera suite detectó desbordamiento de 30 px en Nave
a 1707×480; la distribución de estrés corregida pasa sin reducir texto.

Resultado final: **42/42 Playwright**, incluidos Ahora, Telemetría en nave/a pie,
seis modos de Mandos, búsqueda/emergencias, hold/release, temas e idiomas.
`npm.cmd run typecheck` y `npm.cmd run build`: correctos.
`git merge integration/xeneon-edge`: Already up to date (base dc0611e).

Geometría medida por Playwright a 2560×720:

| Superficie | x | y | ancho | alto |
| --- | ---: | ---: | ---: | ---: |
| Navegación | 2352 | 14 | 184 | 692 |
| Contexto de Telemetría | 24 | 93 | 260 | 613 |
| Vista de Telemetría | 294 | 93 | 2048 | 613 |

Diez filas de aproximadamente 63,8 px, objetivos ≥48×48 y sin scroll de navegación.
Pruebas comprueban alineación vertical, separación, las diez secciones accesibles
al tacto y contexto sin recortes. Capturas y geometría se adjuntan en la prueba
`shared context sits beside the full-height view`.

## Feedback reservado para tickets bloqueados

- #11 Bitácora: filtros laterales. Archivo: fuentes mayores.
- #12 Contactos: filtros laterales.
- #13 Contratos: filtros laterales.
- #16 Mapa: composición más horizontal y fuentes mayores.
- #14 Combate: fuentes mayores.

No implementados en esta iteración. #10 continúa como puerta física pendiente.
El usuario debe volver a comprobar esta versión en la app real: lectura a distancia
de brazo, navegación derecha y contexto lateral, seis modos, precisión táctil,
foco de escritura y acciones mantenidas. No se ha reiniciado ni terminado la app
real, usado sus APIs, modificado sus datos ni tocado el preview separado de feat/edge-10.
No se han modificado incidencias ni integrado esta rama en integración.
