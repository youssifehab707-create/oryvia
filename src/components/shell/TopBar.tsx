import { useMemo, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Languages,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { navLabels, t } from '../../core/i18n/translations';
import type { NavSectionId } from '../../core/types';

export function TopBar() {
  const {
    state,
    activeSection,
    setActiveSection,
    user,
    isSyncing,
    signIn,
    signOut,
    triggerSync,
    updatePreferences,
  } = useOryvia();
  const lang = state.preferences.language;
  const themeMode = state.preferences.themeMode;

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; title: string; subtitle: string; section: NavSectionId }> = [];

    (Object.keys(navLabels) as NavSectionId[]).forEach((sec) => {
      const label = navLabels[sec][lang];
      if (label.toLowerCase().includes(q) || navLabels[sec].en.toLowerCase().includes(q)) {
        results.push({ id: `sec_${sec}`, title: label, subtitle: lang === 'ar' ? 'قسم' : 'Section', section: sec });
      }
    });

    state.notes.forEach((n) => {
      if (n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)) {
        results.push({ id: `n_${n.id}`, title: n.title, subtitle: lang === 'ar' ? 'ملاحظة' : 'Note', section: 'notes' });
      }
    });

    state.projects.forEach((p) => {
      if (p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) {
        results.push({ id: `p_${p.id}`, title: p.title, subtitle: lang === 'ar' ? 'مشروع' : 'Project', section: 'projects' });
      }
    });

    state.tracks.forEach((tr) => {
      if (tr.title.toLowerCase().includes(q) || tr.artist.toLowerCase().includes(q)) {
        results.push({ id: `tr_${tr.id}`, title: tr.title, subtitle: tr.artist, section: 'music' });
      }
    });

    return results.slice(0, 10);
  }, [query, lang, state.notes, state.projects, state.tracks]);

  return (
    <>
      <header className="h-16 px-5 oryvia-glass border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-4 shrink-0">
        {/* Zone 1: Current workspace title */}
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-base sm:text-lg font-semibold text-[#101524] dark:text-[#F4F4F7] truncate">
            {navLabels[activeSection][lang]}
          </h1>
          <span className="hidden md:inline text-xs text-[#535C73] dark:text-[#A5AEC1] whitespace-nowrap">
            · {state.focusModes.find((m) => m.id === state.preferences.focusMode)?.[lang === 'ar' ? 'nameAr' : 'nameEn']}
          </span>
        </div>

        {/* Zone 2: Quick Search trigger */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs text-[#535C73] dark:text-[#A5AEC1] hover:text-[#101524] dark:hover:text-[#F4F4F7] transition-colors w-64 lg:w-80"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span className="truncate">{t(lang, 'searchPlaceholder')}</span>
        </button>

        {/* Zone 3: Language, Theme, and Sync/Auth */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => updatePreferences({ language: lang === 'ar' ? 'en' : 'ar' })}
            title={t(lang, 'languageLabel')}
            className="h-9 px-3 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs font-medium text-[#101524] dark:text-[#F4F4F7] hover:border-[#D6B66D]/50 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Languages className="w-4 h-4 text-[#B8913A] dark:text-[#D6B66D]" />
            <span>{lang === 'ar' ? 'AR' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={() => updatePreferences({ themeMode: themeMode === 'dark' ? 'light' : 'dark' })}
            aria-label="Toggle theme"
            className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-[#101524] dark:text-[#F4F4F7] hover:border-[#D6B66D]/50 flex items-center justify-center transition-colors"
          >
            {themeMode === 'dark' ? (
              <Sun className="w-4 h-4 text-[#D6B66D]" />
            ) : (
              <Moon className="w-4 h-4 text-[#6D5FA3]" />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void triggerSync()}
                disabled={isSyncing}
                title={t(lang, 'syncNow')}
                className="h-9 px-3 rounded-xl border border-[#D6B66D]/35 bg-[#D6B66D]/10 text-xs font-medium text-[#9A7422] dark:text-[#D6B66D] hover:bg-[#D6B66D]/20 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">{user.displayName?.split(' ')[0] || t(lang, 'signedIn')}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                title={t(lang, 'signOut')}
                className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-[#535C73] dark:text-[#A5AEC1] hover:text-red-400 flex items-center justify-center transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signIn()}
              className="h-9 px-3 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs font-medium text-[#101524] dark:text-[#F4F4F7] hover:border-[#D6B66D]/50 flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {navigator.onLine ? (
                <Cloud className="w-3.5 h-3.5 text-[#8172B5]" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-[#A5AEC1]" />
              )}
              <LogIn className="w-3.5 h-3.5 text-[#B8913A] dark:text-[#D6B66D]" />
              <span className="hidden lg:inline">{t(lang, 'guestMode')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl oryvia-surface rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-black/10 dark:border-white/10">
              <Search className="w-4 h-4 text-[#D6B66D]" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(lang, 'searchPlaceholder')}
                className="flex-1 bg-transparent text-sm outline-none text-[#101524] dark:text-[#F4F4F7]"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 text-[#535C73] dark:text-[#A5AEC1] hover:text-[#101524] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {query.trim() === '' ? (
                <p className="px-3 py-6 text-center text-xs text-[#535C73] dark:text-[#A5AEC1]">
                  {t(lang, 'searchPlaceholder')}
                </p>
              ) : searchResults.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-[#535C73] dark:text-[#A5AEC1]">
                  {t(lang, 'noResults')}
                </p>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.section);
                      setSearchOpen(false);
                      setQuery('');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-start hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="text-sm font-medium text-[#101524] dark:text-[#F4F4F7] truncate">
                      {item.title}
                    </span>
                    <span className="text-xs text-[#535C73] dark:text-[#A5AEC1] shrink-0 ms-3">
                      {item.subtitle}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
