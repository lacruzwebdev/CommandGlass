## Decisiones de diseño posteriores aprobadas — 2026-11-29

Este apartado prevalece sobre el inventario y la composición originales descritos
más abajo. El usuario confirmó estas retiradas durante la revisión del diseño.

- Se conserva la consola de cuatro columnas y emergencias. La identidad de nave
  y los instrumentos se integran en Flight, sustituyendo el resumen superior.
- Flight muestra Speed, Heading centrado con una cinta ampliada y Vertical.
  Debajo: Hydrogen, Boost, G-Force, Altitude, Radar altitude y Density.
  Quantum Fuel queda fuera mientras no exista una lectura confirmada del juego.
- Boost activo resalta toda su tarjeta en amarillo, sin etiqueta ACTIVE.
  G-Force muestra MAX en la misma línea que el título, alineado a la derecha.
- Altitude y Radar altitude sustituyen la lectura por «Sin dato en el espacio»
  cuando no hay altitud disponible en una nave observada; no muestran además
  un guion ni reservan una fila extra para el aviso. Sin nave, conservan «—».
- Warning Lights se distribuye en cinco columnas, sin título propio en Ship Systems.
- Los indicadores auxiliares de Power conservan el diseño de iconos aprobado,
  sin tooltip de hover ni detalle adicional al pulsar. Se mantienen sus nombres
  accesibles y la indicación de lectura desactualizada.
- Excepción específica aprobada tras probar el diseño: las pestañas
  Operaciones/Asistencias conservan 24 px de alto y texto de 15 px.
  Las notas y etiquetas instrumentales mantienen 18 px y los botones de Flight
  un mínimo de 48 px. La excepción no se extiende al resto de controles.
- Power conserva reparto de armas/motores/escudos, reset, alimentación general
  y Flight Ready. Los controles de alimentación de armas y escudos se trasladan
  aquí junto al de motores. Se retiran los controles de refrigeración.
- Flight conserva tren, ATC, VTOL y bloqueo de puertos; en Asistencias,
  limitador, compensación de gravedad, G-safe, ESP y proximidad.
  Se retiran aterrizaje automático, acoplado/desacoplado y crucero.
- Ship Systems contiene luces de aviso, faros y amplificación de luz.
  Se retiran los accesos a MFD del juego anterior/siguiente, mobiGlas, mapa
  estelar, cámara exterior, ping, escáner y seguimiento de cabeza, junto a su
  paginación anterior.
- Se retiran las observaciones eléctricas de central, generadores de gravedad
  y emisores de escudo. PWR conserva su acción, sin lectura de la central.
  Se mantienen armas, motores y generadores de escudo junto a sus controles,
  y refrigeradores, soporte vital y sensores como indicadores en Power.
- Estas retiradas afectan a Controls → Ship. No exigen retirar acciones del
  catálogo ni de otros modos.
- Sigue vigente el requisito de conservar el último estado observado ante una
  interrupción y marcarlo como desactualizado. Valor y vigencia se representan
  por separado: posición/estado eléctrico retenidos, aviso «Desactualizado»
  y borde discontinuo ámbar. Un campo nunca recibido sigue sin datos.

Las pruebas deberán contrastar este inventario y las excepciones anteriores;
las capturas y validaciones previas documentan el diseño anterior.

## Problem Statement

Controls → Ship separa controles e información que el jugador necesita consultar juntos. Su composición actual no reproduce la consola panorámica deseada y dedica espacio a acciones rápidas de combate que el usuario realiza mejor desde el HOTAS/HOSAS.

El usuario quiere sustituir interacciones no urgentes con los MFD del juego por una consola táctil externa: consultar información real y actuar sobre los sistemas relacionados. Debe poder leerla y operarla en la Corsair Xeneon Edge, manteniendo la navegación y los temas de fabricante de CommandGlass.

## Solution

Rediseñar exclusivamente Controls → Ship como cuatro columnas permanentes —Power, Flight, Ship Systems y MFD— y una franja de emergencias a la derecha. Conservar sidebar, header y accesos globales actuales.

