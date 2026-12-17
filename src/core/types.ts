export type AppLanguage = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';
export type FocusModeId = 'default' | 'work' | 'study' | 'gaming' | 'relaxation' | 'custom';

export type NavSectionId =
  | 'dashboard'
  | 'wallpapers'
  | 'widgets'
  | 'music'
  | 'visualizer'
  | 'calendar'
  | 'notes'
  | 'projects'
  | 'ai'
  | 'tools'
  | 'files'
  | 'games'
  | 'focus'
  | 'themes'
  | 'desktop'
  | 'settings';

export interface UserPreferences {
  language: AppLanguage;
  themeMode: ThemeMode;
  accentColor: string;
  secondaryAccent: string;
  glassOpacity: number;
  fontScale: number;
  iconStyle: 'outlined' | 'filled' | 'minimal';
  widgetStyle: 'glass' | 'solid' | 'minimal';
  assistantName: string;
  assistantVoiceEnabled: boolean;
  hijriOffset: number;
  prayerCity: string;
  prayerLat: number;
  prayerLon: number;
  prayerMethod: 'MWL' | 'UmmAlQura' | 'Egyptian' | 'ISNA' | 'Karachi';
  clock24Hour: boolean;
  showSeconds: boolean;
  companionEnabled: boolean;
  companionStyle: 'owl' | 'orb' | 'crest';
  dockEnabled: boolean;
  dockPosition: 'bottom' | 'left' | 'right';
  dockSize: 'sm' | 'md' | 'lg';
  dockAutoHide: boolean;
  focusMode: FocusModeId;
  notificationsEnabled: boolean;
  launchAtStartup: boolean;
  cloudSyncEnabled: boolean;
  activeWallpaperId: string;
  wallpaperScaling: 'cover' | 'contain' | 'fill' | 'center';
  wallpaperRotation: 'off' | 'hourly' | 'daily';
  wallpaperLiveEffect: 'none' | 'starfield' | 'aurora' | 'particles';
  wallpaperLiveSpeed: number;
  updatedAt: string;
}

export interface ThemePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  mode: ThemeMode;
  accentColor: string;
  secondaryAccent: string;
  glassOpacity: number;
  widgetStyle: 'glass' | 'solid' | 'minimal';
  iconStyle: 'outlined' | 'filled' | 'minimal';
}

export interface DashboardCardConfig {
  id: string;
  kind:
    | 'welcome'
    | 'clock'
    | 'weather'
    | 'calendar'
    | 'reminders'
    | 'tasks'
    | 'projects'
    | 'music'
    | 'shortcuts'
    | 'system';
  visible: boolean;
  span: 1 | 2;
  order: number;
}

export type WidgetKind =
  | 'digital_clock'
  | 'analog_clock'
  | 'calendar'
  | 'weather'
  | 'music_player'
  | 'audio_visualizer'
  | 'sticky_notes'
  | 'todo_list'
  | 'timer'
  | 'stopwatch'
  | 'system_monitor'
  | 'battery_storage'
  | 'quick_shortcuts'
  | 'upcoming_events';

export interface DesktopWidgetConfig {
  id: string;
  kind: WidgetKind;
  titleAr: string;
  titleEn: string;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  accentColor: string;
  style: 'glass' | 'solid' | 'minimal';
  alwaysOnTop: boolean;
}

export interface WidgetPresetLayout {
  id: string;
  name: string;
  widgets: DesktopWidgetConfig[];
}

export interface WallpaperItem {
  id: string;
  titleAr: string;
  titleEn: string;
  category:
    | 'Luxury'
    | 'Islamic'
    | 'Space'
    | 'Nature'
    | 'Minimal'
    | 'Technology'
    | 'Cars'
    | 'Gaming'
    | 'Abstract'
    | 'Anime'
    | 'Custom';
  resolution: string;
  sourceType: 'builtin-image' | 'builtin-procedural' | 'local-file';
  url?: string;
  indexedDbKey?: string;
  gradientCss?: string;
  favorite: boolean;
  playlistIds: string[];
  lastAppliedAt?: string;
}

