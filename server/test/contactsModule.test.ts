import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Contacts } from '../../modules/contacts/index.ts';
import { sqliteContacts } from '../src/adapters/contacts/sqlite.ts';
import { Store } from '../src/store/db.ts';

test('Contacts reads history and persists normalized notes through reopening and session reprocessing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-contacts-'));
  let store = new Store(join(dir, 'test.db'));
  let sessionId: number | null = null;
  const application = () => new Contacts(sqliteContacts(store), () => sessionId);
  const ingest = (version: number) => {
    sessionId = store.openSession('shared-session', null, version).id;
    store.insertEvents(sessionId, [{
      ts: '2026-11-20T10:00:00Z', type: 'social.party_member_joined',
      category: 'social', importance: 1, summary: 'Pilot joined', data: { name: 'Pilot' },
      mentions: [{ name: 'Pilot', role: 'party' }],
    }]);
  };
  try {
    assert.deepEqual(application().list(), []);
    assert.equal(application().detail('missing'), null);
    ingest(1);
    assert.equal(application().list()[0]?.inSession, 1);
    assert.deepEqual(application().saveNote('pilot', 'ally', '  Wingmate  '), { mark: 'ally', note: 'Wingmate' });
    store.close();
    store = new Store(join(dir, 'test.db'));
    assert.equal(application().detail('PILOT')?.note, 'Wingmate');
    ingest(2);
    const detail = application().detail('Pilot')!;
    assert.equal(detail.events, 1);
    assert.equal(detail.recentSessions.length, 1);
    assert.equal(detail.note, 'Wingmate');
    assert.equal(detail.mark, 'ally');
    assert.deepEqual(detail.presence, { inParty: true, online: true, aboard: false });
    assert.deepEqual(application().saveNote('Pilot', 'invalid', 'x'.repeat(2001)), { mark: null, note: 'x'.repeat(2000) });
    assert.deepEqual(application().saveNote('PILOT', null, '   '), { mark: null, note: null });
    assert.equal(application().detail('Pilot')?.note, null);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
