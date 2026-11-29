## Ajustes de Controls → Ship aprobados — 2026-11-29

Para Ship prevalece el apartado «Decisiones de diseño posteriores aprobadas»
de `ship-console-redesign.md` sobre el resumen de #41–48 incluido más abajo.

- Identidad e instrumentos dentro de Flight, sin resumen superior: Speed,
  Heading centrado y ampliado, Vertical, Hydrogen, Boost, G-Force, altitudes
  y Density. Quantum Fuel queda fuera hasta disponer de lectura confirmada.
- Boost activo: tarjeta amarilla sin ACTIVE. G-Force: MAX a la derecha del
  título en la misma línea.
- Altitude/Radar altitude: «Sin dato en el espacio» ocupa el lugar de la lectura,
  sin fila adicional ni guion simultáneo. Warning Lights usa cinco columnas,
  sin título propio en Ship Systems.
- Indicadores auxiliares de Power: iconos sin tooltip de hover ni detalle al
  pulsar, conservando nombres accesibles y aviso de lectura desactualizada.
- Excepción aprobada para las pestañas Operaciones/Asistencias: alto de 24 px
  y texto de 15 px. Notas/etiquetas instrumentales de 18 px y botones de Flight
  de al menos 48 px; los mínimos generales siguen vigentes para el resto.
- Se retiran cooler rate, autoland, acoplado/crucero y los accesos de Systems
  a MFD del juego anterior/siguiente, mobiGlas, mapa, cámara, ping, escáner y
  seguimiento de cabeza. Systems conserva avisos, faros y amplificación.
- Alimentación de armas y escudos pasa a Power. Se retiran las lecturas
  eléctricas de central, gravedad y emisores de escudo; PWR conserva su acción.
  Refrigeradores, soporte vital y sensores permanecen como indicadores.
- La conservación del último estado y su marca de desactualizado sigue siendo
  obligatoria ante interrupciones de telemetría.

## Decisión física aprobada — 2026-11-28 (#10)

El usuario observa que Salud resulta bajo, exige scroll con más de dos heridas,
duplica información útil del HUD del juego y no le resulta útil en el panel.
Aprueba eliminar **todo Salud de Ahora en todos los tamaños**, sin reubicar sus
contenidos: heridas, orientación de camas, incapacitación/enlace a Mandos y mensaje
de última muerte. Esta es una excepción explícita a la conservación de contenido.
Sesión ocupa toda la antigua columna Salud/Sesión; contexto, contratos y bitácora
se conservan, al igual que constantes vitales de Telemetría, historial de eventos
y estadísticas de muertes de sesión. Edge sigue siendo el objetivo del producto:
sin alternativa configurable ni diseños de producto separados.
#10 quedó aprobada después: «Ahora sí, todo ok». Muestra Electron diagnóstica,
60–70 cm, viewport 2560×720 CSS, escala Windows/Electron 100%, zoom 1, DPR 1.
Comprende Ahora/listas, Telemetría nave/a pie, cinco modos de Mandos,
buscador/foco, mantener/soltar/emergencias, navegación/reloj e idioma/tema.
Acciones simuladas: no certifica inyección ni retorno a un juego nativo ausente.
Las vistas posteriores y los nuevos avisos no reciben aprobación física por
extensión. Evidencia integrada y pendientes: `../edge-17-completion.md`.

## Mandos: alcance vigente

Cinco modos: Nave, Combate, Minería, Chatarreo y Social. A pie se retiró
definitivamente de Mandos; la Telemetría a pie permanece.

## Decisión del Mapa aprobada — 2026-11-28 (#16)

Se mantiene el selector Detalle / Ruta / Saltos: un único panel lateral contiguo
al mapa cada vez, con las tres opciones accesibles y desplazamiento local.
Seleccionar un lugar devuelve a Detalle. Sustituye el requisito de detalle y ruta
simultáneos y es una excepción específica a no añadir pulsaciones para compactar.
Toda la información, navegación, mapa panorámico y gestos se conservan.
Las pruebas alternan expresamente los paneles para comprobar listas extensas,
estados vacíos, foco y navegación. Esta decisión no certifica gestos en hardware.

## Problem Statement

CommandGlass no aprovecha adecuadamente el formato panorámico táctil de la Corsair Xeneon Edge. Aunque el panel ocupa el ancho disponible, muchas pantallas apilan bloques verticalmente, estiran tarjetas sin aumentar la legibilidad y mantienen etiquetas pequeñas. El usuario necesita leer y operar el panel sentado, a distancia de brazo, sin acercarse ni inclinarse.

