import { contextBridge, ipcRenderer } from 'electron';

export interface DesktopInfo {
  version: string;
  platform: string;
  arch: string;
  isPackaged: boolean;
  protocol: string;
  online: boolean;
}

contextBridge.exposeInMainWorld('oryviaDesktop', {
  platform: process.platform,
  getDesktopInfo: (): Promise<DesktopInfo> => ipcRenderer.invoke('oryvia:getDesktopInfo'),
  openExternal: (url: string) => ipcRenderer.invoke('oryvia:openExternal', url),
  setWallpaper: (filePath: string) => ipcRenderer.invoke('oryvia:setWallpaper', filePath),
  spawnWidgetWindow: (widgetId: string) => ipcRenderer.invoke('oryvia:spawnWidgetWindow', widgetId),
  powerAction: (action: 'lock' | 'restart' | 'shutdown') =>
    ipcRenderer.invoke('oryvia:powerAction', action),
  onDeepLink: (callback: (payload: { section?: string; rawUrl: string }) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: { section?: string; rawUrl: string }) => {
      callback(payload);
    };
    ipcRenderer.on('oryvia:deepLink', handler);
    return () => {
      ipcRenderer.removeListener('oryvia:deepLink', handler);
    };
  },
});