La imagen aportada es la referencia principal de composición, formas, densidad y jerarquía visual. El prototipo HTML es una referencia auxiliar de componentes e interacción, no una fuente de estados de juego ni un inventario obligatorio. Adaptar el aspecto a los temas de fabricante existentes. Los requisitos de legibilidad y tacto de la Edge prevalecen sobre detalles de la imagen.

Integrar telemetría junto a sus controles. La cuarta columna contiene páginas locales Configuration, Mining y Salvage. Priorizar ajustes y operaciones no urgentes; excluir las acciones rápidas de combate. Se permite paginación local de ajustes secundarios para respetar los tamaños acordados.

## User Stories

1. Como jugador, quiero abrir la nueva consola en Controls → Ship para operar mi nave desde el panel táctil.
2. Como usuario, quiero conservar el sidebar y el header actuales para mantener una navegación familiar.
3. Como usuario, quiero tener visibles los diez accesos globales para cambiar de sección sin desplazar el menú.
4. Como usuario de la Edge, quiero cuatro columnas y una franja de emergencias visibles para reconocer las áreas de operación.
5. Como usuario, quiero una composición fiel a la imagen para obtener la consola panorámica acordada.
6. Como usuario, quiero conservar mi tema de fabricante y mi idioma para mantener mis preferencias.
7. Como usuario de la Edge, quiero texto operativo de 20–24 px, secundario de 18 px y controles de al menos 48 px para leer y pulsar a distancia de brazo.
8. Como usuario, quiero paginar ajustes secundarios si no caben para evitar reducir los tamaños o aplicar zoom global.
9. Como piloto, quiero ver permanentemente la identidad de nave para reconocer el vehículo observado.
10. Como piloto, quiero ver hidrógeno y vigencia permanentemente para interpretar combustible y actualidad de la información.
11. Como piloto, quiero consultar velocidad, heading y altitud en Flight para relacionar instrumentos y operaciones de vuelo.
12. Como piloto, quiero observar alimentación de módulos junto a sus controles para comprender el estado eléctrico.
13. Como piloto, quiero pulsar un módulo cuando exista una acción asociada para actuar sobre él directamente.
14. Como usuario, quiero distinguir lecturas informativas de elementos pulsables para evitar acciones ambiguas.
15. Como usuario, quiero que los indicadores se basen en telemetría real para no confundir una simulación con el estado del juego.
16. Como usuario, quiero que un dato ausente se distinga de cero o apagado para interpretar correctamente la nave.
17. Como usuario, quiero conservar los últimos valores durante una interrupción, marcados como desactualizados, para mantener contexto.
18. Como usuario, quiero que una entrada enviada no altere artificialmente el estado observado para distinguir entrega y ejecución.
19. Como piloto, quiero ajustar hacia arriba o abajo armas, motores, escudos y refrigeración para gestionar sus ajustes disponibles.
20. Como piloto, quiero restablecer el reparto energético para volver al reparto que proporciona la acción nativa.
21. Como piloto, quiero alimentación general, alimentación de motores y Flight Ready en Power para preparar la nave.
22. Como piloto, quiero operar tren, aterrizaje automático, solicitud de hangar, VTOL y bloqueo de puertos desde Flight para realizar operaciones no urgentes.
23. Como piloto, quiero acceder a las asistencias de vuelo para ajustar la nave desde el panel.
24. Como jugador, quiero cambiar el MFD del juego anterior/siguiente desde Ship Systems para evitar interacción directa con la cabina.
25. Como jugador, quiero abrir mobiGlas y mapa desde Ship Systems para acceder a pantallas del juego.
26. Como piloto, quiero cámara, ping, escáner, luces, amplificación de luz y seguimiento de cabeza para operar utilidades.
27. Como jugador, quiero Configuration con stagger, gimbals, modo de apuntado, PIP, Look Ahead y HUD avanzado para cambiar ajustes no urgentes.
28. Como minero, quiero una página Mining con tipo de láser y módulos para configurar mi operación industrial.
29. Como operador de salvage, quiero selección de cabezales, gimbal y ajustes de separación para configurar el trabajo.
30. Como jugador, quiero que acciones rápidas permanezcan en mis mandos para no llenar la consola de controles inapropiados.
31. Como usuario, quiero una ubicación única para cada acción dentro de Ship para encontrarla de forma predecible.
32. Como usuario, quiero recordar mi última página de Ship sin cambiar Combat para retomar mi contexto.
33. Como nuevo usuario, quiero comenzar en Configuration para encontrar primero los ajustes generales.
34. Como usuario, quiero conservar botones no disponibles con su motivo para descubrir qué debo asignar en mi perfil.
35. Como usuario, quiero mantener acciones mientras pulso y liberarlas al cancelar o cambiar de contexto para conservar el comportamiento de los mandos.
36. Como piloto, quiero eyección y autodestrucción en una franja reconocible con tapa y confirmación mantenida para conservar su interacción actual.
37. Como usuario, quiero poder cambiar de página sin perder la telemetría permanente ni las emergencias para conservar contexto.
38. Como usuario, quiero seguir usando Combat, Mining, Salvage, Social y Telemetry con sus experiencias actuales para limitar el rediseño a Ship.
39. Como usuario, quiero que se prueben temas, idiomas, estados y geometría para detectar recortes y errores antes de usarlo.
40. Como usuario de la Edge, quiero validar lectura y tacto en el dispositivo para comprobar la comodidad real.

