import type { GameBalance } from '../../../modules/balance/index.ts';
import type { Trade, TradeRequest } from '../../../modules/trade/index.ts';
import { validTradeRequest, type ApplicationResult } from '../../../shared/application-ipc.ts';
import { tx } from '../i18n.ts';
import type { Archive } from '../../../modules/archive/index.ts';
import { validArchiveSession, validArchiveYear } from '../../../shared/archive-ipc.ts';
import type { Contacts } from '../../../modules/contacts/index.ts';
import { contactOperation } from './contacts/application.ts';

export interface ApplicationDependencies {
  balance: GameBalance;
  trade: Trade;
  telemetry: { touch(): void };
  archive?: Archive;
  contacts?: Contacts;
}
/** Transport envelope only. All application rules and state belong to the supplied modules. */
export function applicationOperations({ balance, trade, telemetry, archive }: ApplicationDependencies) {
  return {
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
  port.on('message', async ({ data }) => {
    const m = data as { type?: string; id?: number; operation?: string; request?: unknown };
    if (m?.type !== 'application:request' || !Number.isSafeInteger(m.id)) return;
    let result: ApplicationResult;
    try {
      if (m.operation === 'balance') result = operations.balance();
      else if (m.operation === 'trade' && validTradeRequest(m.request)) result = await operations.trade(m.request ?? {});
      else if (m.operation === 'archiveHistory' && m.request === undefined) result = operations.archiveHistory();
      else if (m.operation === 'archiveSummary' && validArchiveSession(m.request)) result = operations.archiveSummary(m.request);
      else if (m.operation === 'archiveYear' && validArchiveYear(m.request)) result = await operations.archiveYear(m.request);
      else if (deps.contacts && ['contacts', 'contact', 'contactNote'].includes(m.operation ?? '')) result = contactOperation(deps.contacts, m.operation!, m.request);
      else result = { status: 400, body: { error: 'Invalid application request' } };
    } catch {
      result = { status: 500, body: { error: tx('Error interno', 'Internal error') } };
    }
    port.postMessage({ type: 'application:result', id: m.id, result });
  });
}
