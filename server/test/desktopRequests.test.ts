import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { WorkerRequests } from '../../desktop/worker-requests.ts';

test('an in-flight desktop read settles unavailable when its worker exits; a replacement handles new reads', async () => {
  const worker = Object.assign(new EventEmitter(), { postMessage(_message: unknown) {} });
  const requests = new WorkerRequests(100);
  requests.attach(worker);
  const pending = requests.request('balance');
  worker.emit('exit', 9);
  assert.equal((await pending).status, 503);
  assert.equal((await requests.request('balance')).status, 503);
  const replacement = Object.assign(new EventEmitter(), {
    postMessage(message: { id: number }) {
      replacement.emit('message', { type: 'application:result', id: message.id, result: { status: 200, body: { amount: 0 } } });
    },
  });
  requests.attach(replacement);
  assert.deepEqual(await requests.request('balance'), { status: 200, body: { amount: 0 } });
});

test('an unresponsive worker has a bounded request lifetime', async () => {
  const requests = new WorkerRequests(10);
  requests.attach(Object.assign(new EventEmitter(), { postMessage() {} }));
  assert.equal((await requests.request('balance')).status, 503);
});
