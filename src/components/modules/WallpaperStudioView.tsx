import { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  Heart,
  History,
  ImagePlus,
  Monitor,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { getDesktopBridge } from '../../core/platform/desktopBridge';
import { getBlobAsset, saveBlobAsset } from '../../core/storage/localDb';
import type { WallpaperItem } from '../../core/types';

const CATEGORIES: Array<WallpaperItem['category'] | 'All'> = [
  'All',
  'Luxury',
  'Islamic',
  'Space',
  'Nature',
  'Minimal',
  'Technology',
  'Cars',
  'Gaming',
  'Abstract',
  'Anime',
  'Custom',
];

function WallpaperThumb({ item }: { item: WallpaperItem }) {
  const [url, setUrl] = useState<string | null>(item.url || null);

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (item.sourceType === 'local-file' && item.indexedDbKey) {
      void getBlobAsset(item.indexedDbKey).then((blob) => {
        if (blob && active) {
          objUrl = URL.createObjectURL(blob);
          setUrl(objUrl);
        }
      });
    } else {
      setUrl(item.url || null);
    }
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [item.id, item.sourceType, item.indexedDbKey, item.url]);

  if (url) {
    return (
      <img
        src={url}
        alt={item.titleEn}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    );
  }
  return <div className="w-full h-full" style={{ background: item.gradientCss || '#121A2D' }} />;
}