La auditoría estática identifica rejillas genéricas, controles centrales de tamaño fijo en Mandos, laterales estrechos en Telemetría, un mapa cuadrado y numerosos documentos verticales. La navegación lateral requiere desplazamiento y algunos controles incumplen incluso el mínimo táctil documentado de 44 px.

El objetivo es redistribuir la información existente para hacerla más legible. El acuerdo #31 permite detalles de sistemas dentro de la Página del MFD seleccionada en Combate; para Nave, #41 lo sustituye por cuatro columnas y paginación local secundaria. El resumen y la navegación permanecen visibles.

## Solution

Rediseñar las diez secciones actuales específicamente para el formato de la Edge, con composiciones adaptadas al contenido, mejor aprovechamiento horizontal y prioridad táctil.

Usar inicialmente texto operativo de 20–24 px, texto secundario de 18 px y controles de al menos 48 px. Validar estas medidas con el viewport efectivo y la escala de Windows, y comprobar legibilidad en el dispositivo real antes de extender el diseño.

Mantener visibles los diez accesos de navegación sin desplazamiento. Integrar los datos comunes del HUD en cada composición, mostrando cada dato una sola vez. Distribuir los bloques informativos horizontalmente y permitir desplazamiento dentro de listas de longitud variable sin que estas empujen otros bloques fuera de la pantalla.

Validar primero Ahora, Telemetría y Mandos como muestra de resumen, información densa y control táctil. Aplicar después los criterios validados al resto de secciones, avisos y estados auxiliares.

## User Stories

1. Como usuario de la Edge, quiero leer la información sentado a distancia de brazo para no tener que acercarme a la pantalla.
2. Como usuario, quiero conservar la información actual con letras mayores para mejorar la lectura sin perder contenido.
3. Como usuario, quiero que cada sección aproveche el ancho según su contenido para evitar grandes huecos y apilamientos innecesarios.
4. Como usuario táctil, quiero controles amplios y separados para pulsarlos con precisión.
5. Como usuario táctil, quiero realizar las acciones habituales sin pasar el cursor para operar directamente con el dedo.
6. Como usuario, quiero ver los diez accesos de navegación sin desplazar un menú para cambiar de sección rápidamente.
7. Como usuario, quiero consultar ubicación, nave y sesión sin duplicaciones para aprovechar mejor la altura disponible.
8. Como usuario, quiero desplazar listas largas sin mover los demás bloques para conservar el contexto.
9. Como usuario de Ahora, quiero consultar ubicación, jurisdicción, nave, contratos, sesión y eventos en una composición panorámica para obtener una visión general.
10. Como usuario de Ahora, quiero que muchos contratos o eventos no creen grandes huecos en otros bloques para mantener una distribución útil.
11. Como usuario de Telemetría, quiero que personaje, nave, energía y armas dispongan de ancho acorde con su información para leer nombres, etiquetas y valores.
12. Como usuario de Telemetría, quiero ver claramente los datos tanto en nave como a pie para mantener la legibilidad en ambos contextos.
13. Como usuario de Telemetría, quiero distinguir datos antiguos, espera y errores sin volver ilegible la información para interpretar su vigencia.
14. Como usuario de Mandos, quiero controles centrales y laterales proporcionados al espacio para reconocer sus acciones con facilidad.
15. Como usuario de Mandos, quiero etiquetas legibles en Nave, Combate, Minería, Chatarreo y Social para operar cualquiera de sus cinco modos.
16. Como usuario de Mandos, quiero usar el buscador, las emergencias y los avisos táctilmente para mantener la misma comodidad en las superficies auxiliares.
17. Como usuario de Mandos, quiero que las acciones de mantener pulsado sigan funcionando correctamente para conservar su comportamiento actual.
18. Como usuario de Bitácora, quiero filtros legibles y eventos bien distribuidos para consultar el registro sin recorrer filas desproporcionadamente anchas.
19. Como usuario de Contactos, quiero una lista y una ficha con anchos útiles para leer filtros, nombres, notas y estadísticas.
20. Como usuario de Contactos, quiero consultar las distintas partes de la ficha aprovechando el ancho para evitar una columna de detalle innecesariamente larga.
21. Como usuario de Contratos, quiero ver contratos y sus objetivos con una distribución horizontal para identificar la siguiente acción sin que la información auxiliar la desplace.
22. Como usuario de Contratos, quiero consultar estadísticas, facciones e historial sin que todos los briefings apilados empujen esos bloques fuera de la composición.
23. Como usuario de Combate, quiero leer causas, nombres, estadísticas e incidentes con claridad para entender los resultados de la sesión.
24. Como usuario de Comercio, quiero consultar mercado, rutas, mercancías y economía personal en bloques contiguos para aprovechar el formato panorámico.
25. Como usuario de Comercio, quiero que seleccionar una mercancía muestre su detalle en una zona visible para reconocer inmediatamente el resultado de la pulsación.
26. Como usuario del Mapa, quiero un mapa rectangular adaptado al espacio para aprovechar la anchura de la Edge.
27. Como usuario del Mapa, quiero alternar Detalle / Ruta / Saltos en un panel contiguo al mapa para consultarlos sin desplazar todo el documento; seleccionar un lugar muestra Detalle.
28. Como usuario del Mapa, quiero conservar desplazamiento y pellizco táctiles para explorar con los gestos existentes.
29. Como usuario de Archivo, quiero acceder a sesiones y resúmenes en una composición horizontal para evitar bajar al final y regresar al principio.
30. Como usuario de Archivo, quiero conservar resumen visual, texto copiable, cifras y rankings para consultar la información existente con mayor comodidad.
31. Como usuario, quiero estados de carga, vacío, espera y error legibles para saber qué ocurre en cualquier sección.
32. Como usuario, quiero avisos legibles con cierres táctiles accesibles para atenderlos sin que bloqueen acciones esenciales.
33. Como usuario, quiero conservar el idioma elegido y el tema de fabricante para mantener mis preferencias visuales.
34. Como usuario, quiero que se compruebe el viewport efectivo de mi pantalla para que las medidas no se basen únicamente en su resolución física.
35. Como usuario, quiero validar primero tres pantallas representativas en la Edge para confirmar la comodidad antes de extender el rediseño.

