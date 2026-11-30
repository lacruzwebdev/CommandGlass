import type { Ships } from '../../../modules/ships/index.ts';
import { validCatalogClass, type ApplicationResult } from '../../../shared/application-ipc.ts';
import { tx } from '../i18n.ts';

/** Shared transport mapping: HTTP and the worker call the same public module instance. */
export async function shipOperation(operation: string, request: unknown, ships: Ships): Promise<ApplicationResult> {
  if (operation === 'ships' && request === undefined) return { status: 200, body: await ships.list() };
  if (operation === 'shipNames' && request === undefined) return { status: 200, body: await ships.names() };
  if (!validCatalogClass(request)) return { status: 400, body: { error: 'Invalid ship request' } };
  if (operation === 'catalogItemName') return { status: 200, body: await ships.itemName(request) };
  if (operation === 'shipDetail') {
    const detail = await ships.detail(request);
    return detail ? { status: 200, body: detail }
      : { status: 404, body: { error: tx('La wiki no tiene ficha de esta nave', 'The wiki has no page for this ship') } };
  }
  return { status: 400, body: { error: 'Invalid ship request' } };
}
