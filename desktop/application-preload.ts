import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';

const application: ApplicationBridge = {
  balance: () => ipcRenderer.invoke('cg:balance'),
  trade: request => ipcRenderer.invoke('cg:trade', request),
  desktopInfo: () => ipcRenderer.invoke('cg:desktop-info'),
  clientReport: report => ipcRenderer.invoke('cg:client-report', report),
  saveDiagnostics: options => ipcRenderer.invoke('cg:save-diagnostics', options),
  contacts: () => ipcRenderer.invoke('cg:contacts'),
  contact: name => ipcRenderer.invoke('cg:contact', name),
  contactNote: request => ipcRenderer.invoke('cg:contactNote', request),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
