# Integración, evidencia y cierre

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

Para el MFD usa `npm --prefix client run evidence:mfd`, con `CG_UI_PORT` propio
y `CG_EVIDENCE` apuntando al directorio de salida compartido. El capturador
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
final. Mientras los agentes trabajan, usa actualizaciones breves en vez de
respuestas finales repetidas. Conserva los logs completos en archivos y
comunica resultado, recuento y ruta; muestra detalle solo ante un fallo.