## Implementation Decisions

- Alcance exclusivo: Controls → Ship. Los demás modos de Controls se rediseñarán en trabajos futuros. Mining y Salvage siguen existiendo como modos independientes, además de las nuevas páginas locales.
- La composición compartida actual de Ship y Combat deberá separarse en el punto necesario para que Combat conserve su experiencia.
- Cuatro columnas, de izquierda a derecha: Power, Flight, Ship Systems y MFD. Emergencias a la derecha. Conservar sidebar y header.
- Resumen compacto permanente: identidad de nave, hidrógeno y vigencia. Flight muestra velocidad, heading y altitud. Alimentación junto a los módulos correspondientes, sin duplicación.
- Objetivo certificado de diseño: viewport 2560×720 CSS, escala Windows/Electron 100 %, zoom 1, DPR 1; lectura a 60–70 cm. Texto operativo 20–24 px, secundario 18 px, controles mínimos de 48 px.
- Cuatro columnas, resumen, navegación y emergencias visibles sin desplazamiento global en el objetivo. Se permite paginación local de ajustes secundarios si el inventario no cabe; no reducir controles ni tipografía ni aplicar zoom para compactar.
- Mantener temas RSI, Anvil, Grey y Drake, preferencia Auto y resolución del tema efectivo existentes. Conservar colores semánticos y traducciones. El azul de las referencias no se impone como paleta universal.
- Power: aumentar/disminuir asignación de armas, motores y escudos; aumentar/disminuir refrigeración mediante sus acciones de cooler rate; restablecer reparto; alimentación general; alimentación de motores; Flight Ready.
- Refrigeración no se presentará como una cuarta cuota de reparto energético ni como temperatura observada. Su control utiliza las acciones reales disponibles.
- Flight Ready sigue siendo una única acción nativa, no una secuencia simulada.
- Flight: tren, aterrizaje automático, solicitud de hangar/ATC, VTOL y bloqueo de puertos; acoplado, crucero, limitador, compensación de gravedad, G-safe, ESP y asistencia de proximidad.
- Port significa bloqueo de puertos. No equivale a solicitud de acoplamiento.
- Modo maestro y Space Brake quedan fuera de Ship por corresponder al HOTAS/HOSAS.
- Ship Systems: alimentación de módulos; MFD del juego anterior/siguiente; mobiGlas y mapa; cámara exterior, ping, escáner, luces, amplificación de luz y seguimiento de cabeza.
- La observación actual contempla central, motores, armas, refrigeradores, soporte vital, gravedad, sensores, generadores y emisores de escudo. No todos tienen una acción de alimentación individual. Solo los que dispongan de una acción correspondiente serán pulsables.
- Alimentación general y motores se ubican en Power; sus observaciones acompañan a esos controles. El resto de módulos se ubica en Ship Systems. No duplicar controles ni lecturas.
- Páginas del MFD local: Configuration, Mining y Salvage. Sustituyen Energy/Configuration solo en Ship. Persistencia independiente de Combat, con Configuration como valor inicial y ante valores guardados no válidos.
- Configuration: gimbals, modo de apuntado, disparo escalonado/stagger, PIP adelantado/atrasado, Look Ahead y HUD avanzado. Asistencias en Flight; amplificación de luz en Ship Systems.
- Mining: ajustes secundarios industriales, tipo de láser, módulos consumibles 1–3 y modificador permanente. Se conserva el acceso al ciclo industrial pertinente. Excluir disparo del láser y control continuo de potencia.
- Salvage: ciclo industrial pertinente, selección de cabezales, gimbal/reset y separación de rayos/eje. Excluir activación del láser, fractura y desintegración. No añadir datos de producción inexistentes.
- Las páginas locales navegan por CommandGlass. MFD anterior/siguiente de Ship Systems envía acciones al juego. Sus etiquetas e interacciones deben distinguir ambos conceptos.
- Cada acción tiene una ubicación estable dentro de Ship. La coexistencia con modos independientes no constituye duplicación dentro de esta pantalla.
- Excluir selección/fijación/cambio de objetivos, selección de subcomponentes, lanzamiento de misiles y contramedidas. El criterio son ajustes y operaciones no urgentes, no copiar todos los botones de las referencias.
- No hay reparto energético observado, temperaturas de refrigeración, niveles de casco/escudos ni telemetría industrial cuantitativa confirmada. Omitir esos indicadores, contadores y barras del HTML.
- No interpretar booleanos IFCS sin semántica confirmada como interruptores observados. Las acciones sin telemetría pueden existir sin un indicador de estado simulado.
- Corregir la normalización de los datos utilizados que actualmente convierte ausencia en cero o apagado. Respetar la semántica real del protocolo, incluidos valores por defecto válidos: ausencia de un bloque no equivale automáticamente a un valor cero; un cero válido tampoco debe convertirse en ausencia por omisión de un escalar del protocolo.
- Mantener cliente y servidor coherentes si la representación de ausencia exige ajustar el contrato existente. Es una corrección acotada a datos utilizados, no una nueva fuente de telemetría.
- Estados: sin datos, vigente y desactualizado. Ante interrupción conservar últimos valores marcados como desactualizados. Un campo nunca disponible no se sustituye por una lectura inventada.
- El estado del botón de alimentación refleja la observación; pulsarlo produce respuesta breve de entrada enviada y espera a telemetría para cambiar el estado. No aplicar actualización optimista.
- Mantener catálogo y bindings reales. Acción ausente, sin tecla o solo ratón permanece en su posición con motivo legible y sin envío; el usuario puede consultar la explicación.
- Preservar envío tap/down/up, acciones mantenidas y liberación al soltar, cancelar, perder foco, desmontar o cambiar contexto. Cambiar páginas, subpáginas o modo debe cancelar acciones pendientes.
- Eyección y autodestrucción conservan tapa individual y confirmación de 1,5 segundos; solo cambia su ubicación. No adoptar el bloqueo permanente simulado del HTML.
- Actualizar la especificación Edge y la documentación visual para expresar que las tres zonas y persistencia compartida anteriores siguen aplicando a Combat, pero quedan sustituidas para Ship.

