import type { QVaultApi } from '../preload/index.js';

declare global {
  interface Window {
    qvault: QVaultApi;
  }
}

export {};
