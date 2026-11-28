# Combate — verificación de cierre de #14

Fecha: 2026-11-28. Rama `verify/edge-14-completion`, worktree nuevo desde
`integration/edge-spec-5` en `b1843dd53e64261ce66adc3c49b8be1d57d53953`;
ascendencia comprobada antes de editar.

## Cotejo con la especificación vigente

Se consultaron los cuerpos y comentarios vivos de #5, #14, #22 y #10.
#10 está cerrado: su comentario final registra aprobación humana de la muestra
Ahora/Telemetría/Mandos y habilita #11–#16. Se aplican sus criterios de
2560×720 CSS, texto operativo 20–24 px, secundario 18 px y controles 48 px.

La implementación existente de #22 es adecuada; esta entrega solo documenta
la verificación, sin reescribir código ni añadir pruebas redundantes.
Se cargó la skill TDD; no apareció un defecto que requiriese otro ciclo
rojo/verde. La frontera sigue siendo la UI completa con las fixtures existentes.

| Criterio de #14 | Implementación y evidencia pertinente |
| --- | --- |
| Causas, nombres, cifras e incidentes panorámicos | `Combate.tsx` conserva los cuatro totales, autores/causas de pérdidas, naves perdidas/destruidas, causas de muerte de 2025, delitos e historial. `combate.css` dispone resumen superior, cuatro comparaciones y columna de incidentes; nombres ajustables, cifras y barras separadas. |
| Conservar información y contexto | Se mantienen los límites previos de diez delitos y cuarenta incidentes, fechas/horas y valores de comparación. El resumen indica «Desde que hay registro»: no se cambia su significado a estadísticas de una sola sesión. El contexto de sesión sigue en el marco común, sin duplicarlo dentro de Combate. |
| Desplazamiento independiente | Cada panel es desplazable y enfocable; el historial ocupa una columna independiente. La prueba llega al incidente 40 con End, comprueba que la geometría del resumen no cambia y que Estado permanece en pantalla. La matriz llega a las últimas causas, naves y delitos. |
| Tipografía, tacto y estados | Nombres, cifras de ranking e incidentes 20 px; etiquetas, fechas, horas y vacíos 18 px; totales 36 px. Reintento al menos 48×48 por CSS, altura comprobada y activación con `tap`. Carga pendiente → error 503 → reintento → vacío tienen cobertura existente. No existe filtro propio de Combate ni una operación de juego en esta vista de consulta. |
| Espera y colores | La espera de respuesta usa el estado de carga; el estado de conexión pertenece al marco compartido. La suite Edge comprueba espera del juego/sin conexión. Las clases semánticas favorables/desfavorables/neutras y los tokens verde/rojo se conservan; etiquetas y cifras explican las barras sin depender solo del color. Esta conservación se cotejó en código, no se presenta como una nueva aserción cromática. |
| Idioma, tema y Mandos | La matriz de Combate recorre EN/ES × RSI/Anvil y conserva la selección tras ir a Ahora y volver. Las pruebas compartidas navegan táctilmente por diez accesos. Las suites de Mandos verifican sus cinco modos, foco, envío simulado y mantener/liberar; no se confunde la consulta Combate con el modo de Mandos. |

## Comprobaciones ejecutadas

Dependencias instaladas localmente en raíz y cliente mediante `npm.cmd ci`.
El intento inicial con `npm ci` fue bloqueado por la política PowerShell de
`npm.ps1`; usar el ejecutable `.cmd` resolvió la invocación sin cambiar esa política.

```powershell
$env:CG_UI_PORT='4514'
npm.cmd --prefix client run test:ui -- combat-review.spec.ts edge.spec.ts mandos.spec.ts mandos-extra.spec.ts header-clock.spec.ts theme.spec.ts --workers=1 --output=C:/Users/Usuario/AppData/Local/Temp/opencode/edge-14-evidence
npm.cmd run typecheck
npm.cmd run build
```

- UI: **73/73 correctas**, Chromium, un worker, 2,2 minutos; incluye las seis
  pruebas de Combate. El argumento `edge.spec.ts` también seleccionó por
  coincidencia de nombre `contracts-edge.spec.ts` y `telemetry-edge.spec.ts`;
  las 73 corresponden a esa selección efectiva, no a la suite completa.
- Tipos (raíz y cliente): correctos.
- Build Vite: correcto, 1715 módulos transformados.
- La fixture de Combate incluye seis rankings de dieciséis entradas con nombres
  y causas largos, diez delitos y cuarenta incidentes de los tres tonos.
- Las seis pruebas de Combate cubren 2560×720, estrés 2048×576/1707×480 y
  composición no Edge 1280×960. Las capturas actuales se guardan en el directorio
  externo indicado; no se presentan como fotografías del dispositivo.

Antes del informe se incorporó mediante fast-forward el último tip de
`integration/edge-spec-5`, `742249420a87c7f9eca0f1f6a02193f5ba0d4f7f`.
Solo actualizó `docs/edge-10-validation.md` con la evidencia final humana;
no cambió código ni pruebas, por lo que no requirió repetir las comprobaciones.
La comprobación final incorporó además el tip
`69ab101591a5d602a316b29dbdf7ede4ac9add98` mediante merge `c31256d`;
solo añadió `docs/edge-11-completion.md`. `git diff --check` correcto.

## Alcance de la evidencia

La aprobación física de #10 corresponde exclusivamente a la muestra documentada
allí (aproximadamente 60–70 cm, escala/zoom 100%, DPR 1). Esta verificación de
Combate es automatizada y estática: no se realizó una nueva sesión física ni se
afirma comodidad táctil o lectura física específica de Combate. Los tamaños de
estrés no amplían el soporte certificado. Todas las acciones de prueba usan
datos/APIs simulados, sin una partida real.

No se ejecutó la suite completa del producto; los fallos históricos de Mapa
pertenecen a #16 y no se declaran resueltos aquí. El cierre del tracker y la
integración corresponden al coordinador.
