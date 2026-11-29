import assert from 'node:assert/strict';
import { once } from 'node:events';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createLiveData } from '../src/adapters/live.ts';
import { LiveTailer } from '../src/ingest/tailer.ts';
import { Store } from '../src/store/db.ts';
import { WikiMissions } from '../src/game/wiki.ts';
import { CommunityContracts } from '../src/game/starstrings.ts';
import type { LiveMessage } from '../../modules/live/index.ts';

test('live projection releases log subscriptions after the last consumer and on disposal', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-live-'));
  const store = new Store(join(dir, 'live.db'));
  const path = join(dir, 'Game.log');
  writeFileSync(path, '<2026-11-28T12:00:00.000Z> BackupNameAttachment=" Build(10000055) 28 Nov 26 (12 00 00)"\n');
  const tailer = new LiveTailer(store, path, 10);
  tailer.start();
  const live = createLiveData({
    tailer, store, gameDir: dir, wiki: new WikiMissions(dir), community: new CommunityContracts(dir, dir),
  });
  const first: LiveMessage[] = [];
  const second: LiveMessage[] = [];
  const payloads = (messages: LiveMessage[], event: string) => messages.filter(m => m.event === event).map(m => m.data);
  const append = async (ts: string) => {
    const received = once(tailer, 'events');
    appendFileSync(path, `<${ts}> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: Live module ${ts}: " [1] to queue. New queue size: 1, MissionId: [], ObjectiveId: [] [Team_CoreGameplayFeatures][Missions][Comms]\n`);
    await received;
  };
  try {
    const stopFirst = live.subscribe(message => first.push(message));
    const stopSecond = live.subscribe(message => second.push(message));
    assert.deepEqual(payloads(first, 'state'), [live.snapshot()]);
    assert.deepEqual(first, second);
    // This is the public resource boundary: one log subscription, regardless of window count.
    assert.equal(tailer.listenerCount('events'), 1);
    assert.equal(tailer.listenerCount('session'), 1);
    await append('2020-01-01T00:00:00.000Z');
    assert.equal(payloads(first, 'events').flat().length, 1);
    assert.deepEqual(payloads(first, 'alerts').flat(), []);
    stopFirst();
    stopFirst();
    await append(new Date().toISOString());
    assert.equal(payloads(first, 'events').flat().length, 1);
    assert.equal(payloads(second, 'events').flat().length, 2);
    assert.equal(payloads(second, 'alerts').flat().length, 1);
    stopSecond();
    assert.equal(tailer.listenerCount('events'), 0);
    assert.equal(tailer.listenerCount('session'), 0);
    const third: LiveMessage[] = [];
    live.subscribe(message => third.push(message));
    assert.deepEqual(payloads(third, 'state'), [live.snapshot()]);
    assert.equal(tailer.listenerCount('events'), 1);
    live.dispose();
    assert.equal(tailer.listenerCount('events'), 0);
    assert.equal(tailer.listenerCount('session'), 0);
    const count = third.length;
    await append(new Date(Date.now() + 1).toISOString());
    assert.equal(third.length, count);
  } finally {
    live.dispose();
    tailer.stop();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
