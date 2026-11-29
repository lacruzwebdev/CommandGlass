# Issue tracker: GitHub

Las incidencias y especificaciones viven en GitHub Issues de
`lacruzwebdev/CommandGlass`. Usa `npm run github -- <comando>` desde
el repositorio. El wrapper fija el fork y rechaza destinos alternativos,
independientemente del remoto o del predeterminado de `gh`.
Operar en upstream requiere autorización expresa del usuario para esa operación.
Para proteger también los pushes locales, ejecuta `npm run hooks:install`.
Instala el hook versionado en el directorio Git compartido para que proteja
todos los worktrees. Se detiene si encuentra un hook diferente; integra su
comportamiento antes de reemplazarlo.

## Operaciones
- Publicar: `npm run github -- issue create --title "..." --body "..."`
- Consultar: `npm run github -- issue view <n> --json number,title,body,labels,comments`
- Listar: `npm run github -- issue list --state open`; filtra con `--label`.
- Comentar: `npm run github -- issue comment <n> --body "..."`
- Etiquetar: `npm run github -- issue edit <n> --add-label "..." --remove-label "..."`
- Cerrar: publica primero la explicación como comentario y después
  ejecuta `npm run github -- issue close <n>`. Requiere Checks verde en HEAD;
  consulta `docs/agents/validation.md`.

Antes de crear la primera incidencia de una sesión, comprueba con
`npm run github -- repo view --json nameWithOwner` que el destino sea
`lacruzwebdev/CommandGlass`. Si difiere, consulta al usuario.

## Relaciones
El wrapper permite `api repos/lacruzwebdev/CommandGlass/...` para lecturas
y POST de subincidencias. Los cierres pasan por `issue close` y su control de CI.
Usa subincidencias y dependencias nativas cuando estén disponibles
en GitHub y en la versión instalada de `gh`; consulta su ayuda.
Como alternativa, incluye `Part of #<padre>` y
`Blocked by: #<n>, #<n>` al inicio del cuerpo.
Una incidencia queda desbloqueada cuando todos sus bloqueadores están cerrados.

## Pull requests as a triage surface
**PRs as a request surface: no.**
