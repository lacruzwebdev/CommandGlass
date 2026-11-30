import type { GameBalance } from '../../../modules/balance/index.ts';
import type { Trade, TradeRequest } from '../../../modules/trade/index.ts';
import { validControlRequest, validTradeRequest, type ApplicationResult } from '../../../shared/application-ipc.ts';
import { sendControl } from './controls.ts';
import { tx } from '../i18n.ts';
import type { Contacts } from '../../../modules/contacts/index.ts';
import { contactOperation } from './contacts/application.ts';
import type { GameTelemetry } from '../game/telemetry.ts';
import { telemetryRead } from './telemetry.ts';
import type { Controls } from '../../../modules/controls/index.ts';

export interface ApplicationDependencies {
  balance: GameBalance;
  trade: Trade;
  contacts?: Contacts;
  controls?: Controls;
  telemetry: Pick<GameTelemetry, 'touch' | 'snapshot' | 'debug'>;
}
/** Transport envelope only. All application rules and state belong to the supplied modules. */
export function applicationOperations({ balance, trade, telemetry }: ApplicationDependencies) {
  return {
    telemetry(debug = false): ApplicationResult {
      return { status: 200, body: { ...telemetryRead(telemetry, debug), balance: balance.snapshot() } };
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
      else if (deps.controls && m.operation === 'controlSend' && validControlRequest(m.request)) result = await sendControl(deps.controls, m.request);
      else if (deps.controls && m.request === undefined && m.operation === 'controlCatalog') result = { status: 200, body: deps.controls.catalog() };
      else if (deps.controls && m.request === undefined && m.operation === 'controlFocus') result = { status: 200, body: await deps.controls.focus() };
      else if (m.operation === 'telemetry' || m.operation === 'telemetryDebug') result = operations.telemetry(m.operation === 'telemetryDebug');
      else if (m.operation === 'trade' && validTradeRequest(m.request)) result = await operations.trade(m.request ?? {});
      else if (deps.contacts && ['contacts', 'contact', 'contactNote'].includes(m.operation ?? '')) result = contactOperation(deps.contacts, m.operation!, m.request);
      else result = { status: 400, body: { error: 'Invalid application request' } };
    } catch {
      result = { status: 500, body: { error: tx('Error interno', 'Internal error') } };
    }
    port.postMessage({ type: 'application:result', id: m.id, result });
  });
}
