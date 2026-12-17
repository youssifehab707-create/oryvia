import { app, BrowserWindow, ipcMain, net, shell } from 'electron';
import { execFile } from 'child_process';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';

let mainWindow: BrowserWindow | null = null;
let localServer: http.Server | null = null;
let desktopOrigin = process.env.ORYVIA_DEV_URL || 'http://localhost:3000';
let pendingDeepLinkSection: string | null = null;

const widgetWindows = new Map<string, BrowserWindow>();

const ALLOWED_SECTIONS = new Set([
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
  'settings',
  'desktop',
]);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function parseOryviaProtocolUrl(rawUrl: string): { section?: string; rawUrl: string } | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'oryvia:') return null;
    const action = parsed.hostname || parsed.pathname.replace(/^\/+/, '');
    if (action && action !== 'open' && action !== 'navigate') {
      return { rawUrl };
    }
    const sectionParam = parsed.searchParams.get('section')?.trim();
    if (sectionParam && ALLOWED_SECTIONS.has(sectionParam)) {
      return { section: sectionParam, rawUrl };
    }
    return { section: 'dashboard', rawUrl };
  } catch {
    return null;
  }
}

function dispatchDeepLink(rawUrl: string) {
  const payload = parseOryviaProtocolUrl(rawUrl);
  if (!payload) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    mainWindow.webContents.send('oryvia:deepLink', payload);
  } else if (payload.section) {
    pendingDeepLinkSection = payload.section;
  }
}

function collectSystemMetrics() {
  const cpus = os.cpus();
  let idleTotal = 0;
  let tickTotal = 0;
  for (const cpu of cpus) {
    const times = cpu.times;
    idleTotal += times.idle;
    tickTotal += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  const cpuUsagePercent = tickTotal > 0 ? Math.round(((tickTotal - idleTotal) / tickTotal) * 100) : 0;
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;

  const interfaces = os.networkInterfaces();
  const activeInterfaces: Array<{ name: string; address: string; family: string }> = [];
  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    for (const item of list) {
      if (!item.internal && item.family === 'IPv4') {
        activeInterfaces.push({ name, address: item.address, family: item.family });
      }
    }
  }

  return {
    platform: os.platform(),
    arch: os.arch(),
    hostname: os.hostname(),
    uptimeSeconds: Math.round(os.uptime()),
    cpuModel: cpus[0]?.model || 'Windows Host CPU',
    cpuCores: cpus.length,
    cpuUsagePercent,
    loadAverage: os.loadavg(),
    memory: {
      totalBytes: totalMem,
      usedBytes: usedMem,
      freeBytes: freeMem,
      usedPercent: Math.round((usedMem / totalMem) * 100),
    },
    disk: {
      totalBytes: 0,
      freeBytes: 0,
      usedBytes: 0,
      usedPercent: 0,
    },
    network: {
      interfaces: activeInterfaces,
    },
    timestamp: new Date().toISOString(),
  };
}

/**
 * Starts a local loopback HTTP server for packaged Electron builds so:
 * - Relative /src/assets/images/* URLs load properly
 * - Firebase Auth popup/OAuth works on http://localhost
 * - Local /api/system/metrics and /api/desktop/release-status work offline
 */
