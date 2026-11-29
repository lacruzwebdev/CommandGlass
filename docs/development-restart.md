# Reiniciar la aplicación de desarrollo

Desde el worktree que quieras probar:

```powershell
npm.cmd run desktop:restart
```

También admite otro worktree y un diagnóstico sin detener ni compilar:

```powershell
npm.cmd run desktop:restart -- "C:\ruta\al\worktree"
npm.cmd run desktop:restart -- --check
```

Requiere Windows, Node y Git, y dependencias instaladas en el destino.
`--check` comprueba las dependencias de raíz/cliente y las carpetas de datos
del canal seleccionado, resuelve junctions y falla si faltan o están rotas.
Instala dependencias con `npm ci` y `npm ci --prefix client`.
Un worktree nuevo requiere elegir explícitamente sus datos; el diagnóstico
no crea ni comparte carpetas automáticamente.
El comando resuelve la rama, commit y datos; compila antes de cerrar la instancia
anterior, prepara Electron si falta, identifica las instancias de desarrollo de
CommandGlass y reinicia desde el destino elegido. Comprueba que el HTML servido
coincida con su build. Si el puerto sigue ocupado, falla sin arrancar otra instancia.

Los datos no se copian ni se redirigen: cada worktree utiliza su `data` existente
(incluidas junctions), las carpetas por canal y la configuración habitual de
pantallas en AppData. Revisa las rutas mostradas con `--check` antes de cambiar
de worktree. Las instalaciones empaquetadas no se cierran mediante este comando.

La salida identifica cambios locales además del commit. Los registros de arranque
quedan en `desktop/logs/restart.stdout.log` y `restart.stderr.log`.
La compilación se guarda en `desktop/logs/restart.build.log`: un arranque
correcto muestra solo el resumen; un fallo muestra las últimas líneas y
la ruta del log completo.

## Comprobaciones continuas

El workflow `Checks` ejecuta tipos, pruebas de servidor, build de escritorio y
Playwright en Windows para pushes a ramas y pull requests. Ante un fallo conserva
el informe, capturas y trazas de Playwright durante 14 días. Los workflows de
publicación mantienen sus comprobaciones existentes.