## Implementation Decisions

- Alcance funcional: Ahora, Mandos, Bitácora, Contactos, Telemetría, Contratos, Combate, Comercio, Mapa y Archivo. Incluir los cinco modos de Mandos, avisos globales, overlays y estados auxiliares.
- Modificar la composición general del panel, su navegación, la presentación de datos comunes, las vistas y los componentes visuales compartidos. Preferir los límites existentes de componentes y evitar cambios de dominio o transporte que no sean necesarios.
- Definir reglas visuales comunes de tipografía y superficie táctil; permitir composiciones específicas por sección en lugar de imponer una rejilla universal.
- Medidas iniciales acordadas: texto operativo de 20–24 px, secundario de 18 px y controles de al menos 48 px, con separación suficiente. Ajustar tras validación física, sin tratar los tamaños CSS como garantía de legibilidad.
- No usar reducción global mediante zoom para hacer caber una composición que vuelve pequeñas sus etiquetas. Resolver el espacio mediante distribución y dimensionado.
- Mantener toda la información actual salvo la eliminación de Salud de Ahora aprobada arriba. La redistribución no debe convertir contenido visible en detalles ocultos por defecto para ganar espacio, con la excepción expresa del selector Detalle / Ruta / Saltos del Mapa.
  Excepción acordada en #31, vigente para Combate: los detalles de sistemas pueden estar en
  la Página del MFD seleccionada (Energía o Configuración). Permanecen visibles identidad de nave,
  velocidad, hidrógeno, vigencia y los diez accesos globales. Telemetría conserva su experiencia independiente.
  En Nave, #41 permite paginación secundaria en Flight, Systems y MFD, con instrumentos
  y observaciones permanentes en sus columnas y persistencia propia de las páginas locales.
