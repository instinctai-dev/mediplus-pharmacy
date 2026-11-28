import { contextBridge, ipcRenderer } from 'electron';

// Sandboxed preload: only `electron` can be required here, so the allow-list is a pattern.
// The main process additionally registers handlers only for known channels and checks the session and role.
const ALLOWED = /^(auth|users|db|settings|backup|export|print|app|pharm):[A-Za-z]+$/;

contextBridge.exposeInMainWorld('api', {
  invoke: (channel: string, payload?: unknown): Promise<unknown> => {
    if (!ALLOWED.test(channel)) return Promise.reject(new Error('Blocked channel'));
    return ipcRenderer.invoke(channel, payload);
  }
});
