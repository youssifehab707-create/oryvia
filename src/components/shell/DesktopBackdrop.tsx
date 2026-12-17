import { useEffect, useRef, useState } from 'react';
import { useOryvia } from '../../core/context/OryviaContext';
import { getBlobAsset } from '../../core/storage/localDb';

export function DesktopBackdrop() {
  const { state } = useOryvia();
  const { activeWallpaperId, wallpaperScaling, wallpaperLiveEffect, wallpaperLiveSpeed, themeMode } =
    state.preferences;

  const activeWallpaper =
    state.wallpapers.find((w) => w.id === activeWallpaperId) || state.wallpapers[0];

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let revoked = false;
    let currentUrl: string | null = null;
    if (activeWallpaper?.sourceType === 'local-file' && activeWallpaper.indexedDbKey) {
      void getBlobAsset(activeWallpaper.indexedDbKey).then((blob) => {
        if (blob && !revoked) {
          currentUrl = URL.createObjectURL(blob);
          setBlobUrl(currentUrl);
        }
      });
    } else {
      setBlobUrl(null);
    }
    return () => {
      revoked = true;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [activeWallpaper?.id, activeWallpaper?.sourceType, activeWallpaper?.indexedDbKey]);

  useEffect(() => {
    if (wallpaperLiveEffect === 'none') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = wallpaperLiveEffect === 'starfield' ? 55 : 28;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.7 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.25,
      vy: wallpaperLiveEffect === 'particles' ? -(0.15 + Math.random() * 0.35) : (Math.random() - 0.5) * 0.15,
      alpha: 0.18 + Math.random() * 0.5,
      gold: Math.random() > 0.65,
    }));

    let phase = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const speed = Math.max(0.25, Math.min(2.5, wallpaperLiveSpeed));
      phase += 0.008 * speed;

      if (wallpaperLiveEffect === 'aurora') {
        const grad = ctx.createRadialGradient(
          canvas.width * (0.35 + 0.15 * Math.sin(phase)),
          canvas.height * (0.25 + 0.1 * Math.cos(phase * 0.7)),
          40,
          canvas.width * 0.5,
          canvas.height * 0.4,
          canvas.width * 0.65,
        );
        grad.addColorStop(0, 'rgba(129, 114, 181, 0.14)');
        grad.addColorStop(0.5, 'rgba(214, 182, 109, 0.07)');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        for (const p of particles) {
          p.x += p.vx * speed;
          p.y += p.vy * speed;
          if (p.x < 0) p.x = canvas.width;
          if (p.x > canvas.width) p.x = 0;
          if (p.y < 0) p.y = canvas.height;
          if (p.y > canvas.height) p.y = 0;

          const twinkle = wallpaperLiveEffect === 'starfield' ? 0.65 + 0.35 * Math.sin(phase * 2 + p.x) : 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = p.gold
            ? `rgba(214, 182, 109, ${p.alpha * twinkle})`
            : `rgba(244, 244, 247, ${p.alpha * 0.75 * twinkle})`;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [wallpaperLiveEffect, wallpaperLiveSpeed]);

  const imgSrc = blobUrl || activeWallpaper?.url;
  const objectClass =
    wallpaperScaling === 'contain'
      ? 'object-contain'
      : wallpaperScaling === 'fill'
        ? 'object-fill'
        : wallpaperScaling === 'center'
          ? 'object-none'
          : 'object-cover';

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden select-none pointer-events-none">
      {themeMode === 'light' ? (
        <div className="absolute inset-0 bg-[#F4F5F8]" />
      ) : (
        <div className="absolute inset-0 bg-[#0B1020]" />
      )}

      {imgSrc ? (
        <img
          src={imgSrc}
          alt={activeWallpaper?.titleEn || 'ORYVIA Backdrop'}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full ${objectClass} transition-opacity duration-500 ${
            themeMode === 'light' ? 'opacity-20' : 'opacity-45'
          }`}
        />
      ) : activeWallpaper?.gradientCss ? (
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            themeMode === 'light' ? 'opacity-25' : 'opacity-80'
          }`}
          style={{ background: activeWallpaper.gradientCss }}
        />
      ) : null}

      <div
        className={`absolute inset-0 ${
          themeMode === 'light'
            ? 'bg-gradient-to-b from-white/70 via-[#F4F5F8]/80 to-[#EAECEF]/95'
            : 'bg-gradient-to-b from-[#0B1020]/55 via-[#0B1020]/70 to-[#0B1020]/90'
        }`}
      />

      {wallpaperLiveEffect !== 'none' && (
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      )}
    </div>
  );
}
