# Referencia visual del MFD

La imagen original se recibió en la conversación, pero aún no existe una copia
de sus bytes en el repositorio. Se ha solicitado el archivo al usuario.
Las capturas de `docs/evidence/mfd-37/` muestran la implementación, no son
la referencia original.

Cuando esté disponible:

```powershell
node scripts/register-reference.mjs mfd-37 "C:\ruta\original.png"
```

El comando conserva la imagen y su SHA-256 en `reference.json`. Comparte esa
ruta con cada implementador y revisor. Hasta entonces, la comparación realizada
en la sesión principal queda registrada en `docs/validation/mfd-37.md`; no
equivale a disponer del original en una sesión nueva.