export function WallpaperStudioView() {
  const { state, updatePreferences, updateState, notify } = useOryvia();
  const lang = state.preferences.language;
  const [category, setCategory] = useState<WallpaperItem['category'] | 'All'>('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [previewItem, setPreviewItem] = useState<WallpaperItem | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedMonitor, setSelectedMonitor] = useState<'primary' | 'secondary'>('primary');

  const filtered = state.wallpapers.filter((w) => {
    if (favoritesOnly && !w.favorite) return false;
    if (category !== 'All' && w.category !== category) return false;
    return true;
  });

  const applyWallpaper = async (wp: WallpaperItem) => {
    const nowIso = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        activeWallpaperId: wp.id,
        updatedAt: nowIso,
      },
      wallpaperHistory: [
        { wallpaperId: wp.id, appliedAt: nowIso },
        ...prev.wallpaperHistory.filter((h) => h.wallpaperId !== wp.id).slice(0, 14),
      ],
    }));
    const bridge = getDesktopBridge();
    const res = await bridge.setSystemWallpaper?.(wp.url || wp.id);
    notify(
      bridge.isElectron
        ? lang === 'ar'
          ? 'تم تطبيق الخلفية على سطح المكتب'
          : 'Wallpaper applied to Windows desktop'
        : res?.message || (lang === 'ar' ? 'تم تطبيق الخلفية في مساحة ORYVIA' : 'Wallpaper applied in ORYVIA workspace'),
      'success',
    );
  };

  const toggleFavorite = (id: string) => {
    updateState((prev) => ({
      ...prev,
      wallpapers: prev.wallpapers.map((w) => (w.id === id ? { ...w, favorite: !w.favorite } : w)),
    }));
  };

  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: WallpaperItem[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const key = `wp_blob_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await saveBlobAsset(key, file);
      added.push({
        id: `wp_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        titleAr: file.name.replace(/\.[^.]+$/, ''),
        titleEn: file.name.replace(/\.[^.]+$/, ''),
        category: 'Custom',
        resolution: `${window.screen.width * window.devicePixelRatio} × ${window.screen.height * window.devicePixelRatio}`,
        sourceType: 'local-file',
        indexedDbKey: key,
        favorite: false,
        playlistIds: [],
      });
    }
    if (added.length > 0) {
      updateState((prev) => ({ ...prev, wallpapers: [...added, ...prev.wallpapers] }));
      notify(
        lang === 'ar' ? `تم استيراد ${added.length} خلفية بنجاح` : `Imported ${added.length} wallpaper(s)`,
        'success',
      );
    }
  };

  const removeCustomWallpaper = (id: string) => {
    updateState((prev) => ({
      ...prev,
      wallpapers: prev.wallpapers.filter((w) => w.id !== id),
      preferences: {
        ...prev.preferences,
        activeWallpaperId:
          prev.preferences.activeWallpaperId === id ? prev.wallpapers[0]?.id || '' : prev.preferences.activeWallpaperId,
      },
    }));
  };

  const createPlaylist = () => {
    if (!newPlaylistName.trim()) return;
    updateState((prev) => ({
      ...prev,
      wallpaperPlaylists: [
        ...prev.wallpaperPlaylists,
        {
          id: `wpl_${Date.now()}`,
          name: newPlaylistName.trim(),
          wallpaperIds: [prev.preferences.activeWallpaperId],
        },
      ],
    }));
    setNewPlaylistName('');
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Controls bar */}
      <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90">
            <ImagePlus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'استيراد من الجهاز' : 'Import Local Images'}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => void handleImportFiles(e.target.files)}
            />
          </label>

          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
              favoritesOnly
                ? 'border-[#D6B66D] bg-[#D6B66D]/15 text-[#D6B66D]'
                : 'border-black/10 dark:border-white/10'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'المفضلة' : 'Favorites'}</span>
          </button>
        </div>

        {/* Display, Rotation, Scaling, and Live Effects */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <Monitor className="w-3.5 h-3.5 text-[#8172B5]" />
            <select
              value={selectedMonitor}
              onChange={(e) => setSelectedMonitor(e.target.value as 'primary' | 'secondary')}
              className="px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            >
              <option value="primary">
                {lang === 'ar'
                  ? `الشاشة الرئيسية (${window.screen.width}×${window.screen.height})`
                  : `Primary Display (${window.screen.width}×${window.screen.height})`}
              </option>
              <option value="secondary">{lang === 'ar' ? 'الشاشة الثانوية (Electron)' : 'Secondary Display (Electron)'}</option>
            </select>
          </div>

          <select
            value={state.preferences.wallpaperScaling}
            onChange={(e) =>
              updatePreferences({ wallpaperScaling: e.target.value as 'cover' | 'contain' | 'fill' | 'center' })
            }
            className="px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
          >
            <option value="cover">{lang === 'ar' ? 'ملء متناسب (Cover)' : 'Cover'}</option>
            <option value="contain">{lang === 'ar' ? 'احتواء كامل (Contain)' : 'Contain'}</option>
            <option value="fill">{lang === 'ar' ? 'تمديد (Fill)' : 'Stretch Fill'}</option>
            <option value="center">{lang === 'ar' ? 'توسيط (Center)' : 'Center'}</option>
          </select>

          <select
            value={state.preferences.wallpaperRotation}
            onChange={(e) => updatePreferences({ wallpaperRotation: e.target.value as 'off' | 'hourly' | 'daily' })}
            className="px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
          >
            <option value="off">{lang === 'ar' ? 'تدوير تلقائي: متوقف' : 'Rotation: Off'}</option>
            <option value="hourly">{lang === 'ar' ? 'تغيير كل ساعة' : 'Rotate Hourly'}</option>
            <option value="daily">{lang === 'ar' ? 'تغيير يومي' : 'Rotate Daily'}</option>
          </select>
        </div>
      </div>

      {/* Live Wallpaper Animation Controls */}
      <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#D6B66D]" />
          <span className="font-semibold">{lang === 'ar' ? 'مؤثرات الخلفية الحية' : 'Live Wallpaper Effect'}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['none', 'starfield', 'aurora', 'particles'] as const).map((eff) => (
            <button
              key={eff}
              type="button"
              onClick={() => updatePreferences({ wallpaperLiveEffect: eff })}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                state.preferences.wallpaperLiveEffect === eff
                  ? 'bg-[#D6B66D] text-[#0B1020]'
                  : 'bg-black/5 dark:bg-white/5'
              }`}
            >
              {eff === 'none'
                ? lang === 'ar'
                  ? 'ثابت'
                  : 'Static'
                : eff === 'starfield'
                  ? lang === 'ar'
                    ? 'نجوم متلألئة'
                    : 'Starfield'
                  : eff === 'aurora'
                    ? lang === 'ar'
                      ? 'شفق ليلي'
                      : 'Aurora'
                    : lang === 'ar'
                      ? 'جزيئات ذهبية'
                      : 'Golden Dust'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[#535C73] dark:text-[#A5AEC1]">{lang === 'ar' ? 'السرعة' : 'Speed'}</span>
          <input
            type="range"
            min="0.25"
            max="2.5"
            step="0.25"
            value={state.preferences.wallpaperLiveSpeed}
            onChange={(e) => updatePreferences({ wallpaperLiveSpeed: Number(e.target.value) })}
            className="accent-[#D6B66D]"
          />
          <span className="font-mono-tabular">{state.preferences.wallpaperLiveSpeed}×</span>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              category === cat
                ? 'bg-[#D6B66D] text-[#0B1020]'
                : 'oryvia-glass text-[#535C73] dark:text-[#A5AEC1] hover:text-[#101524] dark:hover:text-[#F4F4F7]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Wallpaper Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((wp) => {
          const isActive = state.preferences.activeWallpaperId === wp.id;
          return (
            <div
              key={wp.id}
              className={`oryvia-glass rounded-2xl overflow-hidden flex flex-col border ${
                isActive ? 'border-[#D6B66D]' : 'border-black/10 dark:border-white/10'
              }`}
            >
              <div className="relative aspect-video bg-[#0B1020] overflow-hidden">
                <WallpaperThumb item={wp} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <div className="absolute bottom-3 start-3 end-3 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{lang === 'ar' ? wp.titleAr : wp.titleEn}</div>
                    <div className="text-[11px] text-white/75 font-mono-tabular">
                      {wp.category} · {wp.resolution}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(wp.id)}
                    className={`p-1.5 rounded-lg bg-black/40 ${wp.favorite ? 'text-[#D6B66D]' : 'text-white/80'}`}
                  >
                    <Heart className="w-4 h-4" fill={wp.favorite ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </div>

              <div className="p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void applyWallpaper(wp)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                      isActive ? 'bg-[#D6B66D] text-[#0B1020]' : 'bg-black/5 dark:bg-white/5 hover:bg-[#D6B66D]/20'
                    }`}
                  >
                    {isActive && <Check className="w-3.5 h-3.5" />}
                    <span>{isActive ? (lang === 'ar' ? 'نشطة' : 'Active') : lang === 'ar' ? 'تطبيق' : 'Apply'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(wp)}
                    className="p-1.5 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10"
                    title={lang === 'ar' ? 'معاينة' : 'Preview'}
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
                {wp.sourceType === 'local-file' && (
                  <button
                    type="button"
                    onClick={() => removeCustomWallpaper(wp.id)}
                    className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Playlists & History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="oryvia-glass rounded-2xl p-4 space-y-3">
          <div className="text-sm font-semibold">
            {lang === 'ar' ? 'قوائم الخلفيات المخصصة' : 'Custom Wallpaper Playlists'}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم القائمة الجديدة...' : 'New playlist name...'}
              className="flex-1 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs outline-none"
            />
            <button
              type="button"
              onClick={createPlaylist}
              className="px-3 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إنشاء' : 'Create'}</span>
            </button>
          </div>
          <div className="space-y-1.5 text-xs">
            {state.wallpaperPlaylists.map((pl) => (
              <div key={pl.id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5">
                <span className="font-medium">{pl.name}</span>
                <span className="font-mono-tabular text-[#535C73] dark:text-[#A5AEC1]">
                  {pl.wallpaperIds.length} {lang === 'ar' ? 'خلفيات' : 'items'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="oryvia-glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <History className="w-4 h-4 text-[#8172B5]" />
            <span>{lang === 'ar' ? 'سجل الخلفيات المستخدمة' : 'Wallpaper History'}</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {state.wallpaperHistory.slice(0, 6).map((h, i) => {
              const wp = state.wallpapers.find((w) => w.id === h.wallpaperId);
              if (!wp) return null;
              return (
                <div
                  key={`${h.wallpaperId}_${i}`}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5"
                >
                  <span className="truncate font-medium">{lang === 'ar' ? wp.titleAr : wp.titleEn}</span>
                  <button
                    type="button"
                    onClick={() => void applyWallpaper(wp)}
                    className="text-[#D6B66D] hover:underline shrink-0"
                  >
                    {lang === 'ar' ? 'استعادة' : 'Reapply'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-4xl oryvia-surface rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-video relative">
              <WallpaperThumb item={previewItem} />
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="absolute top-3 end-3 p-2 rounded-full bg-black/60 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-between">
              <div>
                <div className="font-semibold">{lang === 'ar' ? previewItem.titleAr : previewItem.titleEn}</div>
                <div className="text-xs text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular">
                  {previewItem.category} · {previewItem.resolution}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void applyWallpaper(previewItem);
                  setPreviewItem(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold"
              >
                {lang === 'ar' ? 'تطبيق الخلفية' : 'Apply Wallpaper'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
