import { createLiveData } from './adapters/live.ts';
import { observeBalance } from './adapters/balance/observe.ts';
import { createPreferences } from './adapters/preferences.ts';
import { createHistory } from './adapters/history.ts';
import { desktopOperations } from './adapters/desktop-operations.ts';
import { APP_VERSION, backupsDir, DATA_DIR, dbPath, gameLogPath, loadConfig, SHARED_DIR } from './config.ts';
import { BindingsService } from './game/bindings.ts';
import { workerKeyboard } from './adapters/keyboard.ts';
import { Controls } from '../../modules/controls/index.ts';
import { getLang } from './i18n.ts';
import { WikiMissions } from './game/wiki.ts';
import { WikiCatalog } from './game/catalog.ts';
import { CommunityContracts } from './game/starstrings.ts';
import { GameStarmap } from './game/starmap.ts';
import { createMap } from './adapters/map.ts';
import { setupLog } from './log.ts';
import { loadGameNames } from './game/gamenames.ts';
import { setGameNames } from './parser/names.ts';
import { gameLanguageSignature, loadHudStrings } from './game/gamelang.ts';
import { HudTranslator, setHudTranslator } from './parser/hudlang.ts';
import { importBackups } from './ingest/importer.ts';
import { LiveTailer } from './ingest/tailer.ts';
import { Store } from './store/db.ts';
import { readUexToken } from './store/uexToken.ts';
import { UexMarket } from './game/uex.ts';
import { GameTelemetry } from './game/telemetry.ts';
import { startVkb } from './adapters/vkb.ts';
import { windowsHid } from './adapters/vkb-hid.ts';
import { GameBalance } from '../../modules/balance/index.ts';
import { sqliteBalance } from './adapters/balance/sqlite.ts';
import { Trade } from '../../modules/trade/index.ts';
import { tradeContext } from './adapters/trade/context.ts';
import { serveApplication, type ApplicationPort } from './adapters/application.ts';
import { serveLive } from './adapters/live-ipc.ts';
import { createShips } from './adapters/ships.ts';
import { Combat } from '../../modules/combat/index.ts';
import { sqliteCombat } from './adapters/combat/sqlite.ts';
import { combatPresentation } from './adapters/combat/presentation.ts';
import { createEconomyCapabilities } from './adapters/economy.ts';
import { sqliteArchive } from './adapters/archive.ts';
import { Contacts } from '../../modules/contacts/index.ts';
import { sqliteContacts } from './adapters/contacts/sqlite.ts';
import { createContracts } from './adapters/contracts.ts';

// Registro en data/logs/commandglass.log (va en el informe de diagnóstico).
setupLog(DATA_DIR);
// Dentro de la app de escritorio el servidor corre como proceso hijo de Electron: se le avisa al arrancar o al fallar.
const parent = (process as unknown as { parentPort?: ApplicationPort }).parentPort;
if (!parent) throw new Error('Desktop worker requires IPC');
// Un fallo antes de estar listo no se puede arreglar desde dentro: se avisa del motivo y se sale (ya está en el registro).
let started = false;
process.on('uncaughtException', (err) => {
  if (!started) parent?.postMessage({ type: 'error', code: 'STARTUP', detail: err.message });
  process.exit(1);
});
const config = loadConfig();
const store = new Store(dbPath());

console.log(`CommandGlass ${APP_VERSION} · mobiGlas para Star Citizen\n`);
console.log(`Carpeta del juego: ${config.gameDir}`);

// Nombres oficiales de los sitios (Baijini Point, Everus Harbor…) antes de procesar el historial.
try {
  const names = loadGameNames(config.gameDir, DATA_DIR);
  setGameNames(names.en);
} catch (err) {
  console.warn(`Nombres del juego: no disponibles (${(err as Error).message})`);
}

// Juego en otro idioma (traducción oficial o de la comunidad): sus avisos se reconocen igual.
let langSig = '';
function applyGameLanguage(): void {
  const sig = gameLanguageSignature(config.gameDir);
  if (sig === langSig) return;
  langSig = sig;
  try {
    const strings = loadHudStrings(config.gameDir, DATA_DIR);
    const t = strings ? new HudTranslator(strings) : null;
    setHudTranslator(t);
    console.log(t ? `Idioma del juego: ${t.lang} (${t.size} avisos traducibles)` : 'Idioma del juego: inglés');
  } catch (err) {
    setHudTranslator(null);
    console.warn(`Idioma del juego: no se pueden leer sus textos (${(err as Error).message})`);
  }
}
applyGameLanguage();