## Testing Decisions

- Enfoque confirmado por el usuario: Playwright sobre la interfaz completa como superficie principal de pruebas.
- Reutilizar las fronteras existentes de respuestas HTTP de telemetría, catálogo y foco; interceptar envíos de acciones para observar intención sin inyectar entradas al juego.
- Una buena prueba verifica lo que el usuario ve y puede hacer, no nombres de componentes, clases CSS ni fórmulas internas de rejilla.
- Cubrir Controls → Ship y regresión de navegación a Combat, Mining, Salvage, Social y Telemetry.
- Aprovechar las pruebas existentes del MFD, sus laterales/configuración, Mandos, telemetría Edge, navegación y temas.
- Verificar cuatro columnas y emergencias, resumen permanente, ausencia de duplicados, contenido correcto por página y exclusión de acciones rápidas de combate.
- Verificar Configuration inicial, persistencia de página de Ship, almacenamiento inválido/no disponible e independencia de Combat.
- Verificar envío de las acciones nativas correctas, botones sin binding y solo ratón, motivos visibles y ausencia de envíos cuando no son utilizables.
- Verificar que pulsar alimentación da feedback de entrega sin modificar el estado hasta recibir nueva observación.
- Cubrir valores válidos cero/apagado, ausencia inicial, campos no disponibles, conexión interrumpida, datos desactualizados y recuperación. No inferir estados IFCS.
- Para la corrección del parser, reutilizar pruebas existentes de fotogramas binarios si es necesario para distinguir omisión de bloques y valores por defecto reales; no crear una nueva API de prueba. La UI seguirá siendo la superficie principal.
- Verificar tap, mantener/soltar, cancelación, pérdida de foco, desmontaje, cambios de página/subpágina/modo y apertura de superposiciones.
- Verificar tapa, cancelación temprana y confirmación mantenida de emergencias con envíos interceptados.
- A 2560×720 comprobar tamaños táctiles y tipográficos, diez accesos visibles, ausencia de solapamientos/recortes y que paginar ajustes no oculta información permanente.
- Probar textos largos, ambos idiomas, los cuatro temas y Auto, además de carga/error/ausencia de datos y feedback de entrada enviada.
- Usar interacción táctil emulada, capturas y geometría como complemento de comportamiento. Las escalas 2048×576 y 1707×480 son estrés, no nuevas configuraciones certificadas.
- Validación física posterior en la Edge: lectura a 60–70 cm, precisión táctil, escala efectiva, foco y mantenimiento/liberación. La evidencia automatizada no certifica hardware ni inyección nativa.
- Ejecutar comprobaciones de tipos y construcción, además de las pruebas pertinentes, antes de dar la implementación por terminada.

