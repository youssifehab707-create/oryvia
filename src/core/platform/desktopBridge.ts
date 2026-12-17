import type { NavSectionId } from '../types';

export interface DesktopInfo {
  version: string;
  platform: string;
  arch: string;
  isPackaged: boolean;
  protocol: string;
  online: boolean;
}

export interface OryviaDesktopBridge {
  isElectron: boolean;
  platform: 'windows-electron' | 'web-desktop';
  getDesktopInfo: () => Promise<DesktopInfo | null>;
  openExternalUrl: (url: string) => Promise<{ ok: boolean; message?: string }>;
  setSystemWallpaper?: (filePath: string) => Promise<{ ok: boolean; message?: string }>;
  spawnFloatingWidget?: (widgetId: string) => Promise<{ ok: boolean; message?: string }>;
  powerAction?: (action: 'lock' | 'restart' | 'shutdown') => Promise<{ ok: boolean; message?: string }>;
  onDeepLink: (callback: (payload: { section?: string; rawUrl: string }) => void) => () => void;
}

declare global {
  interface Window {
    oryviaDesktop?: {
      platform?: string;
      getDesktopInfo?: () => Promise<DesktopInfo>;
      openExternal?: (url: string) => Promise<{ ok: boolean; message?: string }>;
      setWallpaper?: (filePath: string) => Promise<{ ok: boolean; message?: string }>;
      spawnWidgetWindow?: (widgetId: string) => Promise<{ ok: boolean; message?: string }>;
      powerAction?: (action: 'lock' | 'restart' | 'shutdown') => Promise<{ ok: boolean; message?: string }>;
      onDeepLink?: (callback: (payload: { section?: string; rawUrl: string }) => void) => () => void;
    };
  }
}

export const ALLOWED_DEEP_LINK_SECTIONS: ReadonlySet<NavSectionId> = new Set<NavSectionId>([
  'dashboard',
  'wallpapers',
  'widgets',
  'music',
  'visualizer',
  'calendar',
  'notes',
  'projects',
  'ai',
  'tools',
  'files',
  'games',
  'focus',
  'themes',
  'desktop',
  'settings',
]);

export function buildDesktopProtocolUrl(section: NavSectionId = 'dashboard'): string {
  const safeSection = ALLOWED_DEEP_LINK_SECTIONS.has(section) ? section : 'dashboard';
  return `oryvia://open?section=${encodeURIComponent(safeSection)}`;
}

export function getDesktopBridge(): OryviaDesktopBridge {
  const electronApi = typeof window !== 'undefined' ? window.oryviaDesktop : undefined;
  const isElectron = Boolean(electronApi);

  return {
    isElectron,
    platform: isElectron ? 'windows-electron' : 'web-desktop',
    async getDesktopInfo() {
      if (electronApi?.getDesktopInfo) {
        return electronApi.getDesktopInfo();
      }
      return null;
    },
    async openExternalUrl(url: string) {
      if (electronApi?.openExternal) {
        return electronApi.openExternal(url);
      }
      try {
        const parsed = new URL(url);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          return {
            ok: false,
            message: 'Browser sandbox: external links require running inside the packaged ORYVIA Windows Electron app.',
          };
        }
      } catch {
        // local file path or protocol URI
      }
      return {
        ok: false,
        message: 'Launching local Windows executables (.exe / protocols) requires the ORYVIA Electron Windows runtime.',
      };
    },
    async setSystemWallpaper(filePath: string) {
      if (electronApi?.setWallpaper) {
        return electronApi.setWallpaper(filePath);
      }
      return {
        ok: false,
        message:
          'Applying wallpaper to the ORYVIA desktop workspace succeeds immediately; updating the Windows OS desktop wallpaper directly requires the packaged Electron runtime.',
      };
    },
    async spawnFloatingWidget(widgetId: string) {
      if (electronApi?.spawnWidgetWindow) {
        return electronApi.spawnWidgetWindow(widgetId);
      }
      return {
        ok: false,
        message:
          'Detached OS-level floating widget windows require the Electron Windows runtime; floating widgets inside the ORYVIA canvas are active.',
      };
    },
    async powerAction(action: 'lock' | 'restart' | 'shutdown') {
      if (electronApi?.powerAction) {
        return electronApi.powerAction(action);
      }
      return {
        ok: false,
        message: `Windows power command (${action}) is only available inside the packaged ORYVIA Windows desktop executable.`,
      };
    },
    onDeepLink(callback) {
      if (electronApi?.onDeepLink) {
        return electronApi.onDeepLink(callback);
      }
      return () => {};
    },
  };
}
