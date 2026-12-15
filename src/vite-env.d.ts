/// <reference types="vite/client" />

export interface CompanionAPI {
  platform: string;
  isElectron: true;
  storeRead: () => Promise<string | null>;
  storeWrite: (data: string) => Promise<void>;
  setAlwaysOnTop: (v: boolean) => Promise<void>;
  setTransparent: (v: boolean) => Promise<void>;
  minimizeWindow: () => void;
  closeWindow: () => void;
  onAction: (cb: (action: string) => void) => void;
}

declare global {
  interface Window {
    companion?: CompanionAPI;
  }
}

export {};