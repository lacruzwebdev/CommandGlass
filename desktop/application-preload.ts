import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';

const application: ApplicationBridge = {
  balance: () => ipcRenderer.invoke('cg:balance'),
  trade: request => ipcRenderer.invoke('cg:trade', request),
  ships: () => ipcRenderer.invoke('cg:ships'),
  shipDetail: className => ipcRenderer.invoke('cg:shipDetail', className),
  shipNames: () => ipcRenderer.invoke('cg:shipNames'),
  catalogItemName: className => ipcRenderer.invoke('cg:catalogItemName', className),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
