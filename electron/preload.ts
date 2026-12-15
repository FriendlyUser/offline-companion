import { contextBridge, ipcRenderer } from 'electron';
import type { CompanionAPI } from '../src/vite-env';

const api: CompanionAPI = {
  platform: process.platform,
  isElectron: true,
  storeRead: () => ipcRenderer.invoke('store:read') as Promise<string | null>,
  storeWrite: (data: string) => ipcRenderer.invoke('store:write', data) as Promise<void>,
  setAlwaysOnTop: (v: boolean) => ipcRenderer.invoke('window:set-always-on-top', v) as Promise<void>,
  setTransparent: (v: boolean) => ipcRenderer.invoke('window:set-transparent', v) as Promise<void>,
  minimizeWindow: () => {
    void ipcRenderer.invoke('window:minimize');
  },
  closeWindow: () => {
    void ipcRenderer.invoke('window:close');
  },
  onAction: (cb: (action: string) => void) => {
    ipcRenderer.on('companion:action', (_e, action: string) => cb(action));
  },
};

contextBridge.exposeInMainWorld('companion', api);