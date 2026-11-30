import type { UtilityProcess } from 'electron';
import type { KeyboardCommand } from '../server/src/adapters/keyboard.ts';
import type { KeySender } from '../server/src/game/keysender.ts';
import { setLang } from '../server/src/i18n.ts';

/** This helper and its stdin outlive the utility process. Closing the pipe on
 * worker exit releases even a down whose acknowledgement was still in flight. */
export class WorkerKeyboard {
  private keys: KeySender | null = null;
  private draining: Promise<void> | null = null;

  release(id: string) { void this.keys?.up(id); }

  stop() {
    if (this.keys) {
      const closed = Promise.all([this.draining, this.keys.stop()]).then(() => {
        if (this.draining === closed) this.draining = null;
      });
      this.draining = closed;
      this.keys = null;
    }
    return this.draining;
  }

  attach(worker: UtilityProcess, keys: KeySender) {
    this.stop();
    this.keys = keys;
    worker.once('exit', () => { if (this.keys === keys) this.stop(); });
    worker.on('message', async message => {
      if (this.keys !== keys || message?.type !== 'keyboard:request') return;
      const cmd: KeyboardCommand = message.command;
      if (message.lang === 'en' || message.lang === 'es') setLang(message.lang);
      let value;
      try {
        // Do not queue input behind the retiring helper's final releases.
        if (this.draining) throw new Error('Previous keyboard session is closing');
        switch (cmd.method) {
          case 'foreground': value = await keys.foreground(); break;
          case 'down': value = await keys.down(cmd.id, cmd.keys); break;
          case 'up': value = await keys.up(cmd.id); break;
          case 'tap': value = await keys.tap(cmd.keys, cmd.plan); break;
          default: return;
        }
      } catch {
        value = cmd.method === 'foreground' ? null : { ok: false, reason: 'indeterminate', message: 'Input delivery was not confirmed.' };
      }
      if (this.keys === keys) worker.postMessage({ type: 'keyboard:result', id: message.id, value });
    });
  }
}
