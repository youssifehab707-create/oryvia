import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { createDefaultWorkspaceState } from '../defaults';
import {
  deleteCloudDocument,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  syncWorkspaceWithCloud,
  testConnection,
} from '../firebase/firebaseClient';
import { loadWorkspaceState, parseImportedWorkspaceJson, saveWorkspaceState } from '../storage/localDb';
import { audioEngine, type EqBands } from '../audio/audioEngine';
import { ALLOWED_DEEP_LINK_SECTIONS, getDesktopBridge } from '../platform/desktopBridge';
import type {
  AiMessage,
  CalendarEvent,
  FocusModeId,
  GameEntry,
  MusicTrack,
  NavSectionId,
  NoteItem,
  OryviaWorkspaceState,
  ProjectItem,
  SyncConflict,
  SystemMetrics,
  TaskItem,
  UserPreferences,
  WeatherData,
} from '../types';

export interface ToastNotice {
  id: string;
  type: 'info' | 'success' | 'error';
  message: string;
}

interface OryviaContextValue {
  state: OryviaWorkspaceState;
  activeSection: NavSectionId;
  setActiveSection: (s: NavSectionId) => void;
  now: Date;
  user: User | null;
  authReady: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  conflicts: SyncConflict[];
  resolveConflict: (conflictId: string, choice: 'local' | 'cloud') => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  triggerSync: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  setFocusMode: (modeId: FocusModeId) => void;
  updateState: (updater: (prev: OryviaWorkspaceState) => OryviaWorkspaceState) => void;
  deleteSyncedItem: (col: 'notes' | 'projects' | 'tasks' | 'events' | 'games', id: string) => void;
  resetAllToDefaults: () => void;
  importBackupJson: (raw: string) => void;
  systemMetrics: SystemMetrics | null;
  metricsError: string | null;
  refreshSystemMetrics: () => Promise<void>;
  weather: WeatherData | null;
  weatherLoading: boolean;
  weatherError: string | null;
  refreshWeather: () => Promise<void>;
  // Audio player state
  activeTrack: MusicTrack | null;
  isPlaying: boolean;
  audioProgress: { currentTime: number; duration: number };
  volume: number;
  shuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  miniPlayerOpen: boolean;
  setMiniPlayerOpen: (v: boolean) => void;
  eqBands: EqBands;
  setEqBands: (bands: EqBands) => void;
  playTrack: (track: MusicTrack) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seekAudio: (sec: number) => void;
  setAudioVolume: (v: number) => void;
  setShuffle: (v: boolean) => void;
  setRepeatMode: (m: 'off' | 'all' | 'one') => void;
  // AI assistant messages
  aiMessages: AiMessage[];
  setAiMessages: React.Dispatch<React.SetStateAction<AiMessage[]>>;
  // Toast notifications
  toasts: ToastNotice[];
  notify: (message: string, type?: 'info' | 'success' | 'error') => void;
  dismissToast: (id: string) => void;
}

const OryviaContext = createContext<OryviaContextValue | null>(null);

function hydrateWorkspace(): OryviaWorkspaceState {
  const defaults = createDefaultWorkspaceState();
  const saved = loadWorkspaceState();
  if (!saved) return defaults;
  return {
    ...defaults,
    ...saved,
    preferences: { ...defaults.preferences, ...(saved.preferences || {}) },
    dashboardCards: saved.dashboardCards?.length ? saved.dashboardCards : defaults.dashboardCards,
    widgets: saved.widgets?.length ? saved.widgets : defaults.widgets,
    wallpapers: saved.wallpapers?.length ? saved.wallpapers : defaults.wallpapers,
    tracks: saved.tracks?.length ? saved.tracks : defaults.tracks,
    focusModes: saved.focusModes?.length ? saved.focusModes : defaults.focusModes,
    themePresets: saved.themePresets?.length ? saved.themePresets : defaults.themePresets,
    dockItems: saved.dockItems?.length ? saved.dockItems : defaults.dockItems,
  };
}

