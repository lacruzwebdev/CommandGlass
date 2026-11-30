import type { Contact, ContactDetail, ContactNote, Mark } from '../../modules/contacts/index.ts';
import { applicationBody } from './application.ts';

export const listContacts = (): Promise<Contact[]> => applicationBody(window.commandglassApplication.contacts());
export async function contactDetail(name: string): Promise<ContactDetail | 'missing'> {
  const result = await window.commandglassApplication.contact(name);
  if (result.status === 404) return 'missing';
  if (result.status !== 200) throw new Error('Contact unavailable');
  return result.body as ContactDetail;
}
export const saveContactNote = (name: string, note: { mark: Mark | null; note: string }): Promise<ContactNote> =>
  applicationBody(window.commandglassApplication.contactNote({ name, ...note }));
