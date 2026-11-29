import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';

const application: ApplicationBridge = {
  balance: () => ipcRenderer.invoke('cg:balance'),
  trade: request => ipcRenderer.invoke('cg:trade', request),
  economy: () => ipcRenderer.invoke('cg:economy'),
  commodity: id => ipcRenderer.invoke('cg:commodity', id),
  marketToken: token => ipcRenderer.invoke('cg:marketToken', token),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
