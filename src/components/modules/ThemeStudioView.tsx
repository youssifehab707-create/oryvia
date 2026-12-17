import { useState } from 'react';
import { Check, Palette, RotateCcw, Save } from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import type { ThemePreset } from '../../core/types';

export function ThemeStudioView() {
  const { state, updatePreferences, updateState, notify } = useOryvia();
  const lang = state.preferences.language;
  const [presetName, setPresetName] = useState('');

  const applyPreset = (p: ThemePreset) => {
    updatePreferences({
      themeMode: p.mode,
      accentColor: p.accentColor,
      secondaryAccent: p.secondaryAccent,
      glassOpacity: p.glassOpacity,
      widgetStyle: p.widgetStyle,
      iconStyle: p.iconStyle,
    });
    notify(lang === 'ar' ? `تم تطبيق ثيم ${p.nameAr}` : `Applied theme: ${p.nameEn}`, 'success');
  };

  const saveCustomPreset = () => {
    if (!presetName.trim()) return;
    const preset: ThemePreset = {
      id: `preset_${Date.now()}`,
      nameAr: presetName.trim(),
      nameEn: presetName.trim(),
      mode: state.preferences.themeMode,
      accentColor: state.preferences.accentColor,
      secondaryAccent: state.preferences.secondaryAccent,
      glassOpacity: state.preferences.glassOpacity,
      widgetStyle: state.preferences.widgetStyle,
      iconStyle: state.preferences.iconStyle,
    };
    updateState((prev) => ({ ...prev, themePresets: [preset, ...prev.themePresets] }));
    setPresetName('');
    notify(lang === 'ar' ? 'تم حفظ الثيم المخصص' : 'Custom theme saved', 'success');
  };

  const restoreDefaultTheme = () => {
    updatePreferences({
      themeMode: 'dark',
      accentColor: '#D6B66D',
      secondaryAccent: '#8172B5',
      glassOpacity: 0.78,
      fontScale: 1,
      widgetStyle: 'glass',
      iconStyle: 'outlined',
    });
    notify(lang === 'ar' ? 'تمت استعادة المظهر الافتراضي الفاخر' : 'Restored Dark Luxury default theme', 'success');
  };

  return (
    <div className="space-y-5 pb-24">
      {/* Live Appearance Controls */}
      <div className="oryvia-glass rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Palette className="w-4 h-4 text-[#D6B66D]" />
            <span>{lang === 'ar' ? 'تخصيص الألوان والشفافية والخطوط' : 'Colors, Glass, Widgets & Typography'}</span>
          </div>
          <button
            type="button"
            onClick={restoreDefaultTheme}
            className="px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 text-xs flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'استعادة الافتراضي' : 'Restore Default'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 space-y-2">
            <div className="font-semibold">{lang === 'ar' ? 'وضع الإضاءة' : 'Theme Mode'}</div>
            <div className="flex gap-2">
              {(['dark', 'light'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updatePreferences({ themeMode: m })}
                  className={`flex-1 py-2 rounded-lg font-semibold ${
                    state.preferences.themeMode === m ? 'bg-[#D6B66D] text-[#0B1020]' : 'bg-black/10 dark:bg-white/10'
                  }`}
                >
                  {m === 'dark' ? (lang === 'ar' ? 'داكن فاخر' : 'Dark Luxury') : lang === 'ar' ? 'فاتح' : 'Light Mode'}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 space-y-2">
            <div className="font-semibold">{lang === 'ar' ? 'الألوان المميزة' : 'Accent Palette'}</div>
            <div className="flex items-center justify-between">
              <span>{lang === 'ar' ? 'اللون الأساسي' : 'Primary Accent'}</span>
              <input
                type="color"
                value={state.preferences.accentColor}
                onChange={(e) => updatePreferences({ accentColor: e.target.value })}
                className="w-8 h-8 rounded cursor-pointer bg-transparent"
              />
            </div>
            <div className="flex items-center justify-between">
              <span>{lang === 'ar' ? 'اللون الثانوي' : 'Secondary Accent'}</span>
              <input
                type="color"
                value={state.preferences.secondaryAccent}
                onChange={(e) => updatePreferences({ secondaryAccent: e.target.value })}
                className="w-8 h-8 rounded cursor-pointer bg-transparent"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 space-y-2">
            <div className="font-semibold">{lang === 'ar' ? 'الشفافية وحجم الخط' : 'Transparency & Typography'}</div>
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span>{lang === 'ar' ? 'شفافية الزجاج' : 'Glass Opacity'}</span>
                <span className="font-mono-tabular">{Math.round(state.preferences.glassOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.45}
                max={0.96}
                step={0.02}
                value={state.preferences.glassOpacity}
                onChange={(e) => updatePreferences({ glassOpacity: Number(e.target.value) })}
                className="w-full accent-[#D6B66D]"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span>{lang === 'ar' ? 'مقياس الخط' : 'Font Scale'}</span>
                <span className="font-mono-tabular">{state.preferences.fontScale.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.2}
                step={0.05}
                value={state.preferences.fontScale}
                onChange={(e) => updatePreferences({ fontScale: Number(e.target.value) })}
                className="w-full accent-[#D6B66D]"
              />
            </label>
          </div>
        </div>

        {/* Save Custom Theme */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-black/10 dark:border-white/10 text-xs">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder={lang === 'ar' ? 'اسم الثيم الجديد...' : 'Save current setup as theme...'}
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
          />
          <button
            type="button"
            onClick={saveCustomPreset}
            className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'حفظ الثيم' : 'Save Theme'}</span>
          </button>
        </div>
      </div>

      {/* Saved Presets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.themePresets.map((preset) => {
          const isCurrent =
            state.preferences.themeMode === preset.mode &&
            state.preferences.accentColor.toLowerCase() === preset.accentColor.toLowerCase();
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`oryvia-glass rounded-2xl p-5 text-start space-y-3 border transition-colors ${
                isCurrent ? 'border-[#D6B66D]' : 'border-black/10 dark:border-white/10 hover:border-[#D6B66D]/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">{lang === 'ar' ? preset.nameAr : preset.nameEn}</span>
                {isCurrent && <Check className="w-4 h-4 text-[#D6B66D]" />}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full border border-white/20" style={{ backgroundColor: preset.accentColor }} />
                <span className="w-6 h-6 rounded-full border border-white/20" style={{ backgroundColor: preset.secondaryAccent }} />
                <span className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
                  {preset.mode} · {preset.widgetStyle}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