async function startPackagedLocalServer(): Promise<string> {
  const distDir = path.resolve(__dirname, '../dist');
  const indexHtmlPath = path.join(distDir, 'index.html');

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');

    if (reqUrl.pathname === '/api/system/metrics' && req.method === 'GET') {
      const payload = collectSystemMetrics();
      try {
        const stats = await fs.promises.statfs(app.getPath('home'));
        const total = stats.bsize * stats.blocks;
        const free = stats.bsize * stats.bfree;
        payload.disk = {
          totalBytes: total,
          freeBytes: free,
          usedBytes: Math.max(0, total - free),
          usedPercent: total > 0 ? Math.round(((total - free) / total) * 100) : 0,
        };
      } catch {
        // Fallback already zeroed cleanly
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload));
      return;
    }

    if (reqUrl.pathname === '/api/weather' && req.method === 'GET') {
      const lat = Number(reqUrl.searchParams.get('lat'));
      const lon = Number(reqUrl.searchParams.get('lon'));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Valid lat and lon are required' }));
        return;
      }
      if (!net.isOnline()) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Offline mode: weather requires an active internet connection.' }));
        return;
      }
      try {
        const upstreamUrl = new URL('https://api.open-meteo.com/v1/forecast');
        upstreamUrl.searchParams.set('latitude', lat.toFixed(4));
        upstreamUrl.searchParams.set('longitude', lon.toFixed(4));
        upstreamUrl.searchParams.set(
          'current',
          'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
        );
        upstreamUrl.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min');
        upstreamUrl.searchParams.set('timezone', 'auto');
        upstreamUrl.searchParams.set('forecast_days', '5');
        const upstream = await fetch(upstreamUrl.toString(), { signal: AbortSignal.timeout(6000) });
        const json = await upstream.text();
        res.writeHead(upstream.ok ? 200 : 502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(json);
      } catch {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Weather service unavailable offline.' }));
      }
      return;
    }

    if (reqUrl.pathname === '/api/desktop/release-status' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          available: false,
          runningInDesktop: true,
          version: app.getVersion(),
          expectedArtifact: `ORYVIA-Setup-${app.getVersion()}.exe`,
          source: 'desktop-runtime',
        }),
      );
      return;
    }

    if (reqUrl.pathname === '/api/ai/chat' && req.method === 'POST') {
      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          error:
            'AI chat requires running with a configured server-side GEMINI_API_KEY or connecting to the published ORYVIA web backend.',
        }),
      );
      return;
    }

    // Serve built SPA static assets safely within distDir
    const relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
    const candidatePath = path.resolve(distDir, relPath || 'index.html');
    const isInsideDist = candidatePath === distDir || candidatePath.startsWith(distDir + path.sep);

    const targetFile =
      isInsideDist && fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()
        ? candidatePath
        : indexHtmlPath;

    const ext = path.extname(targetFile).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    fs.readFile(targetFile, (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  localServer = server;
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 45820;
  return `http://localhost:${port}`;
}

function getWindowIconPath(): string | undefined {
  const packagedIcon = path.resolve(__dirname, '../public/favicon.ico');
  if (fs.existsSync(packagedIcon)) return packagedIcon;
  const distIcon = path.resolve(__dirname, '../dist/favicon.ico');
  if (fs.existsSync(distIcon)) return distIcon;
  return undefined;
}

function createMainWindow() {
  const icon = getWindowIconPath();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    resizable: true,
    backgroundColor: '#0B1020',
    title: 'ORYVIA — Your World. Your Life. Your Space.',
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const startUrl = pendingDeepLinkSection
    ? `${desktopOrigin}/?section=${encodeURIComponent(pendingDeepLinkSection)}`
    : desktopOrigin;
  pendingDeepLinkSection = null;
  void mainWindow.loadURL(startUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('oryvia:getDesktopInfo', async () => ({
  version: app.getVersion(),
  platform: process.platform,
  arch: process.arch,
  isPackaged: app.isPackaged,
  protocol: 'oryvia',
  online: net.isOnline(),
}));

ipcMain.handle('oryvia:openExternal', async (_event, target: string) => {
  if (!target || typeof target !== 'string') return { ok: false, message: 'Invalid target' };
  const trimmed = target.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'steam:') {
      await shell.openExternal(trimmed);
      return { ok: true };
    }
    return { ok: false, message: 'Unsupported URI protocol' };
  } catch {
    const resolved = path.resolve(trimmed);
    if (fs.existsSync(resolved)) {
      const err = await shell.openPath(resolved);
      return err ? { ok: false, message: err } : { ok: true };
    }
    return { ok: false, message: 'Target path does not exist on this computer.' };
  }
});

ipcMain.handle('oryvia:setWallpaper', async (_event, filePath: string) => {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'OS desktop wallpaper switching requires Windows.' };
  }
  if (!filePath || typeof filePath !== 'string') {
    return { ok: false, message: 'Invalid wallpaper path' };
  }
  const allowedExt = /\.(png|jpe?g|bmp|webp)$/i;
  const distAssetsDir = path.resolve(__dirname, '../dist/src/assets/images');
  const srcAssetsDir = path.resolve(__dirname, '../src/assets/images');
  const cleanedRel = filePath.replace(/^\/+/, '');
  const candidate = filePath.startsWith('/src/assets/images/')
    ? path.resolve(__dirname, '../dist', cleanedRel)
    : path.resolve(filePath);

  const inAllowedAssetDir =
    candidate.startsWith(distAssetsDir + path.sep) || candidate.startsWith(srcAssetsDir + path.sep);
  const targetPath = inAllowedAssetDir ? candidate : path.resolve(filePath);

  if (!allowedExt.test(targetPath) || !fs.existsSync(targetPath)) {
    return {
      ok: true,
      message: 'Applied inside ORYVIA workspace (local Windows path required for OS desktop lock/wallpaper).',
    };
  }

  return new Promise<{ ok: boolean; message?: string }>((resolve) => {
    const psScript = `
      Add-Type -TypeDefinition @"
      using System.Runtime.InteropServices;
      public class WallpaperSetter {
        [DllImport("user32.dll", CharSet=CharSet.Auto)]
        public static extern int SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);
      }
"@;
      [WallpaperSetter]::SystemParametersInfo(20, 0, $args[0], 3) | Out-Null
    `;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', psScript, targetPath],
      (err) => {
        if (err) {
          resolve({ ok: false, message: err.message });
        } else {
          resolve({ ok: true });
        }
      },
    );
  });
});