export function OryviaProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<OryviaWorkspaceState>(() => hydrateWorkspace());
  const [activeSection, setActiveSection] = useState<NavSectionId>(() => {
    if (typeof window !== 'undefined') {
      const sec = new URLSearchParams(window.location.search).get('section') as NavSectionId | null;
      if (sec && ALLOWED_DEEP_LINK_SECTIONS.has(sec)) return sec;
    }
    return 'dashboard';
  });
  const [now, setNow] = useState<Date>(() => new Date());

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);

  const [systemMetrics, setSystemMetrics] = useState<SystemMetrics | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [activeTrackId, setActiveTrackId] = useState<string | null>(() => state.tracks[0]?.id || null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState({ currentTime: 0, duration: 0 });
  const [volume, setVolume] = useState(0.75);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');
  const [miniPlayerOpen, setMiniPlayerOpen] = useState(false);
  const [eqBands, setEqBandsState] = useState<EqBands>({
    sub60: 0,
    low230: 0,
    mid910: 0,
    high3600: 0,
    air14000: 0,
  });

  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const notify = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Live clock tick
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync HTML dir, lang, dark class, and CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const { language, themeMode, accentColor, secondaryAccent, glassOpacity, fontScale } = state.preferences;
    root.lang = language;
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.setProperty('--oryvia-accent', accentColor);
    root.style.setProperty('--oryvia-purple', secondaryAccent);
    root.style.setProperty('--oryvia-glass-opacity', String(glassOpacity));
    root.style.setProperty('--oryvia-font-scale', String(fontScale));
  }, [state.preferences]);

  // Persist workspace to localStorage on changes
  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  // Firebase Auth listener + startup Firestore connection test
  useEffect(() => {
    void testConnection();
    const unsub = subscribeAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Listen for validated oryvia:// deep-links from Electron main process
  useEffect(() => {
    const bridge = getDesktopBridge();
    return bridge.onDeepLink((payload) => {
      if (payload.section && ALLOWED_DEEP_LINK_SECTIONS.has(payload.section as NavSectionId)) {
        setActiveSection(payload.section as NavSectionId);
        notify(
          state.preferences.language === 'ar'
            ? 'تم الانتقال عبر رابط ORYVIA المكتبي'
            : `Opened section from desktop link: ${payload.section}`,
          'info',
        );
      }
    });
  }, [notify, state.preferences.language]);

  const updateState = useCallback((updater: (prev: OryviaWorkspaceState) => OryviaWorkspaceState) => {
    setState((prev) => updater(prev));
  }, []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    }));
  }, []);

  const setFocusMode = useCallback((modeId: FocusModeId) => {
    setState((prev) => {
      const mode = prev.focusModes.find((m) => m.id === modeId);
      if (!mode) return prev;
      return {
        ...prev,
        preferences: {
          ...prev.preferences,
          focusMode: modeId,
          ...(mode.wallpaperId ? { activeWallpaperId: mode.wallpaperId } : {}),
          ...(mode.themeMode ? { themeMode: mode.themeMode } : {}),
          ...(mode.accentColor ? { accentColor: mode.accentColor } : {}),
          notificationsEnabled: !mode.muteNotifications,
          updatedAt: new Date().toISOString(),
        },
        widgets: prev.widgets.map((w) => ({
          ...w,
          visible: mode.visibleWidgetKinds.includes(w.kind),
        })),
      };
    });
  }, []);

  const deleteSyncedItem = useCallback(
    (col: 'notes' | 'projects' | 'tasks' | 'events' | 'games', id: string) => {
      if (user && state.preferences.cloudSyncEnabled) {
        void deleteCloudDocument(user.uid, col, id).catch(() => {});
      }
    },
    [user, state.preferences.cloudSyncEnabled],
  );

  const triggerSync = useCallback(async () => {
    if (!user) {
      notify(state.preferences.language === 'ar' ? 'يرجى تسجيل الدخول للمزامنة السحابية' : 'Sign in with Google to sync', 'info');
      return;
    }
    setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await syncWorkspaceWithCloud(user, state);
      setConflicts(res.conflicts);
      setLastSyncedAt(res.syncedAt);
      setState((prev) => ({
        ...prev,
        ...(res.merged.notes ? { notes: res.merged.notes } : {}),
        ...(res.merged.projects ? { projects: res.merged.projects } : {}),
        ...(res.merged.tasks ? { tasks: res.merged.tasks } : {}),
        ...(res.merged.events ? { events: res.merged.events } : {}),
        ...(res.merged.games ? { games: res.merged.games } : {}),
      }));
      notify(
        res.conflicts.length > 0
          ? state.preferences.language === 'ar'
            ? `تمت المزامنة مع وجود ${res.conflicts.length} تعارض يحتاج مراجعتك`
            : `Synced with ${res.conflicts.length} conflict(s) to resolve`
          : state.preferences.language === 'ar'
            ? 'تمت المزامنة السحابية بنجاح'
            : 'Cloud sync completed successfully',
        'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      setSyncError(msg);
      notify(msg, 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [user, state, notify]);

  const resolveConflict = useCallback((conflictId: string, choice: 'local' | 'cloud') => {
    const target = conflicts.find((c) => c.id === conflictId);
    if (!target) return;
    const chosen = choice === 'cloud' ? target.cloudData : target.localData;
    setState((prev) => {
      if (target.collection === 'preferences') {
        return { ...prev, preferences: { ...(chosen as UserPreferences), updatedAt: new Date().toISOString() } };
      }
      if (target.collection === 'notes') {
        const item = chosen as NoteItem;
        return { ...prev, notes: prev.notes.map((n) => (n.id === item.id ? { ...item, updatedAt: new Date().toISOString() } : n)) };
      }
      if (target.collection === 'projects') {
        const item = chosen as ProjectItem;
        return { ...prev, projects: prev.projects.map((p) => (p.id === item.id ? { ...item, updatedAt: new Date().toISOString() } : p)) };
      }
      if (target.collection === 'tasks') {
        const item = chosen as TaskItem;
        return { ...prev, tasks: prev.tasks.map((t) => (t.id === item.id ? { ...item, updatedAt: new Date().toISOString() } : t)) };
      }
      if (target.collection === 'events') {
        const item = chosen as CalendarEvent;
        return { ...prev, events: prev.events.map((e) => (e.id === item.id ? { ...item, updatedAt: new Date().toISOString() } : e)) };
      }
      if (target.collection === 'games') {
        const item = chosen as GameEntry;
        return { ...prev, games: prev.games.map((g) => (g.id === item.id ? { ...item, updatedAt: new Date().toISOString() } : g)) };
      }
      return prev;
    });
    setConflicts((prev) => prev.filter((c) => c.id !== conflictId));
  }, [conflicts]);

  const signIn = useCallback(async () => {
    try {
      const signedInUser = await signInWithGoogle();
      notify(
        state.preferences.language === 'ar'
          ? `مرحباً ${signedInUser.displayName || ''}`
          : `Signed in as ${signedInUser.displayName || signedInUser.email}`,
        'success',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Sign-In failed', 'error');
    }
  }, [notify, state.preferences.language]);

  const signOut = useCallback(async () => {
    await signOutUser();
    notify(state.preferences.language === 'ar' ? 'تم تسجيل الخروج والعودة للوضع المحلي' : 'Signed out to local guest mode', 'info');
  }, [notify, state.preferences.language]);

  const refreshSystemMetrics = useCallback(async () => {
    try {
      const res = await fetch('/api/system/metrics');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as SystemMetrics;
      setSystemMetrics(data);
      setMetricsError(null);
    } catch (err) {
      setMetricsError(err instanceof Error ? err.message : 'System telemetry unavailable');
    }
  }, []);

  useEffect(() => {
    void refreshSystemMetrics();
    const id = setInterval(() => void refreshSystemMetrics(), 6000);
    return () => clearInterval(id);
  }, [refreshSystemMetrics]);

  const refreshWeather = useCallback(async () => {
    setWeatherLoading(true);
    try {
      const res = await fetch(`/api/weather?lat=${state.preferences.prayerLat}&lon=${state.preferences.prayerLon}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as WeatherData;
      setWeather(data);
      setWeatherError(null);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Weather unavailable offline');
    } finally {
      setWeatherLoading(false);
    }
  }, [state.preferences.prayerLat, state.preferences.prayerLon]);

  useEffect(() => {
    void refreshWeather();
  }, [refreshWeather]);

  // Wallpaper automatic rotation
  useEffect(() => {
    const mode = state.preferences.wallpaperRotation;
    if (mode === 'off' || state.wallpapers.length < 2) return;
    const intervalMs = mode === 'hourly' ? 3600 * 1000 : 24 * 3600 * 1000;
    const timer = setInterval(() => {
      setState((prev) => {
        const idx = prev.wallpapers.findIndex((w) => w.id === prev.preferences.activeWallpaperId);
        const nextWp = prev.wallpapers[(idx + 1) % prev.wallpapers.length];
        return {
          ...prev,
          preferences: { ...prev.preferences, activeWallpaperId: nextWp.id, updatedAt: new Date().toISOString() },
          wallpaperHistory: [{ wallpaperId: nextWp.id, appliedAt: new Date().toISOString() }, ...prev.wallpaperHistory.slice(0, 19)],
        };
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [state.preferences.wallpaperRotation, state.wallpapers.length]);

  const activeTrack = useMemo(
    () => state.tracks.find((t) => t.id === activeTrackId) || state.tracks[0] || null,
    [state.tracks, activeTrackId],
  );

  const playTrack = useCallback(
    async (track: MusicTrack) => {
      try {
        setActiveTrackId(track.id);
        await audioEngine.loadAndPlay(track, () => {
          void nextTrackRef.current();
        });
        setIsPlaying(true);
        setState((prev) => ({
          ...prev,
          tracks: prev.tracks.map((t) => (t.id === track.id ? { ...t, lastPlayedAt: new Date().toISOString() } : t)),
        }));
        if ('mediaSession' in navigator) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: track.title,
            artist: track.artist,
            album: track.album,
          });
        }
      } catch (err) {
        setIsPlaying(false);
        notify(err instanceof Error ? err.message : 'Could not play audio track', 'error');
      }
    },
    [notify],
  );

  const nextTrack = useCallback(async () => {
    if (state.tracks.length === 0) return;
    if (repeatMode === 'one' && activeTrack) {
      await playTrack(activeTrack);
      return;
    }
    const idx = state.tracks.findIndex((t) => t.id === activeTrack?.id);
    const nextIdx = shuffle
      ? Math.floor(Math.random() * state.tracks.length)
      : (idx + 1) % state.tracks.length;
    await playTrack(state.tracks[nextIdx]);
  }, [state.tracks, repeatMode, activeTrack, shuffle, playTrack]);

  const nextTrackRef = React.useRef(nextTrack);
  nextTrackRef.current = nextTrack;

  const prevTrack = useCallback(async () => {
    if (state.tracks.length === 0) return;
    const idx = state.tracks.findIndex((t) => t.id === activeTrack?.id);
    const prevIdx = (idx - 1 + state.tracks.length) % state.tracks.length;
    await playTrack(state.tracks[prevIdx]);
  }, [state.tracks, activeTrack, playTrack]);

  const togglePlayPause = useCallback(async () => {
    if (!activeTrack) return;
    if (isPlaying) {
      await audioEngine.pause();
      setIsPlaying(false);
    } else {
      await audioEngine.resume(activeTrack, () => void nextTrackRef.current());
      setIsPlaying(true);
    }
  }, [activeTrack, isPlaying]);

  const seekAudio = useCallback((sec: number) => {
    audioEngine.seek(sec);
    setAudioProgress(audioEngine.getProgress());
  }, []);

  const setAudioVolume = useCallback((v: number) => {
    setVolume(v);
    audioEngine.setVolume(v);
  }, []);

  const setEqBands = useCallback((bands: EqBands) => {
    setEqBandsState(bands);
    audioEngine.setEq(bands);
  }, []);

  // Poll audio progress while playing
  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setAudioProgress(audioEngine.getProgress());
    }, 500);
    return () => clearInterval(id);
  }, [isPlaying]);

  // Global keyboard media shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'MediaPlayPause' || (e.altKey && e.code === 'Space')) {
        e.preventDefault();
        void togglePlayPause();
      } else if (e.code === 'MediaTrackNext' || (e.altKey && e.code === 'ArrowRight')) {
        e.preventDefault();
        void nextTrack();
      } else if (e.code === 'MediaTrackPrevious' || (e.altKey && e.code === 'ArrowLeft')) {
        e.preventDefault();
        void prevTrack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlayPause, nextTrack, prevTrack]);

  const resetAllToDefaults = useCallback(() => {
    const fresh = createDefaultWorkspaceState();
    setState(fresh);
    notify(fresh.preferences.language === 'ar' ? 'تمت استعادة الإعدادات الافتراضية' : 'Restored default workspace', 'success');
  }, [notify]);

  const importBackupJson = useCallback(
    (raw: string) => {
      const parsed = parseImportedWorkspaceJson(raw);
      const defaults = createDefaultWorkspaceState();
      setState({
        ...defaults,
        ...parsed,
        preferences: { ...defaults.preferences, ...(parsed.preferences || {}), updatedAt: new Date().toISOString() },
      });
      notify(state.preferences.language === 'ar' ? 'تم استيراد النسخة الاحتياطية بنجاح' : 'Backup imported successfully', 'success');
    },
    [notify, state.preferences.language],
  );

  const value: OryviaContextValue = {
    state,
    activeSection,
    setActiveSection,
    now,
    user,
    authReady,
    isSyncing,
    lastSyncedAt,
    syncError,
    conflicts,
    resolveConflict,
    signIn,
    signOut,
    triggerSync,
    updatePreferences,
    setFocusMode,
    updateState,
    deleteSyncedItem,
    resetAllToDefaults,
    importBackupJson,
    systemMetrics,
    metricsError,
    refreshSystemMetrics,
    weather,
    weatherLoading,
    weatherError,
    refreshWeather,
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
    aiMessages,
    setAiMessages,
    toasts,
    notify,
    dismissToast,
  };

  return <OryviaContext.Provider value={value}>{children}</OryviaContext.Provider>;
}

export function useOryvia(): OryviaContextValue {
  const ctx = useContext(OryviaContext);
  if (!ctx) throw new Error('useOryvia must be used inside OryviaProvider');
  return ctx;
}
