import { useState } from 'react';
import { Gamepad2, Heart, Play, Plus, Search, Trash2, X } from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { getDesktopBridge } from '../../core/platform/desktopBridge';
import type { GameEntry } from '../../core/types';

export function GameLibraryView() {
  const { state, updateState, deleteSyncedItem, notify } = useOryvia();
  const lang = state.preferences.language;

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [gameCategory, setGameCategory] = useState('Action');
  const [launchPath, setLaunchPath] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [description, setDescription] = useState('');

  const categories = ['All', ...Array.from(new Set(state.games.map((g) => g.category)))];

  const filtered = state.games.filter((g) => {
    if (favoritesOnly && !g.favorite) return false;
    if (category !== 'All' && g.category !== category) return false;
    if (search.trim() && !g.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const addGame = () => {
    if (!title.trim()) return;
    const nowIso = new Date().toISOString();
    const entry: GameEntry = {
      id: `game_${Date.now()}`,
      title: title.trim(),
      category: gameCategory.trim() || 'Action',
      launchPath: launchPath.trim(),
      coverUrl: coverUrl.trim(),
      description: description.trim(),
      favorite: false,
      lastPlayedAt: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => ({ ...prev, games: [entry, ...prev.games] }));
    setTitle('');
    setLaunchPath('');
    setCoverUrl('');
    setDescription('');
    setModalOpen(false);
  };

  const launchGame = async (game: GameEntry) => {
    updateState((prev) => ({
      ...prev,
      games: prev.games.map((g) =>
        g.id === game.id ? { ...g, lastPlayedAt: new Date().toISOString(), updatedAt: new Date().toISOString() } : g,
      ),
    }));
    const res = await getDesktopBridge().openExternalUrl(game.launchPath || game.title);
    notify(
      res.ok
        ? lang === 'ar'
          ? `جاري تشغيل ${game.title}`
          : `Launching ${game.title}`
        : res.message || 'Requires Windows Electron runtime to launch local game shortcuts.',
      res.ok ? 'success' : 'info',
    );
  };

  return (
    <div className="space-y-5 pb-24">
      <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إضافة لعبة' : 'Add Game'}</span>
          </button>
          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`px-3 py-2 rounded-xl border flex items-center gap-1.5 ${
              favoritesOnly ? 'border-[#D6B66D] text-[#D6B66D]' : 'border-black/10 dark:border-white/10'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'المفضلة' : 'Favorites'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
            <Search className="w-3.5 h-3.5 text-[#A5AEC1]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث في الألعاب...' : 'Search games...'}
              className="bg-transparent outline-none w-36"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Games Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((game) => (
          <div key={game.id} className="oryvia-glass rounded-2xl overflow-hidden flex flex-col">
            <div className="relative aspect-[3/4] bg-[#121A2D] flex items-center justify-center overflow-hidden">
              {game.coverUrl ? (
                <img
                  src={game.coverUrl}
                  alt={game.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Gamepad2 className="w-12 h-12 text-[#D6B66D]/50" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
              <div className="absolute bottom-3 start-3 end-3 text-white space-y-1">
                <div className="font-bold text-base truncate">{game.title}</div>
                <div className="text-[11px] text-white/75">{game.category}</div>
              </div>
            </div>

            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
              <p className="text-[#535C73] dark:text-[#A5AEC1] line-clamp-2">{game.description || game.launchPath}</p>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void launchGame(game)}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تشغيل' : 'Launch'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateState((prev) => ({
                      ...prev,
                      games: prev.games.map((g) => (g.id === game.id ? { ...g, favorite: !g.favorite } : g)),
                    }))
                  }
                  className={`p-2 rounded-xl bg-black/5 dark:bg-white/5 ${game.favorite ? 'text-[#D6B66D]' : ''}`}
                >
                  <Heart className="w-4 h-4" fill={game.favorite ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateState((prev) => ({ ...prev, games: prev.games.filter((g) => g.id !== game.id) }));
                    deleteSyncedItem('games', game.id);
                  }}
                  className="p-2 rounded-xl text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Game Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div className="w-full max-w-md oryvia-surface rounded-2xl p-5 space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{lang === 'ar' ? 'إضافة لعبة يدوياً' : 'Add Game Manually'}</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم اللعبة...' : 'Game title...'}
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <input
              type="text"
              value={gameCategory}
              onChange={(e) => setGameCategory(e.target.value)}
              placeholder={lang === 'ar' ? 'التصنيف (Strategy, RPG...)' : 'Category'}
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <input
              type="text"
              value={launchPath}
              onChange={(e) => setLaunchPath(e.target.value)}
              placeholder="C:\Games\MyGame\game.exe or steam://rungameid/..."
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <label className="block px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 cursor-pointer">
              <span>{lang === 'ar' ? 'رفع صورة غلاف من الجهاز (اختياري)' : 'Upload cover image (optional)'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = () => setCoverUrl(String(reader.result || ''));
                  reader.readAsDataURL(f);
                }}
              />
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder={lang === 'ar' ? 'وصف مخصص...' : 'Custom description...'}
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5">
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button type="button" onClick={addGame} className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold">
                {lang === 'ar' ? 'إضافة' : 'Save Game'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
