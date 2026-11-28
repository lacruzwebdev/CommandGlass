import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasAdminMark, KeySender, type SendResult } from '../src/game/keysender.ts';

// Salida real de «reg query HKCU\Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers».
const reg = (lines: string[]) =>
  ['', 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers', ...lines, ''].join('\r\n');

test('«Ejecutar como administrador» en el RSI Launcher o en el juego', () => {
  assert.equal(hasAdminMark(reg(['    C:\\Program Files\\Roberts Space Industries\\RSI Launcher\\RSI Launcher.exe    REG_SZ    ~ RUNASADMIN'])), true);
  assert.equal(hasAdminMark(reg(['    D:\\Juegos\\StarCitizen\\LIVE\\Bin64\\StarCitizen.exe    REG_SZ    ~ HIGHDPIAWARE RUNASADMIN'])), true);
});

for (const outcome of ['success', 'failure', 'throw'] as const) {
  test(`release waits for pending down (${outcome}) and permits the next hold`, async () => {
    const calls: { tokens: string[]; focus: boolean }[] = [];
    let finish!: (result: SendResult) => void;
    let fail!: (error: Error) => void;
    const pending = new Promise<SendResult>((resolve, reject) => { finish = resolve; fail = reject; });
    const sender = new KeySender('unused', async (tokens, focus) => {
      calls.push({ tokens, focus });
      return calls.length === 1 ? pending : { ok: true };
    });
    const down = sender.down('control', ['f1']);
    await Promise.resolve();
    const up = sender.up('control');
    await Promise.resolve();
    assert.equal(calls.length, 1);
    if (outcome === 'throw') fail(new Error('helper disconnected after input'));
    else finish(outcome === 'success' ? { ok: true } : { ok: false, reason: 'error', message: 'partial input' });
    await down;
    assert.deepEqual(await up, { ok: true });
    assert.deepEqual(calls, [
      { tokens: ['d:3b:0'], focus: true },
      { tokens: ['u:3b:0'], focus: false },
    ]);
    await sender.down('control', ['f1']);
    await sender.up('control');
    assert.equal(calls.length, 4);
  });
}

test('a new hold waits for pending release and duplicate ups share that release', async () => {
  const calls: string[][] = [];
  let finish!: (result: SendResult) => void;
  const pending = new Promise<SendResult>(resolve => { finish = resolve; });
  const sender = new KeySender('unused', async tokens => {
    calls.push(tokens);
    return calls.length === 2 ? pending : { ok: true };
  });
  await sender.down('control', ['lctrl', 'f1']);
  const up = sender.up('control');
  const duplicate = sender.up('control');
  const next = sender.down('control', ['f2']);
  await Promise.resolve();
  assert.equal(calls.length, 2);
  finish({ ok: true });
  await Promise.all([up, duplicate, next]);
  await sender.up('control');
  assert.deepEqual(calls, [
    ['d:1d:0', 'w:20', 'd:3b:0'], ['u:3b:0', 'u:1d:0'],
    ['d:3c:0'], ['u:3c:0'],
  ]);
});

test('a failed release remains retryable without another down', async () => {
  const calls: string[][] = [];
  const sender = new KeySender('unused', async tokens => {
    calls.push(tokens);
    return calls.length === 2 ? { ok: false, reason: 'error', message: 'Disconnected' } : { ok: true };
  });
  await sender.down('control', ['f1']);
  assert.equal((await sender.up('control')).ok, false);
  assert.equal((await sender.up('control')).ok, true);
  assert.deepEqual(calls, [['d:3b:0'], ['u:3b:0'], ['u:3b:0']]);
});

test('otras banderas u otros programas no cuentan', () => {
  assert.equal(hasAdminMark(reg(['    C:\\Program Files\\Roberts Space Industries\\RSI Launcher\\RSI Launcher.exe    REG_SZ    ~ HIGHDPIAWARE'])), false);
  assert.equal(hasAdminMark(reg(['    C:\\Tools\\Otro.exe    REG_SZ    ~ RUNASADMIN'])), false);
  assert.equal(hasAdminMark(''), false);
});
