import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';
import type { LiveMessage } from '../modules/live/index.ts';

let sequence = 0;
const application: ApplicationBridge = {
  controlCatalog: () => ipcRenderer.invoke('cg:controlCatalog'),
  controlFocus: () => ipcRenderer.invoke('cg:controlFocus'),
  controlSend: request => ipcRenderer.invoke('cg:controlSend', request),
  preferences: () => ipcRenderer.invoke('cg:preferences'),
  updatePreferences: change => ipcRenderer.invoke('cg:updatePreferences', change),
  historySessions: limit => ipcRenderer.invoke('cg:historySessions', limit),
  historyOverview: () => ipcRenderer.invoke('cg:historyOverview'),
  historyEvents: query => ipcRenderer.invoke('cg:historyEvents', query),
  contracts: limit => ipcRenderer.invoke('cg:contracts', limit),
  contract: id => ipcRenderer.invoke('cg:contract', id),
  blueprints: () => ipcRenderer.invoke('cg:blueprints'),
  map: () => ipcRenderer.invoke('cg:map'),
  balance: () => ipcRenderer.invoke('cg:balance'),
  combat: () => ipcRenderer.invoke('cg:combat'),
  trade: request => ipcRenderer.invoke('cg:trade', request),
  desktopInfo: () => ipcRenderer.invoke('cg:desktop-info'),
  clientReport: report => ipcRenderer.invoke('cg:client-report', report),
  saveDiagnostics: options => ipcRenderer.invoke('cg:save-diagnostics', options),
  archiveHistory: () => ipcRenderer.invoke('cg:archive-history'),
  archiveSummary: id => ipcRenderer.invoke('cg:archive-summary', id),
  archiveYear: year => ipcRenderer.invoke('cg:archive-year', year),
  economy: () => ipcRenderer.invoke('cg:economy'),
  commodity: id => ipcRenderer.invoke('cg:commodity', id),
  marketToken: token => ipcRenderer.invoke('cg:marketToken', token),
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
  ships: () => ipcRenderer.invoke('cg:ships'),
  shipDetail: className => ipcRenderer.invoke('cg:shipDetail', className),
  shipNames: () => ipcRenderer.invoke('cg:shipNames'),
  catalogItemName: className => ipcRenderer.invoke('cg:catalogItemName', className),
  contacts: () => ipcRenderer.invoke('cg:contacts'),
  contact: name => ipcRenderer.invoke('cg:contact', name),
  contactNote: request => ipcRenderer.invoke('cg:contactNote', request),
  telemetry: () => ipcRenderer.invoke('cg:telemetry'),
  telemetryDebug: () => ipcRenderer.invoke('cg:telemetry-debug'),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
