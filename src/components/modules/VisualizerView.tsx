import { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { audioEngine } from '../../core/audio/audioEngine';
import { useOryvia } from '../../core/context/OryviaContext';

export function VisualizerView() {
  const { state, activeTrack, isPlaying, togglePlayPause, nextTrack, prevTrack } = useOryvia();
  const lang = state.preferences.language;
  const [mode, setMode] = useState<'bars' | 'waveform' | 'circular'>('bars');
  const [primaryColor, setPrimaryColor] = useState('#D6B66D');
  const [secondaryColor, setSecondaryColor] = useState('#8172B5');
  const [sensitivity, setSensitivity] = useState(1.2);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqData = new Uint8Array(128);
    const timeData = new Uint8Array(128);
    let rafId = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const hasFreq = audioEngine.getFrequencyData(freqData);
      const hasTime = audioEngine.getTimeDomainData(timeData);

      if (mode === 'bars') {
        const barCount = 64;
        const barWidth = w / barCount;
        for (let i = 0; i < barCount; i++) {
          const raw = hasFreq ? freqData[i] / 255 : 0;
          const level = Math.min(1, raw * sensitivity);
          const barH = Math.max(4, level * (h - 32));
          const grad = ctx.createLinearGradient(0, h - barH, 0, h);
          grad.addColorStop(0, primaryColor);
          grad.addColorStop(1, secondaryColor);
          ctx.fillStyle = grad;
          ctx.fillRect(i * barWidth + 2, h - barH, Math.max(2, barWidth - 4), barH);
        }
      } else if (mode === 'waveform') {
        ctx.lineWidth = 2.5;
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, secondaryColor);
        grad.addColorStop(0.5, primaryColor);
        grad.addColorStop(1, secondaryColor);
        ctx.strokeStyle = grad;
        ctx.beginPath();
        const slice = w / timeData.length;
        for (let i = 0; i < timeData.length; i++) {
          const sample = hasTime ? (timeData[i] - 128) / 128 : 0;
          const y = h / 2 + sample * (h * 0.4) * sensitivity;
          const x = i * slice;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Circular real-time FFT halo
        const cx = w / 2;
        const cy = h / 2;
        const radius = Math.min(w, h) * 0.24;
        const points = 72;
        for (let i = 0; i < points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const raw = hasFreq ? freqData[i % freqData.length] / 255 : 0;
          const len = 8 + raw * 95 * sensitivity;
          const x1 = cx + Math.cos(angle) * radius;
          const y1 = cy + Math.sin(angle) * radius;
          const x2 = cx + Math.cos(angle) * (radius + len);
          const y2 = cy + Math.sin(angle) * (radius + len);
          ctx.strokeStyle = i % 2 === 0 ? primaryColor : secondaryColor;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      if (isPlaying) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [mode, primaryColor, secondaryColor, sensitivity, isPlaying]);

  return (
    <div className="space-y-5 pb-24">
      <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['bars', lang === 'ar' ? 'أعمدة الطيف' : 'Spectrum Bars'],
              ['waveform', lang === 'ar' ? 'موجة صوتية' : 'Waveform'],
              ['circular', lang === 'ar' ? 'دائرة تفاعلية' : 'Circular Halo'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`px-3.5 py-2 rounded-xl font-semibold ${
                mode === id ? 'bg-[#D6B66D] text-[#0B1020]' : 'bg-black/5 dark:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5">
            <span>{lang === 'ar' ? 'اللون الرئيسي' : 'Primary'}</span>
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="w-7 h-7 rounded bg-transparent cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>{lang === 'ar' ? 'اللون الثانوي' : 'Secondary'}</span>
            <input
              type="color"
              value={secondaryColor}
              onChange={(e) => setSecondaryColor(e.target.value)}
              className="w-7 h-7 rounded bg-transparent cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-2">
            <span>{lang === 'ar' ? 'الحساسية' : 'Gain'}</span>
            <input
              type="range"
              min={0.5}
              max={2.2}
              step={0.1}
              value={sensitivity}
              onChange={(e) => setSensitivity(Number(e.target.value))}
              className="w-24 accent-[#D6B66D]"
            />
          </label>
        </div>
      </div>

      {/* Real Web Audio Canvas */}
      <div className="oryvia-glass rounded-2xl p-5 flex flex-col items-center justify-center gap-4">
        <canvas ref={canvasRef} width={960} height={380} className="w-full h-[340px] rounded-xl bg-[#0B1020]/70" />
        {!isPlaying && (
          <p className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
            {lang === 'ar'
              ? 'اضغط تشغيل لقراءة بيانات التردد الصوتية الفعلية عبر Web Audio API.'
              : 'Press Play to stream real-time FFT audio frequencies from Web Audio AnalyserNode.'}
          </p>
        )}

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => void prevTrack()}
            className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void togglePlayPause()}
            className="px-5 py-2.5 rounded-full bg-[#D6B66D] text-[#0B1020] font-semibold text-xs flex items-center gap-2"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{activeTrack?.title || 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => void nextTrack()}
            className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
