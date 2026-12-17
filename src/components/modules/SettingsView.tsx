import {
  AlertTriangle,
  Cloud,
  Download,
  Info,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { exportWorkspaceJson } from '../../core/storage/localDb';

export function SettingsView() {
  const {
    state,
    setActiveSection,
    user,
    isSyncing,
    lastSyncedAt,
    syncError,
    conflicts,
    resolveConflict,
    signIn,
    signOut,
    triggerSync,
    updatePreferences,
    resetAllToDefaults,
    importBackupJson,
    notify,
  } = useOryvia();
  const lang = state.preferences.language;

  const downloadBackup = () => {
    const json = exportWorkspaceJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oryvia_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(lang === 'ar' ? 'تم تنزيل النسخة الاحتياطية' : 'Backup exported', 'success');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      importBackupJson(text);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid backup file', 'error');
    }
  };

  return (
    <div className="space-y-5 pb-24">
      {/* General, Language, Startup, Companion & Dock Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="oryvia-glass rounded-2xl p-5 space-y-4 text-xs">
          <h2 className="text-sm font-semibold">{lang === 'ar' ? 'الإعدادات العامة واللغة' : 'General & Language'}</h2>

          <div className="flex items-center justify-between">
            <span>{lang === 'ar' ? 'لغة الواجهة' : 'Interface Language'}</span>
            <select
              value={state.preferences.language}
              onChange={(e) => updatePreferences({ language: e.target.value as 'ar' | 'en' })}
              className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
            >
              <option value="ar">العربية (RTL)</option>
              <option value="en">English (LTR)</option>
            </select>
          </div>

          <label className="flex items-center justify-between cursor-pointer">
            <span>{lang === 'ar' ? 'التشغيل مع بدء ويندوز (Electron)' : 'Launch at Windows Startup (Electron)'}</span>
            <input
              type="checkbox"
              checked={state.preferences.launchAtStartup}
              onChange={(e) => updatePreferences({ launchAtStartup: e.target.checked })}
              className="accent-[#D6B66D]"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span>{lang === 'ar' ? 'تفعيل الإشعارات والتذكيرات' : 'Enable Notifications & Reminders'}</span>
            <input
              type="checkbox"
              checked={state.preferences.notificationsEnabled}
              onChange={(e) => updatePreferences({ notificationsEnabled: e.target.checked })}
              className="accent-[#D6B66D]"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span>{lang === 'ar' ? 'تفعيل الرفيق المكتبي' : 'Enable Desktop Companion'}</span>
            <input
              type="checkbox"
              checked={state.preferences.companionEnabled}
              onChange={(e) => updatePreferences({ companionEnabled: e.target.checked })}
              className="accent-[#D6B66D]"
            />
          </label>

          {state.preferences.companionEnabled && (
            <div className="flex items-center justify-between">
              <span>{lang === 'ar' ? 'شكل الرفيق' : 'Companion Appearance'}</span>
              <select
                value={state.preferences.companionStyle}
                onChange={(e) => updatePreferences({ companionStyle: e.target.value as 'owl' | 'orb' | 'crest' })}
                className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
              >
                <option value="owl">{lang === 'ar' ? 'بومة الأوبسيديان' : 'Obsidian Owl'}</option>
                <option value="orb">{lang === 'ar' ? 'جرم مضيء' : 'Luminous Orb'}</option>
                <option value="crest">{lang === 'ar' ? 'شعار البوصلة' : 'Compass Crest'}</option>
              </select>
            </div>
          )}
        </div>

        {/* Smart Dock Personalization */}
        <div className="oryvia-glass rounded-2xl p-5 space-y-4 text-xs">
          <h2 className="text-sm font-semibold">{lang === 'ar' ? 'إعدادات الشريط الذكي (Smart Dock)' : 'Smart Dock Settings'}</h2>

          <label className="flex items-center justify-between cursor-pointer">
            <span>{lang === 'ar' ? 'إظهار الشريط الذكي' : 'Enable Smart Dock'}</span>
            <input
              type="checkbox"
              checked={state.preferences.dockEnabled}
              onChange={(e) => updatePreferences({ dockEnabled: e.target.checked })}
              className="accent-[#D6B66D]"
            />
          </label>

          <div className="flex items-center justify-between">
            <span>{lang === 'ar' ? 'موضع الشريط' : 'Dock Position'}</span>
            <select
              value={state.preferences.dockPosition}
              onChange={(e) => updatePreferences({ dockPosition: e.target.value as 'bottom' | 'left' | 'right' })}
              className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
            >
              <option value="bottom">{lang === 'ar' ? 'أسفل الشاشة' : 'Bottom'}</option>
              <option value="left">{lang === 'ar' ? 'اليسار' : 'Left'}</option>
              <option value="right">{lang === 'ar' ? 'اليمين' : 'Right'}</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span>{lang === 'ar' ? 'حجم الأيقونات' : 'Dock Icon Size'}</span>
            <select
              value={state.preferences.dockSize}
              onChange={(e) => updatePreferences({ dockSize: e.target.value as 'sm' | 'md' | 'lg' })}
              className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
            >
              <option value="sm">{lang === 'ar' ? 'صغير' : 'Small'}</option>
              <option value="md">{lang === 'ar' ? 'متوسط' : 'Medium'}</option>
              <option value="lg">{lang === 'ar' ? 'كبير' : 'Large'}</option>
            </select>
          </div>

          <label className="flex items-center justify-between cursor-pointer">
            <span>{lang === 'ar' ? 'إخفاء تلقائي عند عدم التمرير' : 'Auto-Hide Dock'}</span>
            <input
              type="checkbox"
              checked={state.preferences.dockAutoHide}
              onChange={(e) => updatePreferences({ dockAutoHide: e.target.checked })}
              className="accent-[#D6B66D]"
            />
          </label>
        </div>
      </div>

      {/* Account & Optional Cloud Sync */}
      <div className="oryvia-glass rounded-2xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border border-[#D6B66D]"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-[#D6B66D]/15 text-[#D6B66D] flex items-center justify-center">
                <Cloud className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="text-sm font-semibold">
                {user
                  ? user.displayName || user.email
                  : lang === 'ar'
                    ? 'وضع الضيف المحلي (بدون اتصال)'
                    : 'Local Guest Mode (Offline-First)'}
              </div>
              <div className="text-[#535C73] dark:text-[#A5AEC1]">
                {user
                  ? `${user.email} · ${lastSyncedAt ? `${lang === 'ar' ? 'آخر مزامنة:' : 'Last sync:'} ${new Date(lastSyncedAt).toLocaleTimeString()}` : lang === 'ar' ? 'جاهز للمزامنة' : 'Ready to sync'}`
                  : lang === 'ar'
                    ? 'جميع ميزات ORYVIA تعمل محلياً دون الحاجة لتسجيل الدخول.'
                    : 'All local features work offline without requiring cloud authentication.'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => void triggerSync()}
                  disabled={isSyncing}
                  className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{lang === 'ar' ? 'مزامنة السحابة' : 'Sync with Cloud'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void signIn()}
                className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تسجيل الدخول بـ Google' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </div>

        {syncError && <div className="text-red-400">{syncError}</div>}

        {/* Conflict Resolution Panel */}
        {conflicts.length > 0 && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              <span>
                {lang === 'ar'
                  ? `تعارضات المزامنة (${conflicts.length})`
                  : `Sync Conflicts Detected (${conflicts.length})`}
              </span>
            </div>
            {conflicts.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-black/10 dark:bg-white/5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{c.itemTitle}</div>
                  <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1]">
                    {c.collection} · Local {new Date(c.localUpdatedAt).toLocaleString()} vs Cloud{' '}
                    {new Date(c.cloudUpdatedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => resolveConflict(c.id, 'local')}
                    className="px-3 py-1 rounded-lg bg-[#D6B66D] text-[#0B1020] font-semibold"
                  >
                    {lang === 'ar' ? 'إبقاء المحلي' : 'Keep Local'}
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveConflict(c.id, 'cloud')}
                    className="px-3 py-1 rounded-lg bg-[#8172B5] text-white font-semibold"
                  >
                    {lang === 'ar' ? 'اعتماد السحابة' : 'Use Cloud'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Data Backup, Restore & Windows Desktop Packaging */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="oryvia-glass rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold">{lang === 'ar' ? 'النسخ الاحتياطي والاستعادة' : 'Data Backup & Restore'}</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadBackup}
              className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تصدير JSON' : 'Export Backup'}</span>
            </button>
            <label className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 font-medium flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{lang === 'ar' ? 'استيراد JSON' : 'Import Backup'}</span>
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => void handleImportFile(e.target.files?.[0])}
              />
            </label>
            <button
              type="button"
              onClick={resetAllToDefaults}
              className="px-4 py-2 rounded-xl bg-red-500/15 text-red-400 font-medium flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إعادة ضبط المصنع' : 'Reset Workspace'}</span>
            </button>
          </div>
        </div>

        <div className="oryvia-glass rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Info className="w-4 h-4 text-[#D6B66D]" />
            <span>{lang === 'ar' ? 'حول ORYVIA وبناء حزمة ويندوز (.exe)' : 'About ORYVIA & Windows Packaging'}</span>
          </div>
          <p className="text-[#535C73] dark:text-[#A5AEC1] leading-relaxed">
            {lang === 'ar'
              ? 'ORYVIA — عالمك. حياتك. مساحتك. يتضمن المشروع طبقة Electron لسطح مكتب ويندوز 10/11 (electron/main.ts) وإعدادات electron-builder.json، مع فصل المنطق المشترك في src/core لدعم تطبيق Android مستقبلاً.'
              : 'ORYVIA — Your World. Your Life. Your Space. Includes modular Windows 10/11 Electron desktop integration (electron/main.ts, electron-builder.json) and platform-agnostic business logic in src/core for future Android reuse.'}
          </p>
          <div>
            <button
              type="button"
              onClick={() => setActiveSection('desktop')}
              className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold"
            >
              {lang === 'ar' ? 'مركز نسخة ويندوز والتثبيت (.exe)' : 'Open Windows Desktop & Installer Center'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
