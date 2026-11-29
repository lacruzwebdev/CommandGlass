import type { ContactsStore } from '../../../../modules/contacts/index.ts';
import type { Store } from '../../store/db.ts';
import { getContact, listContacts, writeContactNote } from '../../store/contacts.ts';

export function sqliteContacts(store: Store): ContactsStore {
  return {
    list: session => listContacts(store, session),
    detail: (name, session) => getContact(store, name, session),
    saveNote: (name, note) => writeContactNote(store, name, note),
  };
}