- Los diez accesos de navegación deben estar visibles sin desplazamiento. Resolver también su integración en Mandos, que actualmente utiliza un marco inmersivo distinto.
- Integrar ubicación, nave, sesión y otros datos comunes en cada composición sin repetición dentro de la misma pantalla. La forma exacta del antiguo HUD puede cambiar.
- Separar bloques de información de listas de registros: los bloques deben aprovechar el espacio simultáneamente (salvo el selector del Mapa aprobado); los registros que crecen pueden desplazarse dentro de su área.
- En Telemetría, repartir el ancho según la densidad de información, ampliando los laterales actualmente estrechos y manteniendo legibles nombres de armas, etiquetas y estados.
- En Mandos, redimensionar los controles centrales y laterales y sus etiquetas. Preservar modos, envío de acciones, confirmaciones y semántica de mantener pulsado, incluida la liberación al cancelar o cambiar de contexto.
- En las pantallas de consulta, aprovechar paneles contiguos y listas con detalle donde corresponda. Seleccionar un elemento debe producir un resultado visible, especialmente en Comercio y Archivo.
- Adaptar el área de dibujo del Mapa a un rectángulo útil, con un panel lateral elegido mediante Detalle / Ruta / Saltos, desplazamiento local y conservación de los gestos existentes.
- Revisar cierres, selectores, migas y enlaces accionables además de los botones principales.
- Conservar idioma, tema de fabricante y colores semánticos. El tema de fabricante sigue siendo una elección independiente de la nave consultada.
- Resolución física objetivo: 2560×720. Medir primero el viewport efectivo de Electron y la escala de Windows; no asumir equivalencia entre píxeles físicos y CSS.
- Secuencia acordada: comprobar entorno y escala; implementar y validar Ahora, Telemetría y Mandos; extender los criterios al resto. La primera muestra es una etapa del mismo alcance, no la entrega final.
- Actualizar la documentación visual para reflejar las decisiones implementadas.
- No se prevén cambios de esquema, contratos API ni nuevas fuentes de datos.

## Testing Decisions

- Enfoque confirmado por el usuario: una única superficie principal de pruebas de comportamiento, la interfaz completa mediante Playwright.
- Aprovechar las pruebas de navegador existentes para temas, navegación, persistencia, foco y sustitución de respuestas de API. Incorporar datos deterministas y representativos mediante esos mecanismos antes de crear nuevas interfaces de prueba.
- Una buena prueba verifica lo que el usuario ve y puede hacer: acceder a secciones, leer contenido sin recortes, pulsar controles, ver resultados de selecciones y desplazar una lista sin perder los otros bloques. Evitar pruebas de nombres de clases, estructura interna o fórmulas de rejilla.
- Cubrir las diez secciones y los cinco modos de Mandos. Incluir carga, vacío, error, espera, datos antiguos y superposiciones relevantes.
- Validar navegación completa sin desplazamiento, tamaños táctiles, texto operativo y secundario, ausencia de solapamientos y recortes, y desplazamiento independiente de listas largas.
- Usar casos con nombres largos, múltiples contratos, armas, contactos, eventos y sesiones para detectar problemas que no aparecen con pantallas vacías.
- Verificar que seleccionar una mercancía o una sesión deja su resultado visible y que los controles del Mapa siguen respondiendo a las interacciones previstas.
- Probar el viewport 2560×720 y los tamaños CSS derivados de las escalas Windows que se validen. Como casos de estrés, considerar aproximadamente 2048×576 a 125% y 1707×480 a 150%; no presentarlos como una matriz de soporte ya acordada.
- Ejecutar las pruebas con interacción táctil emulada donde sea aplicable. Las capturas y comprobaciones geométricas complementan las aserciones funcionales, pero no sustituyen la lectura real.
- Mantener comprobaciones de idioma y tema de fabricante durante la navegación y en Mandos.
- Complementar Playwright con validación manual en la Edge: legibilidad a distancia de brazo, precisión táctil, escala real, foco temporal al escribir y mantenimiento/liberación de acciones. Esta validación de hardware no requiere una nueva interfaz de prueba en producción.
- Validar primero Ahora, Telemetría y Mandos. Registrar viewport, escala y resultados de la muestra antes de extender los criterios.
- No probar envíos de acciones peligrosas contra una partida real; usar las fronteras existentes de datos y acciones para las comprobaciones automatizadas.

## Out of Scope

- Rediseñar la ventana de administración de escritorio, la configuración inicial o la bandeja para el formato Edge.
- Reactivar Hangar como sección navegable.
- Añadir funciones de juego, fuentes de datos o más información para rellenar espacio.
- Ocultar información existente o añadir pulsaciones para consultar detalles como estrategia de compactación, salvo la alternancia Detalle / Ruta / Saltos del Mapa, la paginación del MFD de Combat acordada en #31 y la paginación local secundaria de Ship acordada en #41.
- Cambiar la semántica de las acciones de Mandos o sus confirmaciones.
- Corregir problemas funcionales ajenos al rediseño, como ampliar el número de sesiones históricas disponibles.
- Fijar una nueva matriz universal de soporte de monitores o escalas Windows sin validación.
- Implementar un teclado virtual propio.

