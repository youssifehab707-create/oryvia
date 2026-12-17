import { useMemo, useState } from 'react';
import {
  Disc3,
  FolderPlus,
  Heart,
  Minimize2,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { saveBlobAsset } from '../../core/storage/localDb';
import type { MusicTrack } from '../../core/types';

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function MusicCenterView() {
  const {
    state,
    updateState,
    activeTrack,
    isPlaying,
    audioProgress,
    volume,
    shuffle,
    repeatMode,
    miniPlayerOpen,
    setMiniPlayerOpen,
    eqBands,
    setEqBands,
    playTrack,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekAudio,
    setAudioVolume,
    setShuffle,
    setRepeatMode,
    notify,
  } = useOryvia();

  const lang = state.preferences.language;
  const [tab, setTab] = useState<'all' | 'favorites' | 'recent' | 'albums' | 'playlists'>('all');
  const [search, setSearch] = useState('');
  const [showEq, setShowEq] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(state.playlists[0]?.id || null);

  const importAudioFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const validExt = /\.(mp3|wav|flac|aac|ogg|m4a|opus)$/i;
    const imported: MusicTrack[] = [];

    for (const file of Array.from(files)) {
      if (!file.type.startsWith('audio/') && !validExt.test(file.name)) continue;
      const key = `audio_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await saveBlobAsset(key, file);

      let duration = 0;
      try {
        const tmpUrl = URL.createObjectURL(file);
        duration = await new Promise<number>((resolve) => {
          const a = new Audio();
          a.preload = 'metadata';
          a.onloadedmetadata = () => {
            resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : 0);
            URL.revokeObjectURL(tmpUrl);
          };
          a.onerror = () => {
            resolve(0);
            URL.revokeObjectURL(tmpUrl);
          };
          a.src = tmpUrl;
        });
      } catch {
        duration = 0;
      }

      const base = file.name.replace(/\.[^.]+$/, '');
      const parts = base.split(' - ');
      imported.push({
        id: `trk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: parts.length > 1 ? parts.slice(1).join(' - ').trim() : base,
        artist: parts.length > 1 ? parts[0].trim() : lang === 'ar' ? 'ملف محلي' : 'Local Library',
        album: lang === 'ar' ? 'مستورد محلياً' : 'Local Import',
        durationSec: duration,
        sourceType: 'local-file',
        mimeType: file.type || 'audio/mpeg',
        indexedDbKey: key,
        favorite: false,
        addedAt: new Date().toISOString(),
      });
    }

    if (imported.length > 0) {
      updateState((prev) => ({ ...prev, tracks: [...imported, ...prev.tracks] }));
      notify(
        lang === 'ar' ? `تم استيراد ${imported.length} مقطع صوتي` : `Imported ${imported.length} audio track(s)`,
        'success',
      );
    } else {
      notify(lang === 'ar' ? 'لم يتم العثور على ملفات صوتية مدعومة' : 'No supported audio files found', 'info');
    }
  };

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = state.tracks;
    if (tab === 'favorites') list = list.filter((t) => t.favorite);
    if (tab === 'recent') {
      list = [...list]
        .filter((t) => Boolean(t.lastPlayedAt))
        .sort((a, b) => (b.lastPlayedAt || '').localeCompare(a.lastPlayedAt || ''));
    }
    if (tab === 'playlists' && selectedPlaylistId) {
      const pl = state.playlists.find((p) => p.id === selectedPlaylistId);
      list = pl ? list.filter((t) => pl.trackIds.includes(t.id)) : [];
    }
    if (!q) return list;
    return list.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q),
    );
  }, [state.tracks, state.playlists, tab, selectedPlaylistId, search]);

  const albums = useMemo(() => {
    const map = new Map<string, { album: string; artist: string; count: number }>();
    state.tracks.forEach((t) => {
      const existing = map.get(t.album);
      if (existing) existing.count += 1;
      else map.set(t.album, { album: t.album, artist: t.artist, count: 1 });
    });
    return Array.from(map.values());
  }, [state.tracks]);

  const toggleFavorite = (id: string) => {
    updateState((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === id ? { ...t, favorite: !t.favorite } : t)),
    }));
  };

  const createPlaylist = () => {
    if (!newPlaylistName.trim()) return;
    const id = `pl_${Date.now()}`;
    updateState((prev) => ({
      ...prev,
      playlists: [
        ...prev.playlists,
        {
          id,
          name: newPlaylistName.trim(),
          trackIds: activeTrack ? [activeTrack.id] : [],
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setSelectedPlaylistId(id);
    setNewPlaylistName('');
  };

  const addToSelectedPlaylist = (trackId: string) => {
    if (!selectedPlaylistId) return;
    updateState((prev) => ({
      ...prev,
      playlists: prev.playlists.map((p) =>
        p.id === selectedPlaylistId && !p.trackIds.includes(trackId)
          ? { ...p, trackIds: [...p.trackIds, trackId] }
          : p,
      ),
    }));
    notify(lang === 'ar' ? 'تمت الإضافة إلى قائمة التشغيل' : 'Added to playlist', 'success');
  };

  const deleteTrack = (id: string) => {
    updateState((prev) => ({
      ...prev,
      tracks: prev.tracks.filter((t) => t.id !== id),
    }));
  };

  const duration = audioProgress.duration || activeTrack?.durationSec || 0;
  const currentTime = Math.min(duration, audioProgress.currentTime);

  return (
    <div className="space-y-5 pb-24">
      {/* Top Import & Search Controls */}
      <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold flex items-center gap-2 cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'استيراد ملفات صوتية' : 'Import Audio Files'}</span>
            <input
              type="file"
              accept="audio/*,.mp3,.wav,.flac,.aac,.ogg,.m4a"
              multiple
              className="hidden"
              onChange={(e) => void importAudioFiles(e.target.files)}
            />
          </label>

          <label className="px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs font-medium flex items-center gap-2 cursor-pointer">
            <FolderPlus className="w-4 h-4 text-[#8172B5]" />
            <span>{lang === 'ar' ? 'استيراد مجلد موسيقى' : 'Import Music Folder'}</span>
            <input
              type="file"
              multiple
              webkitdirectory=""
              className="hidden"
              onChange={(e) => void importAudioFiles(e.target.files)}
            />
          </label>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
            <Search className="w-3.5 h-3.5 text-[#A5AEC1]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث في المكتبة...' : 'Search tracks, artists, albums...'}
              className="flex-1 bg-transparent text-xs outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setMiniPlayerOpen(!miniPlayerOpen)}
            className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 ${
              miniPlayerOpen ? 'border-[#D6B66D] text-[#D6B66D]' : 'border-black/10 dark:border-white/10'
            }`}
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'مشغل مصغر' : 'Mini'}</span>
          </button>
        </div>
      </div>

      {/* Active Player Deck */}
      <div className="oryvia-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl bg-[#18243A] border border-[#D6B66D]/30 flex items-center justify-center shrink-0">
              <Disc3 className={`w-8 h-8 text-[#D6B66D] ${isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold truncate">{activeTrack?.title || '—'}</div>
              <div className="text-xs text-[#535C73] dark:text-[#A5AEC1] truncate">
                {activeTrack ? `${activeTrack.artist} · ${activeTrack.album}` : ''}
              </div>
              <div className="text-[11px] text-[#8172B5] mt-1">
                {lang === 'ar'
                  ? 'التكامل مع جلسات وسائط ويندوز (GSMTC) متاح في نسخة سطح المكتب Electron'
                  : 'Windows GSMTC external media control is active in the packaged Electron Windows runtime'}
              </div>
            </div>
          </div>

          {/* Transport Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShuffle(!shuffle)}
              className={`p-2 rounded-xl ${shuffle ? 'text-[#D6B66D] bg-[#D6B66D]/15' : 'text-[#535C73] dark:text-[#A5AEC1]'}`}
              title={lang === 'ar' ? 'تشغيل عشوائي' : 'Shuffle'}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void prevTrack()}
              className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void togglePlayPause()}
              className="w-11 h-11 rounded-full bg-[#D6B66D] text-[#0B1020] flex items-center justify-center shadow-lg"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => void nextTrack()}
              className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setRepeatMode(repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off')
              }
              className={`p-2 rounded-xl ${repeatMode !== 'off' ? 'text-[#D6B66D] bg-[#D6B66D]/15' : 'text-[#535C73] dark:text-[#A5AEC1]'}`}
              title={`Repeat: ${repeatMode}`}
            >
              {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Progress & Volume */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex-1 min-w-[220px] flex items-center gap-3">
            <span className="font-mono-tabular w-10 text-end">{formatDuration(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              value={currentTime}
              onChange={(e) => seekAudio(Number(e.target.value))}
              className="flex-1 accent-[#D6B66D]"
            />
            <span className="font-mono-tabular w-10">{formatDuration(duration)}</span>
          </div>

          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#D6B66D]" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={(e) => setAudioVolume(Number(e.target.value))}
              className="w-24 accent-[#D6B66D]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowEq((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
              showEq ? 'border-[#D6B66D] text-[#D6B66D]' : 'border-black/10 dark:border-white/10'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'المعادل الصوتي' : 'Equalizer'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLyrics((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border ${
              showLyrics ? 'border-[#8172B5] text-[#8172B5]' : 'border-black/10 dark:border-white/10'
            }`}
          >
            {lang === 'ar' ? 'كلمات الأغنية' : 'Lyrics'}
          </button>
        </div>

        {/* 5-Band Real Web Audio Equalizer */}
        {showEq && (
          <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold">{lang === 'ar' ? 'معادل الترددات (5 نطاقات)' : '5-Band Hardware Equalizer'}</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Flat', vals: { sub60: 0, low230: 0, mid910: 0, high3600: 0, air14000: 0 } },
                  { label: 'Deep Bass', vals: { sub60: 6, low230: 4, mid910: -1, high3600: 1, air14000: 2 } },
                  { label: 'Vocal', vals: { sub60: -2, low230: 0, mid910: 4, high3600: 3, air14000: 1 } },
                  { label: 'Luxury Warm', vals: { sub60: 3, low230: 2, mid910: 0, high3600: 2, air14000: 3 } },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setEqBands(preset.vals)}
                    className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-[#D6B66D]/20"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-5 gap-3 text-center text-xs">
              {(
                [
                  ['sub60', '60 Hz'],
                  ['low230', '230 Hz'],
                  ['mid910', '910 Hz'],
                  ['high3600', '3.6 kHz'],
                  ['air14000', '14 kHz'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 space-y-1.5">
                  <div className="font-mono-tabular text-[#D6B66D]">{eqBands[key] > 0 ? `+${eqBands[key]}` : eqBands[key]} dB</div>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={eqBands[key]}
                    onChange={(e) => setEqBands({ ...eqBands, [key]: Number(e.target.value) })}
                    className="w-full accent-[#D6B66D]"
                  />
                  <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1]">{label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Lyrics Panel */}
        {showLyrics && activeTrack && (
          <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-2 text-xs">
            <div className="font-semibold">{lang === 'ar' ? 'الكلمات / الوصف' : 'Track Lyrics / Notes'}</div>
            <textarea
              value={activeTrack.lyrics || ''}
              onChange={(e) => {
                const val = e.target.value;
                updateState((prev) => ({
                  ...prev,
                  tracks: prev.tracks.map((t) => (t.id === activeTrack.id ? { ...t, lyrics: val } : t)),
                }));
              }}
              placeholder={
                lang === 'ar'
                  ? 'لا توجد كلمات مدمجة لهذا المسار. يمكنك إضافة كلمات أو ملاحظاتك هنا...'
                  : 'No embedded lyrics available for this file. Paste or write lyrics here...'
              }
              rows={3}
              className="w-full p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
          </div>
        )}
      </div>

      {/* Library Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', lang === 'ar' ? 'جميع المقاطع' : 'All Tracks'],
              ['favorites', lang === 'ar' ? 'المفضلة' : 'Favorites'],
              ['recent', lang === 'ar' ? 'المشغلة مؤخراً' : 'Recently Played'],
              ['albums', lang === 'ar' ? 'الألبومات والفنانين' : 'Albums & Artists'],
              ['playlists', lang === 'ar' ? 'قوائم التشغيل' : 'Playlists'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${
                tab === id ? 'bg-[#D6B66D] text-[#0B1020]' : 'oryvia-glass text-[#535C73] dark:text-[#A5AEC1]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'playlists' && (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم قائمة جديدة...' : 'New playlist...'}
              className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs outline-none"
            />
            <button
              type="button"
              onClick={createPlaylist}
              className="px-3 py-1.5 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold"
            >
              {lang === 'ar' ? 'إنشاء' : 'Create'}
            </button>
          </div>
        )}
      </div>

      {tab === 'playlists' && (
        <div className="flex flex-wrap gap-2">
          {state.playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => setSelectedPlaylistId(pl.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                selectedPlaylistId === pl.id
                  ? 'border-[#D6B66D] bg-[#D6B66D]/15 text-[#D6B66D]'
                  : 'border-black/10 dark:border-white/10'
              }`}
            >
              {pl.name} ({pl.trackIds.length})
            </button>
          ))}
        </div>
      )}

      {tab === 'albums' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {albums.map((alb) => (
            <div key={alb.album} className="oryvia-glass rounded-2xl p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#D6B66D]/15 flex items-center justify-center text-[#D6B66D]">
                <Music className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{alb.album}</div>
                <div className="text-xs text-[#535C73] dark:text-[#A5AEC1] truncate">
                  {alb.artist} · {alb.count} {lang === 'ar' ? 'مقاطع' : 'tracks'}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="oryvia-glass rounded-2xl overflow-hidden divide-y divide-black/10 dark:divide-white/10">
          {filteredTracks.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#535C73] dark:text-[#A5AEC1]">
              {lang === 'ar' ? 'لا توجد مقاطع صوتية في هذا العرض.' : 'No tracks in this view.'}
            </div>
          ) : (
            filteredTracks.map((trk) => {
              const current = activeTrack?.id === trk.id;
              return (
                <div
                  key={trk.id}
                  className={`px-4 py-3 flex items-center justify-between gap-3 hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${
                    current ? 'bg-[#D6B66D]/10' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void playTrack(trk)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-start"
                  >
                    <div className="w-9 h-9 rounded-xl bg-black/10 dark:bg-white/10 flex items-center justify-center shrink-0 text-[#D6B66D]">
                      {current && isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{trk.title}</div>
                      <div className="text-xs text-[#535C73] dark:text-[#A5AEC1] truncate">
                        {trk.artist} · {trk.album}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0 text-xs">
                    <span className="font-mono-tabular text-[#535C73] dark:text-[#A5AEC1]">
                      {formatDuration(trk.durationSec)}
                    </span>
                    {selectedPlaylistId && (
                      <button
                        type="button"
                        onClick={() => addToSelectedPlaylist(trk.id)}
                        title={lang === 'ar' ? 'إضافة لقائمة التشغيل' : 'Add to playlist'}
                        className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleFavorite(trk.id)}
                      className={`p-1.5 rounded-lg ${trk.favorite ? 'text-[#D6B66D]' : 'text-[#A5AEC1]'}`}
                    >
                      <Heart className="w-4 h-4" fill={trk.favorite ? 'currentColor' : 'none'} />
                    </button>
                    {trk.sourceType === 'local-file' && (
                      <button
                        type="button"
                        onClick={() => deleteTrack(trk.id)}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
