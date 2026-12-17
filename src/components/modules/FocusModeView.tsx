import { Check, MoonStar } from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import type { FocusModeConfig, WidgetKind } from '../../core/types';

export function FocusModeView() {
  const { state, setFocusMode, updateState, notify } = useOryvia();
  const lang = state.preferences.language;

  const updateMode = (modeId: FocusModeConfig['id'], patch: Partial<FocusModeConfig>) => {
    updateState((prev) => ({
      ...prev,
      focusModes: prev.focusModes.map((m) => (m.id === modeId ? { ...m, ...patch } : m)),
    }));
  };

  const toggleWidgetInMode = (mode: FocusModeConfig, kind: WidgetKind) => {
    const exists = mode.visibleWidgetKinds.includes(kind);
    const nextKinds = exists
      ? mode.visibleWidgetKinds.filter((k) => k !== kind)
      : [...mode.visibleWidgetKinds, kind];
    updateMode(mode.id, { visibleWidgetKinds: nextKinds });
  };

  return (
    <div className="space-y-5 pb-24">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {state.focusModes.map((mode) => {
          const active = state.preferences.focusMode === mode.id;
          return (
            <div
              key={mode.id}
              className={`oryvia-glass rounded-2xl p-5 flex flex-col justify-between gap-4 border ${
                active ? 'border-[#D6B66D]' : 'border-black/10 dark:border-white/10'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MoonStar className={`w-4 h-4 ${active ? 'text-[#D6B66D]' : 'text-[#8172B5]'}`} />
                    <h3 className="text-base font-bold">{lang === 'ar' ? mode.nameAr : mode.nameEn}</h3>
                  </div>
                  {active && (
                    <span className="text-xs font-semibold text-[#D6B66D] flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'نشط' : 'Active'}</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
                  {lang === 'ar' ? mode.descriptionAr : mode.descriptionEn}
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span>{lang === 'ar' ? 'الخلفية المرتبطة' : 'Linked Wallpaper'}</span>
                  <select
                    value={mode.wallpaperId || ''}
                    onChange={(e) => updateMode(mode.id, { wallpaperId: e.target.value })}
                    className="max-w-[160px] px-2 py-1 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                  >
                    <option value="">{lang === 'ar' ? 'بدون تغيير' : 'Keep current'}</option>
                    {state.wallpapers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {lang === 'ar' ? w.titleAr : w.titleEn}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center justify-between cursor-pointer">
                  <span>{lang === 'ar' ? 'كتم الإشعارات' : 'Mute Notifications'}</span>
                  <input
                    type="checkbox"
                    checked={mode.muteNotifications}
                    onChange={(e) => updateMode(mode.id, { muteNotifications: e.target.checked })}
                    className="accent-[#D6B66D]"
                  />
                </label>

                <div className="pt-1">
                  <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] mb-1.5">
                    {lang === 'ar' ? 'الويدجت الظاهرة في هذا الوضع:' : 'Visible widgets in this mode:'}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(['digital_clock', 'calendar', 'weather', 'music_player', 'audio_visualizer', 'sticky_notes', 'todo_list', 'timer', 'system_monitor'] as const).map(
                      (wk) => {
                        const on = mode.visibleWidgetKinds.includes(wk);
                        return (
                          <button
                            key={wk}
                            type="button"
                            onClick={() => toggleWidgetInMode(mode, wk)}
                            className={`px-2 py-1 rounded-md text-[11px] ${
                              on ? 'bg-[#D6B66D]/20 text-[#D6B66D]' : 'bg-black/5 dark:bg-white/5 opacity-60'
                            }`}
                          >
                            {wk.replace('_', ' ')}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFocusMode(mode.id);
                  notify(
                    lang === 'ar' ? `تم تفعيل ${mode.nameAr}` : `Activated ${mode.nameEn}`,
                    'success',
                  );
                }}
                className={`w-full py-2.5 rounded-xl text-xs font-semibold ${
                  active ? 'bg-[#D6B66D] text-[#0B1020]' : 'bg-black/10 dark:bg-white/10 hover:bg-[#D6B66D]/20'
                }`}
              >
                {active ? (lang === 'ar' ? 'إعادة تطبيق الإعدادات' : 'Reapply Mode') : lang === 'ar' ? 'تفعيل الوضع' : 'Activate Mode'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
