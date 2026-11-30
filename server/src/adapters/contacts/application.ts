import type { Contacts } from '../../../../modules/contacts/index.ts';
import type { ApplicationResult } from '../../../../shared/application-ipc.ts';
import type { ApplicationRequest } from '../../../../shared/application-validation.ts';
import { tx } from '../../i18n.ts';

export function contactOperation(contacts: Contacts,
  { operation, request }: Extract<ApplicationRequest, { operation: 'contacts' | 'contact' | 'contactNote' }>): ApplicationResult {
  if (operation === 'contacts') return { status: 200, body: contacts.list() };
  if (operation === 'contact') {
    const contact = contacts.detail(request);
    return contact ? { status: 200, body: contact }
      : { status: 404, body: { error: tx('No hay registros de este jugador', 'No records for this player') } };
  }
  return { status: 200, body: contacts.saveNote(request.name, request.mark, request.note) };
}
