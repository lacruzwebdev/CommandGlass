import type { Contact, ContactDetail, ContactNote, Mark } from '../../modules/contacts/index.ts';
import type { ApplicationResult } from '../../shared/application-ipc.ts';
import { getJson, postJson } from './live.tsx';

async function result<T>(pending: Promise<ApplicationResult>): Promise<T> {
  const response = await pending;
  if (response.status >= 400) throw new Error('Contacts request failed');
  return response.body as T;
}
export const listContacts = (): Promise<Contact[]> => window.commandglassApplication
  ? result(window.commandglassApplication.contacts()) : getJson('/api/contacts');
export const contactDetail = (name: string): Promise<ContactDetail> => window.commandglassApplication
  ? result(window.commandglassApplication.contact(name)) : getJson(`/api/contacts/${encodeURIComponent(name)}`);
export const saveContactNote = (name: string, note: { mark: Mark | null; note: string }): Promise<ContactNote> => window.commandglassApplication
  ? result(window.commandglassApplication.contactNote({ name, ...note })) : postJson(`/api/contacts/${encodeURIComponent(name)}/note`, note);