## Further Notes

- El usuario confirmó todas las decisiones de diseño y el enfoque de pruebas. Esta especificación sintetiza ese acuerdo; no representa una implementación terminada.
- La auditoría fue estática. Las medidas y problemas geométricos inferidos del código necesitan verificación en un render actual.
- Las capturas existentes pueden corresponder a versiones anteriores y no deben utilizarse como referencia fiable del estado presente.
- No se encontraron ADRs aplicables durante la exploración. El glosario existente define fabricante y tema de fabricante; este trabajo no cambia esos conceptos.
- La escala y legibilidad de la muestra #10 están medidas y aprobadas como se registra arriba. Lectura/tacto de las vistas posteriores y avisos nuevos, gestos del digitalizador del Mapa e integración nativa con el juego siguen pendientes; la evidencia automatizada no los certifica.
- Criterio de cierre: las diez secciones y sus superficies auxiliares cumplen el diseño acordado, se han completado las pruebas pertinentes y se ha registrado la validación física disponible, identificando explícitamente cualquier comprobación de hardware aún pendiente.

## Controles integrado (#31 / #36)

**Sustituido para Nave por #41–48:** cuatro columnas Power, Flight,
Ship Systems y MFD, con franja independiente de emergencias a la derecha.
Resumen e instrumentos permanecen visibles; Power contiene el reparto nativo,
cooler rate, alimentación general/motores y Flight Ready. Los tamaños Edge
siguen vigentes. La descripción de tres zonas y persistencia compartida que
sigue corresponde exclusivamente a Combat. Flight pagina Operaciones/Asistencias;
Systems mantiene módulos observados y pagina Pantallas/Utilidades/Visión.
El MFD de Ship contiene Configuration/Mining/Salvage, con paginación secundaria
de Salvage. Su selección persiste independientemente de Combat; inicia en
Configuration ante ausencia o valores inválidos. Véase `ship-console-redesign.md`
y la evidencia integrada en `../validation/ship-48.md`.

En Combate hay tres zonas. Izquierda: alimentación general, alimentación de
motores, Flight Ready (solo acción nativa), eyección y autodestrucción con tapa y
confirmación mantenida de 1,5 s. Derecha: VTOL, tren, solicitar aterrizaje (ATC),
cámara exterior, luces, llamar al objetivo, modo acoplado, Quantum, señuelos
(Decoy), mapa del juego, mobiGlas y comunicaciones del juego.

La Página del MFD central alterna circularmente mediante flechas locales:

- **Energía:** armas, motores y escudos; aumentar/disminuir asignación y restablecer.
- **Configuración:** Vuelo (acoplado, crucero, modo maestro, limitador, compensación
  de gravedad, G-safe, ESP, proximidad), Armas (gimbals, apuntado, disparo escalonado,
  PIP adelantado/atrasado) y HUD (amplificación de luz, Look Ahead, HUD avanzado).

La selección de página de Combat se guarda sin compartirse con Nave. La identidad
de nave, velocidad, hidrógeno, vigencia y diez accesos de sección son permanentes.
Los otros tres modos y Telemetría independiente conservan su experiencia.
Los modos se seleccionan manualmente; la telemetría no selecciona modos.

Alimentación observada no equivale a asignación: no hay porcentajes de reparto
inventados. Los booleanos IFCS sin semántica confirmada muestran estado desconocido.
Los duplicados comparten observación y vigencia. «Sin datos» no significa apagado;
«Desactualizado» conserva los últimos valores. «Entrada enviada» confirma entrega,
no ejecución ni cambio observado. Perder telemetría no bloquea acciones enviables.
Catálogo, binding, foco y confirmación conservan sus contratos; acciones ausentes,
sin binding o solo ratón mantienen posición y motivo. Quantum depende del catálogo.

A 2560×720 CSS, la derecha distribuye doce accesos en tres columnas y Configuración
usa tres columnas de acciones. En viewports cortos los paneles pueden desplazarse
internamente sin cubrir resumen ni navegación; no se aplica zoom para compactar.
Los casos 2048×576 y 1707×480 siguen siendo estrés, no soporte universal.

Evidencia automatizada y aceptación física pendiente: [validación MFD #36](../validation/mfd-36.md).
