import { Maximize2, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';

export function MiniPlayer() {
  const {
    state,
    activeTrack,
    isPlaying,
    miniPlayerOpen,
    setMiniPlayerOpen,
    togglePlayPause,
    nextTrack,
    prevTrack,
    setActiveSection,
    audioProgress,
  } = useOryvia();

  if (!miniPlayerOpen || !activeTrack) return null;
  const lang = state.preferences.language;
  const pct =
    audioProgress.duration > 0
      ? Math.min(100, Math.round((audioProgress.currentTime / audioProgress.duration) * 100))
      : 0;

  return (
    <div className="fixed bottom-20 start-5 z-30 w-72 oryvia-glass rounded-2xl p-3.5 shadow-2xl space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">{activeTrack.title}</div>
          <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] truncate">{activeTrack.artist}</div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveSection('music')}
            title={lang === 'ar' ? 'توسيع المشغل' : 'Open Music Center'}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setMiniPlayerOpen(false)}
            title={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="h-1 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
        <div className="h-full bg-[#D6B66D] transition-all" style={{ width: `${pct}%` }} />
      </div>

      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => void prevTrack()}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
        >
          <SkipBack className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => void togglePlayPause()}
          className="w-9 h-9 rounded-full bg-[#D6B66D] text-[#0B1020] flex items-center justify-center"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => void nextTrack()}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
