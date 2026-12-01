import { contextBridge, ipcRenderer } from 'electron';
import './application-preload.ts';
import type { PlannerBridge } from '../shared/planner-ipc.ts';

contextBridge.exposeInMainWorld('commandglassPlanner', {
  read: () => ipcRenderer.invoke('cg:planner-read'),
  choose: kind => ipcRenderer.invoke('cg:planner-choose', kind),
  exportPng: () => ipcRenderer.invoke('cg:planner-export'),
} satisfies PlannerBridge);

// Native settings; migrated application operations use the separate restricted bridge.
contextBridge.exposeInMainWorld('commandglass', {
  chooseGameDir: () => ipcRenderer.invoke('cg:choose-game-dir'),
  getOpenAtLogin: () => ipcRenderer.invoke('cg:get-open-at-login'),
  setOpenAtLogin: (on: boolean) => ipcRenderer.invoke('cg:set-open-at-login', on),
  openDataDir: () => ipcRenderer.invoke('cg:open-data-dir'),
  getChannels: () => ipcRenderer.invoke('cg:get-channels'),
  setChannel: (ch: string) => ipcRenderer.invoke('cg:set-channel', ch),
  canLaunchTelemetry: () => ipcRenderer.invoke('cg:can-launch-telemetry'),
  launchTelemetry: (closeFirst: boolean) => ipcRenderer.invoke('cg:launch-telemetry', closeFirst),
  getUpdate: () => ipcRenderer.invoke('cg:get-update'),
  installUpdate: () => ipcRenderer.invoke('cg:install-update'),
  checkUpdate: () => ipcRenderer.invoke('cg:check-update'),
  getScreens: () => ipcRenderer.invoke('cg:get-screens'),
  toggleScreen: (id: number) => ipcRenderer.invoke('cg:toggle-screen', id),
  onScreens: (cb: (s: unknown) => void) => {
    const fn = (_e: unknown, s: unknown) => cb(s);
    ipcRenderer.on('cg:screens', fn);
    return () => ipcRenderer.removeListener('cg:screens', fn);
  },
  /** Avisa cuando cambia el estado de la actualización; devuelve la función para dejar de escuchar. */
  onUpdate: (cb: (s: unknown) => void) => {
    const fn = (_e: unknown, s: unknown) => cb(s);
    ipcRenderer.on('cg:update', fn);
    return () => ipcRenderer.removeListener('cg:update', fn);
  },
});
