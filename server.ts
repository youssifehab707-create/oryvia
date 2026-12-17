import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  // Real host telemetry endpoint using Node.js OS & filesystem APIs
  app.get('/api/system/metrics', async (_req, res) => {
    try {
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

      let diskTotalBytes = 0;
      let diskFreeBytes = 0;
      try {
        const stats = await fs.promises.statfs(process.cwd());
        diskTotalBytes = stats.bsize * stats.blocks;
        diskFreeBytes = stats.bsize * stats.bfree;
      } catch {
        diskTotalBytes = 0;
        diskFreeBytes = 0;
      }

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

      res.json({
        platform: os.platform(),
        arch: os.arch(),
        hostname: os.hostname(),
        uptimeSeconds: Math.round(os.uptime()),
        cpuModel: cpus[0]?.model || 'Host CPU',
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
          totalBytes: diskTotalBytes,
          freeBytes: diskFreeBytes,
          usedBytes: Math.max(0, diskTotalBytes - diskFreeBytes),
          usedPercent: diskTotalBytes > 0 ? Math.round(((diskTotalBytes - diskFreeBytes) / diskTotalBytes) * 100) : 0,
        },
        network: {
          interfaces: activeInterfaces,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to collect system metrics' });
    }
  });

  // Live Weather endpoint via Open-Meteo (SSRF-safe fixed host with validated numeric coordinates)
  app.get('/api/weather', async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        res.status(400).json({ error: 'Valid numeric lat (-90..90) and lon (-180..180) are required.' });
        return;
      }

      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', lat.toFixed(4));
      url.searchParams.set('longitude', lon.toFixed(4));
      url.searchParams.set('current', 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day');
      url.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min');
      url.searchParams.set('timezone', 'auto');
      url.searchParams.set('forecast_days', '5');

      const upstream = await fetch(url.toString(), { signal: AbortSignal.timeout(7000) });
      if (!upstream.ok) {
        res.status(502).json({ error: `Weather upstream returned ${upstream.status}` });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Weather service unavailable' });
    }
  });

  // Real Windows desktop installer availability check (local release/ or validated public GitHub repo)
  app.get('/api/desktop/release-status', async (req, res) => {
    let appVersion = '1.0.0';
    try {
      const pkgRaw = await fs.promises.readFile(path.resolve(__dirname, 'package.json'), 'utf8');
      const pkgJson = JSON.parse(pkgRaw) as { version?: string };
      if (pkgJson.version) appVersion = pkgJson.version;
    } catch {
      // keep 1.0.0 default
    }

    const expectedArtifact = `ORYVIA-Setup-${appVersion}.exe`;
    const supportedOs = 'Windows 10 / Windows 11 (x64)';

    // 1. Check local release/ directory for an actually compiled .exe installer
    const releaseDir = path.resolve(__dirname, 'release');
    try {
      if (fs.existsSync(releaseDir)) {
        const entries = await fs.promises.readdir(releaseDir);
        const exeName = entries.find((name) => name.toLowerCase().endsWith('.exe'));
        if (exeName) {
          const fullPath = path.resolve(releaseDir, exeName);
          if (fullPath.startsWith(releaseDir + path.sep)) {
            const stat = await fs.promises.stat(fullPath);
            if (stat.isFile() && stat.size > 0) {
              res.json({
                available: true,
                version: appVersion,
                assetName: exeName,
                expectedArtifact,
                sizeBytes: stat.size,
                downloadUrl: `/api/desktop/download/${encodeURIComponent(exeName)}`,
                supportedOs,
                source: 'local-release',
                publishedAt: stat.mtime.toISOString(),
              });
              return;
            }
          }
        }
      }
    } catch {
      // Fall through to GitHub Release lookup if configured
    }

    const normalizeGitHubRepo = (rawInput: string): string | null => {
      let cleaned = rawInput.replace(/^['"]|['"]$/g, '').trim();
      if (!cleaned) return null;
      if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
        try {
          const parsed = new URL(cleaned);
          const host = parsed.hostname.toLowerCase();
          if (host !== 'github.com' && host !== 'www.github.com') {
            return null;
          }
          const parts = parsed.pathname.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '').split('/');
          if (parts.length < 2) return null;
          cleaned = `${parts[0]}/${parts[1]}`;
        } catch {
          return null;
        }
      } else if (cleaned.toLowerCase().startsWith('github.com/')) {
        const parts = cleaned
          .slice('github.com/'.length)
          .replace(/^\/+|\/+$/g, '')
          .replace(/\.git$/i, '')
          .split('/');
        if (parts.length < 2) return null;
        cleaned = `${parts[0]}/${parts[1]}`;
      } else {
        cleaned = cleaned.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
      }
      return /^[a-zA-Z0-9_.-]{1,64}\/[a-zA-Z0-9_.-]{1,100}$/.test(cleaned) ? cleaned : null;
    };

    // 2. Check optional GitHub Release repository
    const queryRepoRaw = typeof req.query.repo === 'string' ? req.query.repo.trim() : '';
    const envRepoRaw = (process.env.ORYVIA_GITHUB_REPO || '').trim();

    if (queryRepoRaw && !normalizeGitHubRepo(queryRepoRaw)) {
      res.status(400).json({
        available: false,
        version: appVersion,
        expectedArtifact,
        supportedOs,
        error: 'Repository must be formatted as owner/repo or https://github.com/owner/repo.',
      });
      return;
    }

    const cleaned = normalizeGitHubRepo(queryRepoRaw) || normalizeGitHubRepo(envRepoRaw);

    if (cleaned) {

      try {
        const ghUrl = `https://api.github.com/repos/${cleaned}/releases/latest`;
        const upstream = await fetch(ghUrl, {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'oryvia-desktop-release-check',
          },
          signal: AbortSignal.timeout(6000),
        });

        if (upstream.ok) {
          const release = (await upstream.json()) as {
            tag_name?: string;
            html_url?: string;
            published_at?: string;
            body?: string;
            assets?: Array<{ name?: string; size?: number; browser_download_url?: string }>;
          };
          const exeAsset = release.assets?.find(
            (a) =>
              typeof a.name === 'string' &&
              a.name.toLowerCase().endsWith('.exe') &&
              typeof a.browser_download_url === 'string' &&
              (a.browser_download_url.startsWith('https://github.com/') ||
                a.browser_download_url.startsWith('https://objects.githubusercontent.com/')),
          );

          if (exeAsset && exeAsset.browser_download_url) {
            res.json({
              available: true,
              version: release.tag_name?.replace(/^v/i, '') || appVersion,
              assetName: exeAsset.name,
              expectedArtifact,
              sizeBytes: typeof exeAsset.size === 'number' ? exeAsset.size : null,
              downloadUrl: exeAsset.browser_download_url,
              releaseUrl: release.html_url || null,
              publishedAt: release.published_at || null,
              releaseNotes: release.body || null,
              repoChecked: cleaned,
              supportedOs,
              source: 'github-release',
            });
            return;
          }

          res.json({
            available: false,
            version: release.tag_name?.replace(/^v/i, '') || appVersion,
            expectedArtifact,
            supportedOs,
            repoChecked: cleaned,
            releaseUrl: release.html_url || `https://github.com/${cleaned}/releases`,
            source: 'github-release',
            message: 'Latest GitHub Release found, but it does not contain a Windows .exe installer asset yet.',
          });
          return;
        }

        res.json({
          available: false,
          version: appVersion,
          expectedArtifact,
          supportedOs,
          repoChecked: cleaned,
          releaseUrl: `https://github.com/${cleaned}/releases`,
          source: 'github-release',
          message:
            upstream.status === 404
              ? `No published GitHub Release found yet on ${cleaned}. Push a v1.0.0 tag or run the Windows GitHub Actions workflow.`
              : `GitHub Releases check returned HTTP ${upstream.status} for ${cleaned}.`,
        });
        return;
      } catch {
        // Return honest unavailable state if GitHub lookup fails or is offline
      }
    }

    res.json({
      available: false,
      version: appVersion,
      expectedArtifact,
      supportedOs,
      repoChecked: null,
      source: 'none',
      message: 'No compiled Windows installer (.exe) has been published yet.',
    });
  });

  // Confined installer file download route (only serves verified existing .exe inside release/)
  app.get('/api/desktop/download/:filename', async (req, res) => {
    const filename = path.basename(req.params.filename || '');
    if (!filename || !/^[a-zA-Z0-9._-]+\.exe$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid installer filename' });
      return;
    }
    const releaseDir = path.resolve(__dirname, 'release');
    const fullPath = path.resolve(releaseDir, filename);
    if (!fullPath.startsWith(releaseDir + path.sep) || !fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Installer not found' });
      return;
    }
    res.download(fullPath, filename);
  });

  // Gemini AI Assistant endpoint using @google/genai Interactions API
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in server secrets. Configure GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        message?: string;
        assistantName?: string;
        language?: 'ar' | 'en';
        history?: Array<{ role: 'user' | 'assistant'; text: string }>;
        workspaceContext?: {
          notesSummary?: string;
          projectsSummary?: string;
          tasksSummary?: string;
          eventsSummary?: string;
        };
        attachment?: {
          name: string;
          mimeType: string;
          base64Data: string;
        };
      };

      const message = typeof body?.message === 'string' ? body.message.trim() : '';
      if (!message && !body?.attachment) {
        res.status(400).json({ error: 'Message or attachment is required.' });
        return;
      }

      const assistantName = typeof body?.assistantName === 'string' && body.assistantName.trim()
        ? body.assistantName.trim().slice(0, 40)
        : 'ORYVIA';
      const language = body?.language === 'en' ? 'en' : 'ar';

      const ctxParts: string[] = [];
      if (body?.workspaceContext?.notesSummary) ctxParts.push(`User Notes:\n${body.workspaceContext.notesSummary}`);
      if (body?.workspaceContext?.projectsSummary) ctxParts.push(`User Projects:\n${body.workspaceContext.projectsSummary}`);
      if (body?.workspaceContext?.tasksSummary) ctxParts.push(`User Tasks:\n${body.workspaceContext.tasksSummary}`);
      if (body?.workspaceContext?.eventsSummary) ctxParts.push(`Upcoming Events:\n${body.workspaceContext.eventsSummary}`);

      const systemInstruction = [
        `You are ${assistantName}, the integrated personal desktop assistant inside ORYVIA ("Your World. Your Life. Your Space.").`,
        language === 'ar'
          ? 'Respond primarily in clear, natural Arabic unless the user writes in English or requests translation.'
          : 'Respond primarily in clear, natural English unless the user writes in Arabic or requests translation.',
        'You help summarize documents and PDFs, explain text, translate between Arabic and English, organize notes, tasks, and projects, and suggest practical productivity improvements.',
        'When the user asks you to create a note, create a task, or toggle focus mode/theme, include a concise proposed action JSON block inside ```oryvia-action ... ``` ONLY if actionable, knowing the user will explicitly click Approve in the UI before any change executes.',
        'Never invent system telemetry, file changes, or religious quotations.',
        ctxParts.length > 0 ? `\nPermitted Workspace Context:\n${ctxParts.join('\n\n')}` : '',
      ].filter(Boolean).join('\n');

      const history = Array.isArray(body?.history) ? body.history.slice(-8) : [];
      const historyBlock = history.length > 0
        ? history.map((h) => `${h.role === 'user' ? 'User' : assistantName}: ${h.text}`).join('\n')
        : '';

      const promptText = historyBlock
        ? `Conversation so far:\n${historyBlock}\n\nCurrent request:\n${message || 'Analyze the attached file.'}`
        : (message || 'Analyze and summarize the attached file.');

      const contentBlocks: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'document'; mime_type: string; data: string }
      > = [];

      if (body?.attachment && body.attachment.base64Data && body.attachment.mimeType) {
        const mime = body.attachment.mimeType;
        if (mime.startsWith('image/')) {
          contentBlocks.push({
            type: 'image',
            mime_type: mime,
            data: body.attachment.base64Data,
          });
        } else if (mime === 'application/pdf') {
          contentBlocks.push({
            type: 'document',
            mime_type: 'application/pdf',
            data: body.attachment.base64Data,
          });
        } else {
          const decodedText = Buffer.from(body.attachment.base64Data, 'base64').toString('utf8').slice(0, 24000);
          contentBlocks.push({
            type: 'text',
            text: `Attached file (${body.attachment.name}):\n${decodedText}`,
          });
        }
      }

      contentBlocks.push({ type: 'text', text: promptText });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: contentBlocks.length === 1 ? promptText : contentBlocks,
        system_instruction: systemInstruction,
        store: false,
      });

      const reply = interaction.output_text?.trim() || '';
      res.json({ reply });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed';
      res.status(502).json({ error: msg });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ORYVIA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ORYVIA server:', err);
  process.exit(1);
});
