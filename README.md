Fork para uso personal. Proyecto original: [CommandGlass](https://github.com/robertogeek/CommandGlass).

### VKB Gladiator EVO L SEM con HidHide

Abre la distribución instalada de CommandGlass. En sus ajustes, abre la carpeta de datos y consulta `logs/commandglass.log`. Busca la última línea `[VKB] HID worker`: el valor completo de `executable=` es la ruta del ejecutable que accede al joystick. Añade ese `.exe` a **Applications** en HidHide Configuration Client (lista de aplicaciones permitidas). El PID de la misma línea permite contrastar la ruta en el Administrador de tareas. Si cambia la ruta tras actualizar, actualiza también la entrada de HidHide.

Las pruebas automáticas simulan el transporte HID y comprueban el destino, contenido y orden de los informes. Queda pendiente verificar con la distribución instalada y el joystick físico: detección con HidHide, ubicación, colores y parpadeos de FLAPS, B1–B3 y RGB, recuperación al reconectar y apagado al elegir **Salir** en la bandeja. Cerrar una ventana mantiene CommandGlass en ejecución.
