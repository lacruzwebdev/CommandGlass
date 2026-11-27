# Issue tracker: GitHub

Las incidencias y especificaciones viven en GitHub Issues de
`lacruzwebdev/CommandGlass`. Usa `gh` desde el repositorio.

## Operaciones
- Publicar: `gh issue create --title "..." --body "..."`
- Consultar: `gh issue view <n> --json number,title,body,labels,comments`
- Listar: `gh issue list --state open`; filtra con `--label`.
- Comentar: `gh issue comment <n> --body "..."`
- Etiquetar: `gh issue edit <n> --add-label "..." --remove-label "..."`
- Cerrar: publica primero la explicación como comentario y después
  ejecuta `gh issue close <n>`.

Antes de crear la primera incidencia de una sesión, comprueba con
`gh repo view --json nameWithOwner` que el destino sea
`lacruzwebdev/CommandGlass`. Si difiere, consulta al usuario.

## Relaciones
Usa subincidencias y dependencias nativas cuando estén disponibles
en GitHub y en la versión instalada de `gh`; consulta su ayuda.
Como alternativa, incluye `Part of #<padre>` y
`Blocked by: #<n>, #<n>` al inicio del cuerpo.
Una incidencia queda desbloqueada cuando todos sus bloqueadores están cerrados.

## Pull requests as a triage surface
**PRs as a request surface: no.**
