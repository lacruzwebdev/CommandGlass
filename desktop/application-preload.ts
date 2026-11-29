import { contextBridge, ipcRenderer } from 'electron';
import type { ApplicationBridge } from '../shared/application-ipc.ts';

const application: ApplicationBridge = {
  balance: () => ipcRenderer.invoke('cg:balance'),
  trade: request => ipcRenderer.invoke('cg:trade', request),
  telemetry: () => ipcRenderer.invoke('cg:telemetry'),
  telemetryDebug: () => ipcRenderer.invoke('cg:telemetry-debug'),
};
contextBridge.exposeInMainWorld('commandglassApplication', application);
