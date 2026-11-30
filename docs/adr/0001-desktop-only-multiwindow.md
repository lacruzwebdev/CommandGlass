# Aplicación de escritorio con varias ventanas

CommandGlass tiene como destino Windows con Electron, con la consola táctil en la Corsair Xeneon Edge y los ajustes disponibles en el monitor principal. No se exige acceso desde un navegador: se prioriza una única aplicación de escritorio sobre la compatibilidad con un producto web independiente.

Esta decisión conserva la presentación con React y la capacidad de varias ventanas. El transporte interno y la distribución del trabajo entre procesos se concretan en [ADR-0002](0002-isolated-worker-ipc.md).
