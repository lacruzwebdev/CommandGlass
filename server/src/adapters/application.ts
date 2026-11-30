import type { GameBalance } from '../../../modules/balance/index.ts';
import type { Combat } from '../../../modules/combat/index.ts';
import type { Trade, TradeRequest } from '../../../modules/trade/index.ts';
import { validControlRequest, validTradeRequest, validCommodityId, validMarketToken, type ApplicationResult } from '../../../shared/application-ipc.ts';
import { economyOperations, type EconomyCapabilities } from './economy.ts';
import { sendControl } from './controls.ts';
import { tx } from '../i18n.ts';
import type { Ships } from '../../../modules/ships/index.ts';
import { shipOperation } from './ships-ipc.ts';
import type { Archive } from '../../../modules/archive/index.ts';
import { validArchiveSession, validArchiveYear } from '../../../shared/archive-ipc.ts';
import type { DesktopOperations } from './desktop-operations.ts';
import { validDiagnosticsOptions } from '../../../shared/diagnostics-ipc.ts';
import type { Contacts } from '../../../modules/contacts/index.ts';
import { contactOperation } from './contacts/application.ts';
import type { GameTelemetry } from '../game/telemetry.ts';
import { telemetryRead } from './telemetry.ts';
import type { Controls } from '../../../modules/controls/index.ts';
import { validPreferenceChange, type Preferences } from '../../../modules/preferences/index.ts';
import type { History } from '../../../modules/history/index.ts';
import { historyOperation } from './history-application.ts';
import { contractsOperation, type ContractsApplication } from './contracts.ts';
import type { MapApplication } from '../../../modules/map/index.ts';

export interface ApplicationDependencies extends Partial<EconomyCapabilities> {
  preferences?: Preferences;
  combat: Combat;
  balance: GameBalance;
  trade: Trade;
  ships: Ships;
  archive?: Archive;
  desktop?: DesktopOperations;
  contacts?: Contacts;
  controls?: Controls;
  history?: History;
  contracts?: ContractsApplication;
  map?: MapApplication;
  telemetry: Pick<GameTelemetry, 'touch' | 'snapshot' | 'debug'>;
}
/** Transport envelope only. All application rules and state belong to the supplied modules. */
export function applicationOperations({ balance, trade, telemetry, combat, archive }: ApplicationDependencies) {
  return {
    telemetry(debug = false): ApplicationResult {
      return { status: 200, body: { ...telemetryRead(telemetry, debug), balance: balance.snapshot() } };
    },
    combat(): ApplicationResult {
      return { status: 200, body: combat.read() };
    },
    archiveHistory(): ApplicationResult {
      return { status: 200, body: archive!.history() };
    },
    archiveSummary(id: number | 'last'): ApplicationResult {
      const body = archive!.summary(id);
      return body ? { status: 200, body } : { status: 404, body: { error: tx('No encuentro esa sesión', 'Session not found') } };
    },
    async archiveYear(year: number): Promise<ApplicationResult> {
      return { status: 200, body: await archive!.year(year) };
    },
    balance(): ApplicationResult {
      telemetry.touch();
      return { status: 200, body: balance.snapshot() };
    },
    async trade(request: TradeRequest): Promise<ApplicationResult> {
      const result = await trade.calculate(request);
      return 'code' in result
        ? { status: 409, body: { ...result, error: tx('Se necesita un Balance actualizado para calcular con mi cartera.', 'A fresh Balance is required for wallet-funded routes.') } }
        : { status: 200, body: result };
    },
  };
}

export interface ApplicationPort {
  on(event: 'message', listener: (event: { data: unknown }) => void): unknown;
  postMessage(message: unknown): void;
}

/** Worker-side allowlist; malformed requests cannot select arbitrary methods. */
export function serveApplication(port: ApplicationPort, deps: ApplicationDependencies) {
  const operations = applicationOperations(deps);
  const economy = deps.economy && deps.marketDetails ? economyOperations({ economy: deps.economy, marketDetails: deps.marketDetails }) : null;
  port.on('message', async ({ data }) => {
    const m = data as { type?: string; id?: number; operation?: string; request?: unknown };
    if (m?.type !== 'application:request' || !Number.isSafeInteger(m.id)) return;
    let result: ApplicationResult;
    try {
      if (m.operation === 'balance') result = operations.balance();
      else if (deps.controls && m.operation === 'controlSend' && validControlRequest(m.request)) result = await sendControl(deps.controls, m.request);
      else if (deps.controls && m.request === undefined && m.operation === 'controlCatalog') result = { status: 200, body: deps.controls.catalog() };
      else if (deps.controls && m.request === undefined && m.operation === 'controlFocus') result = { status: 200, body: await deps.controls.focus() };
      else if (m.operation === 'preferences' && deps.preferences && m.request === undefined)
        result = { status: 200, body: deps.preferences.read() };
      else if (m.operation === 'updatePreferences' && deps.preferences && validPreferenceChange(m.request))
        result = { status: 200, body: deps.preferences.update(m.request) };
      else if (deps.history && (m.operation === 'historySessions' || m.operation === 'historyOverview' || m.operation === 'historyEvents')) result = historyOperation(deps.history, m.operation, m.request);
      else if (m.operation === 'map' && m.request === undefined && deps.map) result = { status: 200, body: deps.map.read() };
      else if (m.operation === 'telemetry' || m.operation === 'telemetryDebug') result = operations.telemetry(m.operation === 'telemetryDebug');
      else if (m.operation === 'combat' && m.request === undefined) result = operations.combat();
      else if (m.operation === 'trade' && validTradeRequest(m.request)) result = await operations.trade(m.request ?? {});
      else if (['ships', 'shipDetail', 'shipNames', 'catalogItemName'].includes(m.operation ?? '')) result = await shipOperation(m.operation!, m.request, deps.ships);
      else if (m.operation === 'economy' && economy) result = await economy.economy();
      else if (m.operation === 'commodity' && economy && validCommodityId(m.request)) result = await economy.commodity(m.request);
      else if (m.operation === 'marketToken' && economy && validMarketToken(m.request)) result = await economy.marketToken(m.request);
      else if (m.operation === 'archiveHistory' && m.request === undefined) result = operations.archiveHistory();
      else if (m.operation === 'archiveSummary' && validArchiveSession(m.request)) result = operations.archiveSummary(m.request);
      else if (m.operation === 'archiveYear' && validArchiveYear(m.request)) result = await operations.archiveYear(m.request);
      else if (m.operation === 'desktopInfo' && deps.desktop) result = { status: 200, body: deps.desktop.info() };
      else if (m.operation === 'clientReport' && deps.desktop) result = deps.desktop.report(m.request);
      else if (m.operation === 'diagnostics' && deps.desktop && validDiagnosticsOptions(m.request))
        result = { status: 200, body: deps.desktop.diagnostics(m.request) };
      else if (deps.contacts && ['contacts', 'contact', 'contactNote'].includes(m.operation ?? '')) result = contactOperation(deps.contacts, m.operation!, m.request);
      else if (deps.contracts && ['contracts', 'contract', 'blueprints'].includes(m.operation ?? '')) result = contractsOperation(deps.contracts, m.operation!, m.request);
      else result = { status: 400, body: { error: 'Invalid application request' } };
    } catch {
      result = { status: 500, body: { error: tx('Error interno', 'Internal error') } };
    }
    port.postMessage({ type: 'application:result', id: m.id, result });
  });
}
