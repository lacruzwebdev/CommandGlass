import type { Ships } from '../../../modules/ships/index.ts';
import type { ApplicationResult } from '../../../shared/application-ipc.ts';
import { validApplicationRequest } from '../../../shared/application-validation.ts';
import { tx } from '../i18n.ts';

/** Validated historical ship and catalog reads in the worker. */
export async function shipOperation(operation: string, request: unknown, ships: Ships): Promise<ApplicationResult> {
  const message = { operation, request };
  if (!validApplicationRequest(message)) return { status: 400, body: { error: 'Invalid ship request' } };
  if (message.operation === 'ships') return { status: 200, body: await ships.list() };
  if (message.operation === 'shipNames') return { status: 200, body: await ships.names() };
  if (message.operation === 'catalogItemName') return { status: 200, body: await ships.itemName(message.request) };
  if (message.operation === 'shipDetail') {
    const detail = await ships.detail(message.request);
    return detail ? { status: 200, body: detail }
      : { status: 404, body: { error: tx('La wiki no tiene ficha de esta nave', 'The wiki has no page for this ship') } };
  }
  return { status: 400, body: { error: 'Invalid ship request' } };
}
