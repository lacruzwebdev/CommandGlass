# Integración, evidencia y cierre

## Primer recorrido de cada capacidad IPC

Al incorporar una operación, prueba su ciclo de vida antes de extenderla al resto
de la vista. Tras `npm run desktop:build`, ejecuta `npm run test:ipc-lifecycle`:
selecciona escenarios de la suite Electron completa, sin una segunda ejecución en CI.
Añade el escenario propio de la capacidad con la etiqueta `@ipc-lifecycle` cuando:

- Dos ventanas pueden actuar sobre el mismo recurso: comprueba quién adquiere la
  acción y que el otro emisor no pueda terminarla. Al recargar o perder el documento
  propietario, observa la liberación exactamente una vez.
- Una lectura o escritura puede quedar pendiente durante el reemplazo del worker:
  demora la respuesta, reemplaza el proceso y comprueba qué ve el usuario, que un
  resultado antiguo no sobrescriba el nuevo y que la navegación local se conserve.

## Primer recorrido de un periférico

En el primer ticket, prueba desde la fuente real de datos hasta el transporte
simulado qué recibe el dispositivo cuando coinciden dos transiciones. Elige
los casos que puedan dejar una indicación antigua o un recurso sin liberar:

- [Telemetría → HID](../../server/test/vkb.test.ts): distingue una trama sin
  vehículo de otra que sí contiene el bloque de vehículo, pero vacío.
- [Reconexión HID](../../server/test/vkb-lifecycle.test.ts): desenchufa y conecta
  entre dos enumeraciones, con la misma ruta y sin cambio de estado observado.
- [Cierre de la aplicación empaquetada](../../client/packaged-tests/desktop.spec.ts):
  comprueba la salida mientras el cambio de canal está reemplazando el worker.

## Prueba física con el usuario

Selecciona el mando del catálogo activo o de la pantalla que ve el usuario. Confirma
su nombre y efecto observable antes de pedir la pulsación; los nombres de fixtures
no identifican mandos disponibles en una instalación. Para probar una liberación,
usa una acción reversible cuyo efecto cese al soltar. Si no hay una adecuada, omite
la interrupción. Registra por escenario el commit, dispositivo y resultado:

- **Observado físicamente:** acción y efecto que la persona confirmó en ese equipo.
- **Verificado con simulación:** prueba, límite observado (p. ej., mensajes al helper) y evidencia.
- **Aceptado sin prueba física:** decisión explícita del usuario y qué efecto real no se observó.

## Antes de delegar trabajo visual

Guarda la imagen proporcionada por el usuario con
`node scripts/register-reference.mjs <slug> <ruta-imagen>`.
Pasa el `reference.json` resultante y la especificación como referencias
a cada agente. Si faltan los bytes, solicita el archivo y registra el bloqueo;
una descripción o una captura de la implementación no sustituye al original.

## Revisar cambios visuales

Prueba la transición, además de la pantalla inicial: aparición y cierre de
avisos, errores y confirmaciones. Cuando esos elementos deban superponerse,
comprueba que las posiciones y dimensiones de los controles no cambien.
Mantén las pruebas en Playwright, con API simulada y nombres accesibles.

Genera la evidencia final desde la rama integrada: todos los paneles, catálogo
completo y estados representativos. Registra commit, cambios locales, viewport,
tema y datos simulados junto a las capturas. Las capturas parciales de agentes
sirven para desarrollo, no para certificar la integración.

Para el MFD usa `npm --prefix client run evidence:mfd`. En local, el lanzador
imprime el directorio propio de cada ejecución y el puerto asignado. Para reunir
capturas de distintas suites, fija `CG_EVIDENCE`; si necesitas un puerto concreto,
fija `CG_UI_PORT`. El capturador
produce los cuatro temas de fabricante, las páginas activas de Nave y tapas abiertas/cerradas, con metadatos Git
y telemetría simulada. Ejecuta desde un árbol limpio para evidencia de entrega.
Checks también ejecuta este capturador y publica `mfd-integrated-evidence`
con las capturas y metadatos del commit verificado.

## Cerrar trabajo

Tras publicar en el fork, ejecuta `npm run github -- verify`.
Solo termina con éxito cuando el último workflow Checks del HEAD exacto
ha finalizado correctamente. Una suite local parcial, una ejecución de otro
commit o un reintento pendiente no cumplen este criterio.

Si falla, consulta el resumen de la ejecución y sus artefactos, diagnostica,
corrige y publica el nuevo commit. El workflow existente ejecuta la suite
completa; no reemplaces sus fallos por una selección local que pase.

Antes de cerrar una incidencia, publica el resumen con commit y evidencia.
`npm run github -- issue close <n>` verifica CI antes de cerrar como completada.
La validación física o dentro del juego se registra separadamente.

## Comunicación

Agrupa resultados por hitos: hallazgo que cambia el plan, bloqueo o resultado
final. Mientras Checks sigue pendiente, continúa el seguimiento en segundo plano;
comunica el resultado al cambiar la decisión (corregir, desbloquear o cerrar).
Conserva los logs completos en archivos y
comunica resultado, recuento y ruta; muestra detalle solo ante un fallo.
