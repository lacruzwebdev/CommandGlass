import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';

const application: ApplicationBridge = {
  balance: () => ipcRenderer.invoke('cg:balance'),
  trade: request => ipcRenderer.invoke('cg:trade', request),
  archiveHistory: () => ipcRenderer.invoke('cg:archive-history'),
  archiveSummary: id => ipcRenderer.invoke('cg:archive-summary', id),
  archiveYear: year => ipcRenderer.invoke('cg:archive-year', year),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