const imp = importBackups(store, backupsDir(config));
console.log(`Historial: ${imp.files} logs archivados (${imp.imported} nuevos, ${imp.events} eventos añadidos)`);

const tailer = new LiveTailer(store, gameLogPath(config));
// Cuando el juego se reinicia, el log anterior pasa a logbackups/: se completa lo que faltase.
tailer.on('session', () => {
  applyGameLanguage(); // por si ha cambiado el idioma o la traducción entre partidas
  setTimeout(() => importBackups(store, backupsDir(config)), 5_000);
});
tailer.start();

const bindings = new BindingsService(config.gameDir, DATA_DIR);
const keys = workerKeyboard(parent);
const controls = new Controls(bindings, keys, getLang);
try {
  const c = bindings.get();
  console.log(`Controles: ${c.maps.reduce((n, m) => n + m.actions.filter((a) => a.keys).length, 0)} acciones con tecla${c.userProfile ? ' (con tus cambios)' : ''}`);
} catch (err) {
  console.warn(`Controles: no disponibles (${(err as Error).message})`);
}

// Datos de misiones de la Star Citizen Wiki (facción, reputación, recompensa): se descargan en segundo plano.
const wiki = new WikiMissions(DATA_DIR);
wiki.list();
const catalog = new WikiCatalog(DATA_DIR);
// Datos de contratos extraídos del juego por la comunidad (StarStrings): reputación, naves, blueprints.
const community = new CommunityContracts(DATA_DIR, config.gameDir);
void community.refresh();
// Precios de mercancías de UEX: solo si el usuario ha puesto su token (se guarda en sus ajustes locales).
// Es uno para toda la app (LIVE, PTU…): ver store/uexToken.ts.
const uex = new UexMarket(DATA_DIR, () => readUexToken(store, SHARED_DIR));
// Starmap del juego (posiciones reales de cada parche), extraído por la Star Citizen Wiki.
const starmap = new GameStarmap(DATA_DIR);
void starmap.refresh();
// Un solo lector gRPC sirve a las ventanas y a los indicadores físicos.
const telemetry = new GameTelemetry();
console.log(`[VKB] HID worker pid=${process.pid} executable=${process.execPath}`);
const stopVkb = startVkb(telemetry, windowsHid);
const balance = new GameBalance(sqliteBalance(store), Date.now, config.gameDir);
const trade = new Trade({
  market: uex, balance, acquireBalance: () => telemetry.touch(),
  context: () => tradeContext(tailer, store),
  channel: (config.gameDir.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? 'LIVE').toUpperCase(),
});
const combat = new Combat(sqliteCombat(store), combatPresentation);
const ships = createShips(store, tailer, catalog);
const economyCapabilities = createEconomyCapabilities({ store, balance, telemetry, ships, uex, sharedDir: SHARED_DIR });
const archive = sqliteArchive(store, community, () => ships.resolver());
const contacts = new Contacts(sqliteContacts(store), () => tailer.status().sessionId);
const map = createMap(store, tailer, starmap);
const contracts = createContracts(store, wiki, community);
const live = createLiveData({ store, tailer, wiki, community, gameDir: config.gameDir });
const preferences = createPreferences(store, () => live.refresh());
const history = createHistory(store, () => tailer.status().sessionId);
const stopObserving = observeBalance(balance, telemetry, tailer);
const subscriptions = serveLive(parent, live);
const desktop = desktopOperations(() => ({ config, store, tailer, devices: subscriptions.devices(),
  sources: { wiki: wiki.info, community: community.info, starmap: starmap.info, uex: { configured: uex.configured } },
}), () => uex.configured);
serveApplication(parent, { balance, trade, telemetry, ...economyCapabilities, combat, ships, archive, map, contracts, contacts, desktop, history, preferences, controls });

started = true;
parent.postMessage({ type: 'ready' });

const shutdown = () => {
  stopVkb();
  stopObserving();
  subscriptions.dispose();
  live.dispose();
  tailer.stop();
  telemetry.stop();
  store.close();
  console.log(`[desktop] worker stopped pid=${process.pid}`);
  process.exit(0);
};
parent.on('message', ({ data }) => {
  if ((data as { type?: string } | null)?.type === 'worker:shutdown') shutdown();
});
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