export interface WallpaperPlaylist {
  id: string;
  name: string;
  wallpaperIds: string[];
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  sourceType: 'local-file' | 'synthesized-ambient';
  mimeType: string;
  indexedDbKey?: string;
  artworkUrl?: string;
  favorite: boolean;
  addedAt: string;
  lastPlayedAt?: string;
  lyrics?: string;
}

export interface MusicPlaylist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  indexedDbKey: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  isSticky: boolean;
  color: string;
  attachments: NoteAttachment[];
  voiceNoteKey?: string;
  voiceDurationSec?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'planning' | 'active' | 'review' | 'completed';
  deadline: string;
  progress: number;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudySlot {
  id: string;
  subject: string;
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  startTime: string;
  endTime: string;
  locationOrLink: string;
  lectureNotes: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  dateIso: string;
  kind: 'event' | 'birthday' | 'reminder' | 'countdown';
  notes: string;
  reminderMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface DockItem {
  id: string;
  labelAr: string;
  labelEn: string;
  kind: 'section' | 'url' | 'folder' | 'game';
  target: string;
  iconName: string;
  order: number;
}

export interface GameEntry {
  id: string;
  title: string;
  category: string;
  launchPath: string;
  coverUrl: string;
  description: string;
  favorite: boolean;
  lastPlayedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface FocusModeConfig {
  id: FocusModeId;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  wallpaperId?: string;
  themeMode?: ThemeMode;
  accentColor?: string;
  muteNotifications: boolean;
  preferredPlaylistId?: string;
  visibleWidgetKinds: WidgetKind[];
}

export interface ClipboardEntry {
  id: string;
  text: string;
  copiedAt: string;
}

export interface SystemMetrics {
  platform: string;
  arch: string;
  hostname: string;
  uptimeSeconds: number;
  cpuModel: string;
  cpuCores: number;
  cpuUsagePercent: number;
  loadAverage: number[];
  memory: {
    totalBytes: number;
    usedBytes: number;
    freeBytes: number;
    usedPercent: number;
  };
  disk: {
    totalBytes: number;
    freeBytes: number;
    usedBytes: number;
    usedPercent: number;
  };
  network: {
    interfaces: Array<{ name: string; address: string; family: string }>;
  };
  timestamp: string;
}

export interface WeatherData {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
    is_day: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
}

export interface ProposedAiAction {
  type: 'create_note' | 'create_task' | 'set_focus_mode' | 'set_theme';
  title?: string;
  content?: string;
  category?: string;
  priority?: 'low' | 'medium' | 'high';
  dueDate?: string;
  focusMode?: FocusModeId;
  themeMode?: ThemeMode;
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  attachmentName?: string;
  proposedAction?: ProposedAiAction;
  actionStatus?: 'pending' | 'approved' | 'dismissed';
}

export interface SyncConflict {
  id: string;
  collection: 'notes' | 'projects' | 'tasks' | 'events' | 'games' | 'preferences';
  itemTitle: string;
  localUpdatedAt: string;
  cloudUpdatedAt: string;
  localData: unknown;
  cloudData: unknown;
}

export interface OryviaWorkspaceState {
  preferences: UserPreferences;
  dashboardCards: DashboardCardConfig[];
  widgets: DesktopWidgetConfig[];
  widgetLayouts: WidgetPresetLayout[];
  wallpapers: WallpaperItem[];
  wallpaperPlaylists: WallpaperPlaylist[];
  wallpaperHistory: Array<{ wallpaperId: string; appliedAt: string }>;
  tracks: MusicTrack[];
  playlists: MusicPlaylist[];
  notes: NoteItem[];
  projects: ProjectItem[];
  tasks: TaskItem[];
  studySchedule: StudySlot[];
  events: CalendarEvent[];
  dockItems: DockItem[];
  games: GameEntry[];
  focusModes: FocusModeConfig[];
  themePresets: ThemePreset[];
  clipboardHistory: ClipboardEntry[];
}
