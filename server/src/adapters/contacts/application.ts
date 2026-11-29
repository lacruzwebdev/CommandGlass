import type { Contacts } from '../../../../modules/contacts/index.ts';
import type { ApplicationResult } from '../../../../shared/application-ipc.ts';
import { validContactName, validContactNote } from '../../../../shared/contacts-ipc.ts';
import { tx } from '../../i18n.ts';

export function contactOperation(contacts: Contacts, operation: string, request?: unknown): ApplicationResult {
  if (operation === 'contacts' && request === undefined) return { status: 200, body: contacts.list() };
  if (operation === 'contact' && validContactName(request)) {
    const contact = contacts.detail(request);
    return contact ? { status: 200, body: contact }
      : { status: 404, body: { error: tx('No hay registros de este jugador', 'No records for this player') } };
  }
  if (operation === 'contactNote' && validContactNote(request)) {
    return { status: 200, body: contacts.saveNote(request.name, request.mark, request.note) };
  }
  return { status: 400, body: { error: 'Invalid contacts request' } };
}
