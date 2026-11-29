import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import type { LiveFeed } from '../modules/live/index.ts';

export function registerLiveIpc(live: LiveFeed, allowed: (event: IpcMainInvokeEvent) => boolean) {
  const windows = new Map<WebContents, Map<number, () => void>>();
  ipcMain.handle('cg:live-subscribe', (event, token: unknown) => {
    if (!allowed(event) || !Number.isSafeInteger(token) || Number(token) < 1) return false;
    const sender = event.sender;
    let subscriptions = windows.get(sender);
    if (!subscriptions) {
      subscriptions = new Map();
      windows.set(sender, subscriptions);
      const clear = () => {
        for (const release of subscriptions!.values()) release();
        subscriptions!.clear();
      };
      sender.on('did-start-navigation', (_e, _url, inPlace, mainFrame) => {
        if (mainFrame && !inPlace) clear();
      });
      sender.once('destroyed', () => { clear(); windows.delete(sender); });
      sender.on('render-process-gone', clear);
    }
    const id = Number(token);
    subscriptions.get(id)?.();
    if (subscriptions.size >= 16 && !subscriptions.has(id)) return false;
    subscriptions.set(id, live.subscribe(message => {
      if (!sender.isDestroyed()) sender.send('cg:live-message', id, message);
    }));
    return true;
  });
  ipcMain.handle('cg:live-unsubscribe', (event, token: unknown) => {
    if (!allowed(event) || !Number.isSafeInteger(token)) return;
    const subscriptions = windows.get(event.sender);
    subscriptions?.get(Number(token))?.();
    subscriptions?.delete(Number(token));
  });
}
