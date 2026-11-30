# Proceso de trabajo aislado con comunicación IPC

CommandGlass conserva React para presentación, Electron para ventanas e integración con Windows, y un proceso de trabajo separado para los módulos de aplicación, persistencia e integración con el juego. La importación de logs y SQLite realizan trabajo síncrono; mantener ese trabajo fuera del proceso principal evita bloquear la gestión de ventanas y permite recuperar el proceso de trabajo de forma independiente.

La comunicación interna de producción usará IPC mediante adapters y un preload restringido; las ventanas cargarán recursos empaquetados sin depender del servidor HTTP local. Los módulos de aplicación permanecerán independientes de Electron. Se acepta el coste de coordinar solicitudes, suscripciones y recuperación entre procesos a cambio del aislamiento y del destino exclusivamente de escritorio.

La migración será gradual: HTTP/SSE e IPC podrán coexistir temporalmente delegando en los mismos módulos, sin duplicar reglas. HTTP se retirará de producción cuando ventanas, eventos, diagnósticos y sus pruebas funcionen mediante IPC.

El proceso de trabajo posee el estado compartido, incluidas las lecturas del juego, Balance y preferencias persistidas. Cada ventana conserva su estado de presentación, como la Página del MFD seleccionada. Una entrada enviada no altera artificialmente el estado observado del juego.

Después de reiniciar el proceso de trabajo, las ventanas recuperan una lectura inicial y restablecen sus suscripciones. Las acciones no se reenvían automáticamente: si se pierde su confirmación, el resultado queda indeterminado. La liberación de teclas mantenidas forma parte del ciclo de desconexión; su mecanismo concreto se definirá durante el diseño de Controles.