## Out of Scope

- Implementar esta especificación durante su publicación.
- Rediseñar Combat u otros modos de Controls, Telemetry independiente, sidebar o header.
- Retirar los modos independientes Mining y Salvage.
- Reproducir la simulación del HTML, inventar telemetría o nuevas funciones del juego.
- Añadir acciones rápidas de combate, modo maestro o freno espacial a Ship.
- Añadir una nueva fuente de datos o redefinir arbitrariamente campos del protocolo.
- Cambiar binding, foco, envío nativo, confirmaciones o semántica de acciones mantenidas.
- Certificar otras resoluciones/escalas o dar por validada físicamente esta nueva consola por aprobaciones anteriores.

## Further Notes

- Acuerdo confirmado en conversación el 2026-11-29 tras cerrar las decisiones de diseño. El usuario solicitó después detener la implementación y publicar únicamente la especificación.
- Rama de trabajo preparada: `feat/mfd-redesign`, basada en `main`. Los cambios preliminares de código se retiraron antes de escribir esta especificación.
- Esta decisión sustituye para Ship la composición previa de tres zonas, páginas Energy/Configuration y selección compartida con Combat. La prioridad Edge, temas, navegación, contratos de acciones y vigencia se mantienen.
- La imagen original y el HTML fueron aportados en la conversación; no constan como archivos versionados. La especificación registra las decisiones funcionales, pero esos originales deben conservarse o adjuntarse a la incidencia para contrastar la fidelidad visual durante implementación.
- No se encontraron ADRs aplicables. Se utiliza «Página del MFD» para las vistas locales de CommandGlass; no confundirlas con las pantallas del juego.
- Implementación integrada y evidencia geométrica automatizada: `../validation/ship-48.md`.
  La paginación local secundaria resuelve la densidad sin reducir los tamaños.
  La imagen original no está adjunta al repositorio ni a esta sesión de integración:
  se ha utilizado su descripción de composición y formas, sin afirmar comparación
  píxel a píxel. La aprobación física de esta consola permanece pendiente.
- Publicar como `ready-for-agent` expresa que la especificación está lista; no constituye una orden de comenzar la implementación en esta sesión.