ipcMain.handle('oryvia:spawnWidgetWindow', async (_event, widgetId: string) => {
  if (!widgetId || !/^[a-zA-Z0-9_-]{1,64}$/.test(widgetId)) {
    return { ok: false, message: 'Invalid widget identifier' };
  }
  if (widgetWindows.has(widgetId)) {
    widgetWindows.get(widgetId)?.focus();
    return { ok: true };
  }
  const win = new BrowserWindow({
    width: 340,
    height: 240,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  void win.loadURL(`${desktopOrigin}/?floatingWidget=${encodeURIComponent(widgetId)}`);
  win.on('closed', () => widgetWindows.delete(widgetId));
  widgetWindows.set(widgetId, win);
  return { ok: true };
});

ipcMain.handle('oryvia:powerAction', async (_event, action: 'lock' | 'restart' | 'shutdown') => {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'Power commands are restricted to Windows hosts.' };
  }
  if (action === 'lock') {
    execFile('rundll32.exe', ['user32.dll,LockWorkStation']);
    return { ok: true };
  }
  if (action === 'restart') {
    execFile('shutdown.exe', ['/r', '/t', '5']);
    return { ok: true };
  }
  if (action === 'shutdown') {
    execFile('shutdown.exe', ['/s', '/t', '5']);
    return { ok: true };
  }
  return { ok: false, message: 'Unsupported power action' };
});

// Single-instance lock + custom oryvia:// protocol registration
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('oryvia', process.execPath, [path.resolve(process.argv[1])]);
  } else {
    app.setAsDefaultProtocolClient('oryvia');
  }

  const initialProtocolArg = process.argv.find((arg) => arg.startsWith('oryvia://'));
  if (initialProtocolArg) {
    const parsed = parseOryviaProtocolUrl(initialProtocolArg);
    if (parsed?.section) pendingDeepLinkSection = parsed.section;
  }

  app.on('second-instance', (_event, commandLine) => {
    const deepUrl = commandLine.find((arg) => arg.startsWith('oryvia://'));
    if (deepUrl) {
      dispatchDeepLink(deepUrl);
    } else if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.on('open-url', (event, url) => {
    event.preventDefault();
    dispatchDeepLink(url);
  });

  app.whenReady().then(async () => {
    if (app.isPackaged) {
      desktopOrigin = await startPackagedLocalServer();
    }
    createMainWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (localServer) {
      localServer.close();
      localServer = null;
    }
    if (process.platform !== 'darwin') app.quit();
  });
}
