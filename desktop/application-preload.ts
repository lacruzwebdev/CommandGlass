import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';

const application: ApplicationBridge = {
  balance: () => ipcRenderer.invoke('cg:balance'),
  trade: request => ipcRenderer.invoke('cg:trade', request),
  desktopInfo: () => ipcRenderer.invoke('cg:desktop-info'),
  clientReport: report => ipcRenderer.invoke('cg:client-report', report),
  saveDiagnostics: options => ipcRenderer.invoke('cg:save-diagnostics', options),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
