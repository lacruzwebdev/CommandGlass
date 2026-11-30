import { validPreferenceChange } from '../modules/preferences/index.ts';
import { validCatalogClass, validCommodityId, validControlRequest, validMarketToken, validTradeRequest,
  type ApplicationBridge, type ApplicationOperation } from './application-ipc.ts';
import { validArchiveSession, validArchiveYear } from './archive-ipc.ts';
import { validContactName, validContactNote } from './contacts-ipc.ts';
import { validContractsRequest } from './contracts-ipc.ts';
import { validClientReport, validDiagnosticsOptions } from './diagnostics-ipc.ts';
import { validHistoryRequest } from './history-ipc.ts';

const noArgument = (value: unknown) => value === undefined;
const validators = {
  archiveHistory: noArgument, archiveSummary: validArchiveSession, archiveYear: validArchiveYear,
  balance: noArgument, trade: validTradeRequest, economy: noArgument, commodity: validCommodityId, marketToken: validMarketToken,
  ships: noArgument, shipNames: noArgument, shipDetail: validCatalogClass, catalogItemName: validCatalogClass,
  contacts: noArgument, contact: validContactName, contactNote: validContactNote,
  historyOverview: noArgument, historySessions: value => validHistoryRequest('historySessions', value),
  historyEvents: value => validHistoryRequest('historyEvents', value),
  contracts: value => validContractsRequest('contracts', value), contract: value => validContractsRequest('contract', value),
  blueprints: noArgument, combat: noArgument, map: noArgument,
  controlSend: validControlRequest, controlCatalog: noArgument, controlFocus: noArgument,
  preferences: noArgument, updatePreferences: validPreferenceChange, telemetry: noArgument, telemetryDebug: noArgument,
  diagnostics: validDiagnosticsOptions, desktopInfo: noArgument, clientReport: validClientReport,
} satisfies Record<ApplicationOperation, (value: unknown) => boolean>;

export const operations = Object.keys(validators) as ApplicationOperation[];
export type ApplicationRequest = {
  [K in ApplicationOperation]: { operation: K; request: Parameters<ApplicationBridge[K extends 'diagnostics' ? 'saveDiagnostics' : K]>[0] }
}[ApplicationOperation];

export function validApplicationRequest(message: { operation?: string; request?: unknown }): message is ApplicationRequest {
  const { operation, request } = message;
  return !!operation && Object.hasOwn(validators, operation) && validators[operation as ApplicationOperation](request);
}

export function validArguments(operation: ApplicationOperation, args: unknown[]) {
  return args.length <= (validators[operation] === noArgument ? 0 : 1)
    && validApplicationRequest({ operation, request: args[0] });
}
