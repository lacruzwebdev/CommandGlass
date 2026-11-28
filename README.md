# CommandGlass

Tu mobiGlas inteligente para Star Citizen. Lee el `Game.log` del juego en tiempo real (solo lectura: no toca la memoria ni los ficheros del juego), guarda todo tu historial en una base de datos local y lo muestra en las pantallas del mismo PC. Pensado para un monitor secundario y, especialmente, una **Corsair Xeneon Edge de 2560×720 con controles táctiles**.

```
Game.log ──► lector en vivo ──┐
logbackups/*.log ► importador ┴► parser (reglas) ► SQLite ► servidor local ► pantallas del PC
```

## Instalarlo

1. Descarga `commandglass_v.X.Y.Z_b.exe` y ábrelo. Si Windows muestra «Windows protegió su PC», pulsa **Más información → Ejecutar de todas formas** (pasa mientras el instalador no esté firmado).
2. Se instala en `C:\Program Files\CommandGlass`. Una página del instalador detecta dónde está Star Citizen: lo busca en el registro del lanzador de RSI y en las rutas habituales, y si no lo encuentra te pide la carpeta.
3. Al terminar, CommandGlass se abre solo (también está en el menú Inicio y en el escritorio) con la **configuración inicial**: confirma la carpeta de Star Citizen y pega tu **token de UEX**. Es obligatorio y gratis: entra en [uexcorp.space/api/apps](https://uexcorp.space/api/apps) con tu cuenta y copia tu **Bearer Token** (no hace falta crear ninguna aplicación; el token no cambia). CommandGlass lo comprueba con UEX y lo guarda solo en tu PC.
4. En **Pantallas de este PC**, selecciona el monitor secundario o la Corsair Xeneon Edge. Los paneles se abren a pantalla completa. También puedes abrirlos en el navegador del mismo PC.

Cerrar la ventana no apaga CommandGlass: sigue en la bandeja del sistema, junto al reloj, mientras juegas. Para tenerlo en la barra de tareas: clic derecho en su icono → **Anclar a la barra de tareas** (Windows no deja que un instalador lo haga por ti).

El servidor escucha únicamente en `127.0.0.1`: no acepta conexiones desde otros equipos ni necesita abrir puertos en el firewall. El instalador elimina la regla de firewall de versiones anteriores.

Tus datos (historial y notas) se guardan en `%APPDATA%\CommandGlass\data` y se conservan al desinstalar o actualizar.

## Construir el instalador

```powershell
npm run dist:win   # release\commandglass_v.<versión>.exe
```

- La versión sale de `version` en `package.json`: `0.1.0-beta` → `commandglass_v.0.1.0_b.exe`.
- En GitHub, el flujo **Instalador de Windows** (`.github/workflows/windows-installer.yml`) hace lo mismo en `windows-latest`. Se lanza a mano desde Actions o al subir una etiqueta `v*`. El `.exe` queda en los artefactos de la ejecución; con etiqueta, también en una Release.
- **Firma**: sale sin firmar mientras el repositorio no tenga secretos de firma. Se activa sola con un certificado `.pfx` (`WIN_CSC_LINK` en base64 + `WIN_CSC_KEY_PASSWORD`) o con Azure Artifact Signing (`AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_SIGNING_ENDPOINT`, `AZURE_SIGNING_ACCOUNT`, `AZURE_SIGNING_PROFILE`, `AZURE_SIGNING_PUBLISHER`). Smart App Control solo acepta certificados de autoridades de confianza o Artifact Signing, no autofirmados.
- **Microsoft Store**: `npm run dist:store` genera `release\commandglass_v.<versión>.appx`, o lo hace el flujo **Microsoft Store** en Actions. La Store lo firma al publicarlo. Paso a paso, identidad del producto y audiencia privada: [docs/microsoft-store.md](docs/microsoft-store.md).
- La app de escritorio es Electron (`desktop/`): arranca el servidor local como proceso hijo, muestra `/escritorio` (pantallas, ajustes y estado) y vive en la bandeja.

## Desarrollo

Se puede desarrollar en **Windows y Linux**. **Windows es la plataforma de ejecución
y de pruebas de la aplicación de escritorio**, incluidas las integraciones con el
juego y los monitores táctiles.

Requisitos: Git y Node.js 24 o superior; se recomienda **Node.js 26**, como en CI.
En Windows se pueden instalar desde PowerShell:

```powershell
winget install --id Git.Git --exact --source winget
winget install --id OpenJS.NodeJS --version 26.12.1 --exact --source winget
```

Después de instalarlos, abre una terminal nueva para actualizar el `PATH`.
En Linux, instala Node.js 26 y Git con el gestor de tu entorno.
Desde la raíz del repositorio, instala las versiones de los archivos de bloqueo:

```powershell
npm ci
npm ci --prefix client
npm run build
npm start
```

Como alternativa para una instalación rápida:

```powershell
npm run setup     # instala dependencias y compila la interfaz
npm start         # arranca el servidor (o doble clic en "CommandGlass.cmd")
```

Al arrancar, importa los logs archivados de `logbackups/` y empieza a vigilar `Game.log`.

### Verificar el entorno

```powershell
npm test
npm run typecheck
npm run build
npm --prefix client exec -- playwright install chromium
npm --prefix client run test:ui
```

Las pruebas UI arrancan su propio servidor Vite en `127.0.0.1:4173`.
Para desarrollar la interfaz con el servidor real, mantén `npm start` en una
terminal y ejecuta `npm run dev:client` en otra.

En Windows, comprueba también el arranque nativo y la generación del instalador:

```powershell
npm run desktop
# Sal de la aplicación desde la bandeja antes de continuar.
npm run dist:win
```

`npm run desktop` instala el ejecutable de Electron si falta (Electron 45 ofrece
el comando `install-electron` separado de la instalación del paquete npm).

La comprobación con Star Citizen, Mandos y pantallas táctiles requiere el juego y
el hardware correspondiente; las pruebas UI no sustituyen esa validación.

### Pantallas locales y Corsair Xeneon Edge

1. Conecta la pantalla a Windows como monitor extendido.
2. En la ventana de CommandGlass o en el menú de la bandeja, selecciona **Pantallas táctiles de este PC (experimental)**.
3. Elige la pantalla: se admiten hasta dos paneles a pantalla completa y se recuerda la sección abierta.

Los toques en las ventanas nativas mantienen el juego en primer plano para que funcione Mandos. Para escribir texto se toma el foco temporalmente. Con el ratón, si el juego pierde el foco, Mandos no envía teclas. La interfaz reduce cabecera y controles en pantallas de poca altura, incluida la Xeneon Edge.

En desarrollo, abre `http://localhost:8777/` para los paneles o `http://localhost:8777/escritorio` para el estado. La selección nativa de monitores requiere Electron (`npm run desktop`).

Para reiniciar la versión del worktree y comprobar el build servido, usa `npm run desktop:restart`. Consulta [reinicio y comprobaciones de desarrollo](docs/development-restart.md).

## Secciones

| Sección | Qué muestra | De dónde sale |
|---|---|---|
| **Ahora** | Ubicación, jurisdicción, nave, contratos, heridas y nivel de cama médica que necesitas, sesión | Registro del juego |
| **Mandos** | Botonera que pulsa las teclas del juego y chuleta de controles | `Data.p4k` + tu `actionmaps.xml` |
| **Bitácora** | Todo lo que ha pasado, por días, con filtros | Registro del juego |
| **Contactos** | Con quién juegas, quién te elimina, notas y marcas | Registro del juego |
| **Hangar** | Tu equipo personal, tus naves, ficha de cada nave y qué componentes montar | Registro + [api.star-citizen.wiki](https://api.star-citizen.wiki) (precios de UEX a través de la wiki) |
| **Contratos** | Briefing de lo que tienes en curso, estadísticas por tipo y facción, historial | Registro + api.star-citizen.wiki |
| **Combate** | Quién te destruye la nave y por qué, lo que más derribas, muertes, delitos (CrimeStat) e historial de combate | Registro del juego |
| **Comercio** | Precios de mercancías donde estás, mejores rutas para tu nave, dónde comprar o vender cada mercancía, Balance, en qué gastas, compras, recompensas y refinería | [UEX](https://uexcorp.space) (con tu token) + registro + telemetría local del juego para Balance |
| **Mapa** | Esquema orbital por sistema con tus sitios, tu última ruta y los saltos entre sistemas | Registro del juego |
| **Archivo** | Resumen de tu año y todas tus sesiones | Registro del juego |

**Avisos en los paneles:** espacio sin ley, heridas, incapacitación, nave perdida u objetivo destruido, delitos, refinería lista, blueprints conseguidas, contratos fallidos, fin de sesión y cualquier jugador que hayas marcado como **hostil** en Contactos. El sonido se activa con la campana (abajo a la izquierda).

**LIVE y PTU:** si tienes las dos versiones instaladas, la ventana del PC deja elegir cuál vigilar. Cada una tiene su propio historial.

**Balance:** Comercio y Telemetría muestran el último saldo comunicado por la API local del juego, con fecha y estado. Abrir cualquiera de las dos vistas mantiene la lectura activa. No hay edición manual ni estimación a partir de compras o recompensas; el historial sigue disponible por separado. Sin lecturas aparece «No disponible». El último importe y su fecha sobreviven al reinicio, pero quedan desactualizados hasta recibir una lectura nueva.

Una desconexión, un fotograma sin saldo válido o más de tres segundos sin una lectura válida dejan el Balance desactualizado. «Con mi cartera» exige un Balance actualizado: cero significa cero presupuesto; al cambiar el importe o perder vigencia se retiran las rutas anteriores y se actualizan las recomendaciones. Un cambio detectado de jugador o entorno descarta el saldo anterior. La telemetría no identifica al jugador: si las señales disponibles no detectan un cambio, el dato representa solo la última lectura del juego, no un saldo autenticado de cuenta.

Lo que el registro **no** incluye y por eso es estimado o falta: la reputación con cada facción (se estima con lo que da cada contrato según la wiki), tu posición exacta en el mapa y los componentes que hayas cambiado en tus naves. El saldo de aUEC tampoco está en el registro; Balance procede exclusivamente de la telemetría.

Los datos de la wiki se descargan en segundo plano y se guardan en `data/game/` (misiones: renovación semanal; fichas de naves y componentes: 7 días). La wiki pide que se la cite: la interfaz lo hace junto a esos datos.

**Datos de contratos de la comunidad:** la reputación, el cooldown, las naves que esperar y las blueprints posibles de cada contrato salen de [StarStrings](https://github.com/MrKraken/StarStrings) (MrKraken), que los extrae de los ficheros del juego en cada build y publica `src/For_Tool_Creators/contracts.ini` para otras herramientas (rama `master` para LIVE y `sc-ptu` para PTU). Se casa con el registro por el *debug name* del contrato. Se descarga una vez al día a `data/game/community/`.

**Mercado (UEX):** los precios de mercancías salen de la API 2.0 de [UEX](https://uexcorp.space), que reportan los propios jugadores. Cada uno pone su token, gratuito: el **Bearer Token** de [uexcorp.space/api/apps](https://uexcorp.space/api/apps). Se pide en la configuración inicial del PC; se puede cambiar por otro desde Comercio, pero no quitar. Se guarda solo en el PC (`uex-token.json`, uno para LIVE, PTU y las demás versiones del juego; también en los ajustes de cada historial) y nunca vuelve a la interfaz. Terminales, mercancías y naves se descargan una vez al día; los precios, cada 20 minutos, en `data/game/uex/`. Las rutas son dentro del mismo sistema y no tienen en cuenta la distancia. La carga de tu nave sale de UEX; si no la conoce, la indicas tú.

**Nombres:** los sitios, naves, objetos y acciones usan su nombre oficial, sacado de la traducción del propio juego (`global.ini` de `Data.p4k`). Los nombres propios nunca se traducen. El selector EN/ES de la barra superior elige el idioma de los términos del juego (EN por defecto).

## Mandos (botonera)

La sección **Mandos** convierte tu pantalla táctil en una botonera: cada botón pulsa en el PC la tecla de una acción del juego (tren de aterrizaje, pedir aterrizaje, faros, señuelos…). Incluye los modos Nave, Combate, Minería, Chatarreo y Social, y una **chuleta** con buscador. Los controles exclusivos de A pie no aparecen.

- Las teclas por defecto se leen de `Data.p4k` (`Libs/Config/defaultProfile.xml`) junto con los textos oficiales en español. Tus cambios se leen de `user/client/0/Profiles/default/actionmaps.xml`. Los ficheros del juego **solo se leen**. Lo extraído se copia en `data/game/` y se vuelve a extraer cuando un parche cambia `Data.p4k`.
- Las teclas se envían por código físico (`SendInput`), así que da igual la distribución del teclado.
- Solo se envía si **Star Citizen está en primer plano** en el PC; si no, la botonera avisa y no pulsa nada.
- Un toque es una acción: no hay macros ni secuencias automáticas. Autodestrucción, eyectar, salida de emergencia y reaparecer piden un segundo toque para confirmar.
- Si ejecutas Star Citizen como administrador, Windows bloquea las pulsaciones que llegan de otro programa: arranca CommandGlass también como administrador, o el juego sin esos permisos.

## Configuración

`data/config.json` se crea solo la primera vez:

- `gameDir`: carpeta `LIVE` (o `PTU`) de Star Citizen. También se puede pasar con la variable `SC_GAME_DIR`.
- `port`: puerto del servidor (8777 por defecto).

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor + lector en vivo |
| `npm run import` | Importa o completa el historial de `logbackups/` |
| `npm run stats` | Resumen de la base de datos (para comprobar el parser) |
| `npm test` | Pruebas del parser con líneas reales del log |
| `npm run typecheck` | Comprobación de tipos de servidor y cliente |
| `npm run dev:client` | Interfaz en modo desarrollo (Vite en el puerto 5173, con el servidor arrancado) |

## Cómo está hecho

- `server/src/parser/`: trocea cada línea del log y la convierte en eventos con reglas por etiqueta (`rules.ts`). Cuando CIG cambie un formato, se añade una variante nueva para que el historial antiguo siga leyéndose. Si cambian las reglas, sube `PARSER_VERSION` en `config.ts` y el historial se vuelve a procesar entero.
- `server/src/state/reducer.ts`: estado en vivo (ubicación, jurisdicción, nave, contratos, estadísticas de sesión).
- `server/src/ingest/`: importador de backups y lector en vivo. Ambos retoman por offset en bytes, porque el `Game.log` y su copia en `logbackups/` comparten la misma clave de sesión.
- `server/src/api/server.ts`: HTTP + Server-Sent Events, sin frameworks, accesible únicamente desde el mismo PC. Valida que el destino HTTP sea local.
- `client/`: React + Vite. Secciones en `client/src/views/`.

## Qué registra hoy el log (builds de 2026)

Sí: shard, ubicación, jurisdicciones y zonas, saltos cuánticos, nave en la que vas (canal de comunicaciones), naves destruidas con autor y motivo, contratos y objetivos, recompensas, compras, heridas y cama médica, delitos, grupo y tripulación, muertes propias.

No: kills a pie y saldo de aUEC (CIG los quitó del log a finales de 2025). Los `<Actor Death>` de 2025 se siguen importando del historial.
