# MFD Energía — #38 / especificación #37

## Base y alcance

Rama `feat/mfd-visual-38`, creada desde `integration/mfd-visual-spec-37`
en `8ff6a8d`. Repositorio de incidencias: `lacruzwebdev/CommandGlass`.

Tres columnas iguales Weapons / Thrusters / Shields, parejas de cheurones
en superficies oscuras, botones independientes de alimentación con pictogramas
Lucide, restablecimiento compacto junto al título y navegación local al pie.
Se conserva la semántica accesible «Engines» y su correspondencia con Engine.
Los estilos nuevos de Energía están aislados en `mfd-energy.css`.
El único ajuste compartido de presentación mueve la navegación local al pie
y permite desplazamiento interno a alturas de estrés sin tapar sus botones.

## Catálogo nativo

Verificado contra `data/game/bindings.json` de la copia local
`commandglass-main-integration`, extraído el 2026-11-28T15:57:40.527Z:

| Acción en spaceship_power | Tecla por defecto | Modo |
| --- | --- | --- |
| v_power_toggle_weapons | p | press |
| v_power_toggle_thrusters | i | press |
| v_power_toggle_shields | o | press |

Las seis asignaciones y `v_engineering_assignment_reset` se conservan.
La disponibilidad y la modalidad efectiva siguen procediendo del catálogo
del usuario, no de estas teclas de referencia. No se añaden comandos de servidor.

## Pruebas

Frontera aprobada en #37: interfaz completa Playwright con HTTP/telemetría
simulados. TDD: el test de diez acciones falló inicialmente (7 controles,
faltaban las tres alternancias), después pasó con los diez IDs esperados.

- Puerto exclusivo `CG_UI_PORT=4238`.
- `npm.cmd --prefix client run test:ui -- mfd.spec.ts mfd-config.spec.ts mfd-left.spec.ts mfd-right.spec.ts --workers=2`: **51 pasan** tras integrar #39 y #40 (`db4c968`).
- `npm.cmd run typecheck`: pasa.
- `npm.cmd run build`: pasa.
- Diez acciones; coincidencia con Engine; envío correcto/fallido sin alterar
  observación; actualización por nuevas lecturas; sin datos y desactualizado;
  generador/emisor separados; ausente/sin tecla/solo ratón; teclado, cancelación
  de puntero y liberación al cambiar página/sección.
- Temas RSI, Anvil, Grey y Drake; foco visible; objetivos ≥48 px; Nave/Combate;
  navegación y controles alcanzables a 2560×720, 2048×576 y 1707×480.
- La primera ejecución de estrés descubrió solapamiento de contenido con el
  pie a 1707×480: corregido con scroll local y pie de altura no reducible.
- Tras integrar #39 se adaptaron las aserciones de observación del lateral
  a sus regiones accesibles Engine/Main power: los símbolos compactos ya no
  permiten buscar el texto completo como un nodo exacto. Se mantienen las
  comprobaciones independientes de alimentación y recuperación.
- Typecheck y build repetidos después de fusionar la integración: pasan.

## Revisión visual y límites

Capturas de navegador en [evidence/mfd-38](../evidence/mfd-38/):
`energy-RSI.png`, `energy-Anvil.png`, `energy-Grey.png`, `energy-Drake.png`.
Se inspeccionaron las capturas: tres columnas alineadas, jerarquía centrada en
flechas, alimentación separada debajo, observaciones compactas legibles,
restablecimiento secundario, pie estrecho y colores del fabricante.
Las capturas muestran los paneles laterales anteriores a sus tickets paralelos;
sus acciones ausentes proceden del fixture limitado a Energía.

La referencia original no estaba adjunta a esta sesión: se siguió la composición
descrita por el usuario, sin declarar fidelidad exacta a la imagen.
Pendiente: comparación humana con la referencia original y validación física
en Xeneon Edge (legibilidad a distancia, tacto real) y efecto dentro del juego.
La emulación de navegador no certifica esas comprobaciones.
