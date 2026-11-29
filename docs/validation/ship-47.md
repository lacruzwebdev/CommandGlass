# Ship #47

Base: `9f0641c` de `feat/mfd-redesign`.

- `ShipPages.tsx` contiene Configuration, Mining y Salvage, con inventario
  no urgente y acciones nativas del catálogo. Salvage pagina sus ajustes de
  separación; no hay activación de láser, fractura ni desintegración.
- Persistencia exclusiva `cg-ship-mfd-page`; Configuration inicial y fallback.
  Combat conserva `cg-mfd-page` y su navegación Energy/Configuration.
- Página y subpágina desmontan sus acciones y llaman `onContextChange`, que
  libera las acciones permanentes y cierra las tapas mediante el contrato de #44.
  El contador `context` también desmonta solo las acciones del MFD al paginar
  Flight; la página y subpágina seleccionadas se conservan.
- `ship-pages.css` usa el tema efectivo, texto 20–24/18 px y controles >=48 px.

Verificación HTTP simulada, puerto 4197: 12 escenarios propios aprobados
(inventario/envíos, persistencia, almacenamiento inválido/no disponible,
acciones mantenidas y pendientes, indisponibilidad, tacto, modos independientes,
etiquetas largas con feedback y geometría 2560×720 en español/inglés y
RSI/Anvil/Grey/Drake). También aprobados los 14 escenarios de `mfd.spec.ts`
y 13 de `mfd-config.spec.ts`, adaptados a la separación Ship/Combat.

`npm run typecheck` y `npm run build` aprobados. Validación integrada completa,
Auto y dispositivo físico corresponden al seguimiento #48.

Integración sobre #45 (`777959a`): actualizado el selector de Mining de Flight
al botón de la navegación `Ship MFD pages`, conservando la comprobación de
liberación y añadiendo que Mining sigue seleccionada al cambiar Flight.
En el puerto 4198 pasan los 42 escenarios conjuntos: 3 de Flight, 12 de páginas,
14 de MFD y 13 de configuración legacy. Verificada la cancelación compartida
en ambos sentidos sin reiniciar selección; Salvage conserva también su subpágina.
`npm.cmd run typecheck` y `npm.cmd run build` aprobados tras el merge.
