import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';

const application: ApplicationBridge = {
  balance: () => ipcRenderer.invoke('cg:balance'),
  combat: () => ipcRenderer.invoke('cg:combat'),
  trade: request => ipcRenderer.invoke('cg:trade', request),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
