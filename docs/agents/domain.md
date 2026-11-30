# Domain docs

## Lectura previa

Para la migración de escritorio, la [especificación canónica #51](https://github.com/lacruzwebdev/CommandGlass/issues/51)
y los ADR de [ventanas](../adr/0001-desktop-only-multiwindow.md) y
[proceso aislado](../adr/0002-isolated-worker-ipc.md) se pueden consultar desde cualquier worktree.
Antes de explorar el código, lee `GLOSSARY.md` en la raíz y los
ADRs de `docs/adr/` relacionados con el área de trabajo.

Si faltan, continúa silenciosamente. La skill `domain-modeling`
los crea cuando se concretan términos o decisiones.

## Estructura
Contexto único (single-context):
- `GLOSSARY.md`: vocabulario compartido.
- `docs/adr/`: decisiones de arquitectura.

## Vocabulario
Usa los términos del glosario en incidencias, propuestas y pruebas.
Si falta un concepto necesario, reconsidera el término o señala
la laguna para `domain-modeling`.

## Conflictos
Si una propuesta contradice un ADR, identifica explícitamente
el ADR y explica por qué conviene reconsiderarlo.
