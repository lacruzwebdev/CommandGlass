import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';
import type { LiveMessage } from '../modules/live/index.ts';

// Preserve the caller's arguments for validation. Each exported method binds one channel.
const invoke = (channel: string) => (...args: unknown[]) => ipcRenderer.invoke(channel, ...args);
let sequence = 0;
const application: ApplicationBridge = {
  controlCatalog: invoke('cg:controlCatalog'),
  controlFocus: invoke('cg:controlFocus'),
  controlSend: invoke('cg:controlSend'),
  preferences: invoke('cg:preferences'),
  updatePreferences: invoke('cg:updatePreferences'),
  historySessions: invoke('cg:historySessions'),
  historyOverview: invoke('cg:historyOverview'),
  historyEvents: invoke('cg:historyEvents'),
  contracts: invoke('cg:contracts'),
  contract: invoke('cg:contract'),
  blueprints: invoke('cg:blueprints'),
  map: invoke('cg:map'),
  balance: invoke('cg:balance'),
  combat: invoke('cg:combat'),
  trade: invoke('cg:trade'),
  desktopInfo: invoke('cg:desktop-info'),
  clientReport: invoke('cg:client-report'),
  saveDiagnostics: invoke('cg:save-diagnostics'),
  archiveHistory: invoke('cg:archive-history'),
  archiveSummary: invoke('cg:archive-summary'),
  archiveYear: invoke('cg:archive-year'),
  economy: invoke('cg:economy'),
  commodity: invoke('cg:commodity'),
  marketToken: invoke('cg:marketToken'),
  subscribeLive(listener) {
    const token = ++sequence;
    let active = true;
    const receive = (_event: Electron.IpcRendererEvent, id: number, message: LiveMessage) => {
      if (active && id === token) listener(message);
    };
    ipcRenderer.on('cg:live-message', receive);
    void ipcRenderer.invoke('cg:live-subscribe', token).then(ok => {
      if (!ok && active) listener({ event: 'connection', data: false });
    }).catch(() => { if (active) listener({ event: 'connection', data: false }); });
    return () => {
      if (!active) return;
      active = false;
      ipcRenderer.removeListener('cg:live-message', receive);
      void ipcRenderer.invoke('cg:live-unsubscribe', token).catch(() => {});
    };
  },
  ships: invoke('cg:ships'),
  shipDetail: invoke('cg:shipDetail'),
  shipNames: invoke('cg:shipNames'),
  catalogItemName: invoke('cg:catalogItemName'),
  contacts: invoke('cg:contacts'),
  contact: invoke('cg:contact'),
  contactNote: invoke('cg:contactNote'),
  telemetry: invoke('cg:telemetry'),
  telemetryDebug: invoke('cg:telemetry-debug'),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
