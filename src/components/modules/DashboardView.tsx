import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar as CalendarIcon,
  CheckCircle2,
  Circle,
  CloudSun,
  Cpu,
  Eye,
  EyeOff,
  FolderKanban,
  Music,
  Pause,
  Play,
  RefreshCw,
  Settings2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { calculatePrayerTimes, formatTimeRemaining, getHijriDate } from '../../core/calendar/hijriAndPrayer';
import { t } from '../../core/i18n/translations';
import type { DashboardCardConfig } from '../../core/types';

function describeWmoWeather(code: number, lang: 'ar' | 'en'): string {
  if (code === 0) return lang === 'ar' ? 'سماء صافية' : 'Clear Sky';
  if (code <= 3) return lang === 'ar' ? 'غائم جزئياً' : 'Partly Cloudy';
  if (code <= 48) return lang === 'ar' ? 'ضباب خفيف' : 'Foggy';
  if (code <= 67) return lang === 'ar' ? 'أمطار' : 'Rain';
  if (code <= 77) return lang === 'ar' ? 'ثلوج' : 'Snow';
  if (code <= 82) return lang === 'ar' ? 'زخات مطر' : 'Rain Showers';
  return lang === 'ar' ? 'عاصفة رعدية' : 'Thunderstorm';
}

export function DashboardView() {
  const {
    state,
    now,
    setActiveSection,
    updateState,
    updatePreferences,
    systemMetrics,
    weather,
    weatherLoading,
    weatherError,
    refreshWeather,
    activeTrack,
    isPlaying,
    togglePlayPause,
    nextTrack,
    prevTrack,
  } = useOryvia();

  const [customizing, setCustomizing] = useState(false);
  const lang = state.preferences.language;
  const hour = now.getHours();
  const greeting =
    hour < 12 ? t(lang, 'welcomeMorning') : hour < 18 ? t(lang, 'welcomeAfternoon') : t(lang, 'welcomeEvening');

  const hijri = getHijriDate(now, state.preferences.hijriOffset);
  const prayers = calculatePrayerTimes(
    now,
    state.preferences.prayerLat,
    state.preferences.prayerLon,
    state.preferences.prayerMethod,
  );

  const timeFormatted = now.toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    ...(state.preferences.showSeconds ? { second: '2-digit' } : {}),
    hour12: !state.preferences.clock24Hour,
  });

  const gregorianDate = now.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const sortedCards = [...state.dashboardCards].sort((a, b) => a.order - b.order);

  const toggleCardVisibility = (id: string) => {
    updateState((prev) => ({
      ...prev,
      dashboardCards: prev.dashboardCards.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c)),
    }));
  };

  const toggleCardSpan = (id: string) => {
    updateState((prev) => ({
      ...prev,
      dashboardCards: prev.dashboardCards.map((c) => (c.id === id ? { ...c, span: c.span === 2 ? 1 : 2 } : c)),
    }));
  };

  const moveCard = (id: string, delta: -1 | 1) => {
    updateState((prev) => {
      const list = [...prev.dashboardCards].sort((a, b) => a.order - b.order);
      const idx = list.findIndex((c) => c.id === id);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return prev;
      const [item] = list.splice(idx, 1);
      list.splice(targetIdx, 0, item);
      return {
        ...prev,
        dashboardCards: list.map((c, i) => ({ ...c, order: i + 1 })),
      };
    });
  };

  const toggleTask = (taskId: string) => {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((tk) =>
        tk.id === taskId
          ? {
              ...tk,
              completed: !tk.completed,
              status: !tk.completed ? 'done' : 'todo',
              updatedAt: new Date().toISOString(),
            }
          : tk,
      ),
    }));
  };

  const cardLabel = (kind: DashboardCardConfig['kind']): string => {
    const map: Record<DashboardCardConfig['kind'], { ar: string; en: string }> = {
      welcome: { ar: 'رسالة الترحيب', en: 'Welcome Banner' },
      clock: { ar: 'الساعة الرقمية', en: 'Digital Clock' },
      weather: { ar: 'الطقس المباشر', en: 'Weather' },
      calendar: { ar: 'التقويم وأوقات الصلاة', en: 'Calendar & Prayer' },
      reminders: { ar: 'التذكيرات القادمة', en: 'Upcoming Reminders' },
      tasks: { ar: 'المهام اليومية', en: 'Daily Tasks' },
      projects: { ar: 'المشاريع الحديثة', en: 'Recent Projects' },
      music: { ar: 'الموسيقى قيد التشغيل', en: 'Now Playing' },
      shortcuts: { ar: 'اختصارات سريعة', en: 'Quick Shortcuts' },
      system: { ar: 'حالة النظام', en: 'System Status' },
    };
    return map[kind][lang];
  };

  return (
    <div className="space-y-5 pb-24">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
          {gregorianDate} · {lang === 'ar' ? hijri.formattedAr : hijri.formattedEn}
        </div>
        <button
          type="button"
          onClick={() => setCustomizing((v) => !v)}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
            customizing
              ? 'bg-[#D6B66D] text-[#0B1020]'
              : 'oryvia-glass hover:border-[#D6B66D]/50 text-[#101524] dark:text-[#F4F4F7]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{customizing ? t(lang, 'doneCustomizing') : t(lang, 'customizeDashboard')}</span>
        </button>
      </div>

      {/* Customization panel when active */}
      {customizing && (
        <div className="oryvia-glass rounded-2xl p-4 space-y-3">
          <div className="text-sm font-semibold text-[#D6B66D]">
            {lang === 'ar' ? 'إدارة وترتيب بطاقات لوحة التحكم' : 'Manage & Reorder Dashboard Cards'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {sortedCards.map((card, idx) => (
              <div
                key={card.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs"
              >
                <span className="truncate font-medium">{cardLabel(card.kind)}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleCardSpan(card.id)}
                    className="px-2 py-1 rounded-md bg-black/10 dark:bg-white/10"
                    title={lang === 'ar' ? 'تبديل الحجم' : 'Toggle width'}
                  >
                    {card.span === 2 ? '2×' : '1×'}
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCard(card.id, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCard(card.id, 1)}
                    disabled={idx === sortedCards.length - 1}
                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCardVisibility(card.id)}
                    className={`p-1 rounded ${card.visible ? 'text-[#D6B66D]' : 'text-[#535C73] dark:text-[#A5AEC1]'}`}
                  >
                    {card.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bento Dashboard Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {sortedCards
          .filter((c) => c.visible)
          .map((card) => {
            const spanClass = card.span === 2 ? 'md:col-span-2' : 'md:col-span-1';

            if (card.kind === 'welcome') {
              return (
                <section
                  key={card.id}
                  className={`${spanClass} oryvia-glass rounded-2xl p-6 flex flex-col justify-between gap-4`}
                >
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[#B8913A] dark:text-[#D6B66D]">
                      ORYVIA · {t(lang, 'brandTagline')}
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight text-[#101524] dark:text-[#F4F4F7]">
                      {greeting}
                    </h2>
                    <p className="text-sm text-[#535C73] dark:text-[#A5AEC1]">
                      {lang === 'ar'
                        ? `لديك ${state.tasks.filter((tk) => !tk.completed).length} مهام نشطة و ${state.projects.filter((p) => !p.archived).length} مشاريع قيد المتابعة.`
                        : `You have ${state.tasks.filter((tk) => !tk.completed).length} open tasks across ${state.projects.filter((p) => !p.archived).length} active projects.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveSection('ai')}
                      className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold hover:opacity-90 transition-opacity"
                    >
                      {lang === 'ar' ? `اسأل ${state.preferences.assistantName}` : `Ask ${state.preferences.assistantName}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSection('focus')}
                      className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs font-medium"
                    >
                      {lang === 'ar' ? 'تغيير وضع التركيز' : 'Switch Focus Mode'}
                    </button>
                  </div>
                </section>
              );
            }

            if (card.kind === 'clock') {
              return (
                <section
                  key={card.id}
                  className={`${spanClass} oryvia-glass rounded-2xl p-6 flex flex-col justify-between`}
                >
                  <div className="flex items-center justify-between text-xs text-[#535C73] dark:text-[#A5AEC1]">
                    <span>{lang === 'ar' ? 'الوقت الحالي' : 'Local Time'}</span>
                    <button
                      type="button"
                      onClick={() => updatePreferences({ clock24Hour: !state.preferences.clock24Hour })}
                      className="hover:text-[#D6B66D]"
                    >
                      {state.preferences.clock24Hour ? '24H' : '12H'}
                    </button>
                  </div>
                  <div className="text-3xl sm:text-4xl font-semibold font-mono-tabular text-[#101524] dark:text-[#F4F4F7] my-3">
                    {timeFormatted}
                  </div>
                  <div className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
                    {Intl.DateTimeFormat().resolvedOptions().timeZone}
                  </div>
                </section>
              );
            }

            if (card.kind === 'weather') {
              return (
                <section
                  key={card.id}
                  className={`${spanClass} oryvia-glass rounded-2xl p-5 flex flex-col justify-between gap-3`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#535C73] dark:text-[#A5AEC1] flex items-center gap-1.5">
                      <CloudSun className="w-4 h-4 text-[#D6B66D]" />
                      <span>{state.preferences.prayerCity}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void refreshWeather()}
                      className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
                      title={lang === 'ar' ? 'تحديث الطقس' : 'Refresh weather'}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                  {weather ? (
                    <>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-bold font-mono-tabular">
                          {Math.round(weather.current.temperature_2m)}°C
                        </span>
                        <span className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
                          {describeWmoWeather(weather.current.weather_code, lang)}
                        </span>
                      </div>
                      <div className="text-xs text-[#535C73] dark:text-[#A5AEC1] tabular-nums">
                        {lang === 'ar'
                          ? `الرطوبة ${weather.current.relative_humidity_2m}% · الرياح ${Math.round(weather.current.wind_speed_10m)} كم/س`
                          : `Humidity ${weather.current.relative_humidity_2m}% · Wind ${Math.round(weather.current.wind_speed_10m)} km/h`}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
                      {weatherError || t(lang, 'loading')}
                    </div>
                  )}
                </section>
              );
            }

            if (card.kind === 'calendar') {
              return (
                <section
                  key={card.id}
                  className={`${spanClass} oryvia-glass rounded-2xl p-5 flex flex-col justify-between gap-2`}
                >
                  <div className="flex items-center justify-between text-xs text-[#535C73] dark:text-[#A5AEC1]">
                    <span className="flex items-center gap-1.5">
                      <CalendarIcon className="w-4 h-4 text-[#8172B5]" />
                      <span>{lang === 'ar' ? 'تقويم ELARA' : 'ELARA Calendar'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSection('calendar')}
                      className="text-[#B8913A] dark:text-[#D6B66D] hover:underline"
                    >
                      {lang === 'ar' ? 'التفاصيل' : 'Open'}
                    </button>
                  </div>
                  <div className="text-sm font-semibold">{lang === 'ar' ? hijri.formattedAr : hijri.formattedEn}</div>
                  <div className="text-xs text-[#535C73] dark:text-[#A5AEC1] tabular-nums">
                    {lang === 'ar'
                      ? `الصلاة القادمة: ${prayers.nextPrayer.labelAr} · ${prayers.nextPrayer.time} (${formatTimeRemaining(prayers.nextPrayer.minutesRemaining, 'ar')})`
                      : `Next Prayer: ${prayers.nextPrayer.labelEn} · ${prayers.nextPrayer.time} (${formatTimeRemaining(prayers.nextPrayer.minutesRemaining, 'en')})`}
                  </div>
                </section>
              );
            }

            if (card.kind === 'music') {
              return (
                <section
                  key={card.id}
                  className={`${spanClass} oryvia-glass rounded-2xl p-5 flex flex-col justify-between gap-3`}
                >
                  <div className="flex items-center justify-between text-xs text-[#535C73] dark:text-[#A5AEC1]">
                    <span className="flex items-center gap-1.5">
                      <Music className="w-4 h-4 text-[#D6B66D]" />
                      <span>{lang === 'ar' ? 'المشغل الصوتي' : 'Now Playing'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSection('music')}
                      className="text-[#B8913A] dark:text-[#D6B66D] hover:underline"
                    >
                      {lang === 'ar' ? 'المكتبة' : 'Library'}
                    </button>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{activeTrack?.title || '—'}</div>
                    <div className="text-xs text-[#535C73] dark:text-[#A5AEC1] truncate">
                      {activeTrack?.artist || ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void prevTrack()}
                      className="p-2 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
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
                      className="p-2 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </section>
              );
            }

            if (card.kind === 'tasks') {
              return (
                <section key={card.id} className={`${spanClass} oryvia-glass rounded-2xl p-5 space-y-3`}>
                  <div className="flex items-center justify-between text-xs text-[#535C73] dark:text-[#A5AEC1]">
                    <span>{lang === 'ar' ? 'المهام اليومية' : 'Daily Tasks'}</span>
                    <button
                      type="button"
                      onClick={() => setActiveSection('projects')}
                      className="text-[#B8913A] dark:text-[#D6B66D] hover:underline"
                    >
                      {lang === 'ar' ? 'الكل' : 'All'}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {state.tasks.slice(0, 4).map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className="w-full flex items-center gap-2.5 text-start text-xs hover:text-[#D6B66D] transition-colors"
                      >
                        {task.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#A5AEC1] shrink-0" />
                        )}
                        <span className={`truncate ${task.completed ? 'line-through opacity-60' : ''}`}>
                          {task.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            }

            if (card.kind === 'projects') {
              return (
                <section key={card.id} className={`${spanClass} oryvia-glass rounded-2xl p-5 space-y-3`}>
                  <div className="flex items-center justify-between text-xs text-[#535C73] dark:text-[#A5AEC1]">
                    <span className="flex items-center gap-1.5">
                      <FolderKanban className="w-4 h-4 text-[#8172B5]" />
                      <span>{lang === 'ar' ? 'المشاريع النشطة' : 'Recent Projects'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSection('projects')}
                      className="text-[#B8913A] dark:text-[#D6B66D] hover:underline"
                    >
                      {lang === 'ar' ? 'إدارة' : 'Manage'}
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {state.projects.slice(0, 3).map((proj) => (
                      <div key={proj.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium truncate">{proj.title}</span>
                          <span className="font-mono-tabular text-[#D6B66D]">{proj.progress}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div className="h-full bg-[#D6B66D]" style={{ width: `${proj.progress}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (card.kind === 'reminders') {
              return (
                <section key={card.id} className={`${spanClass} oryvia-glass rounded-2xl p-5 space-y-3`}>
                  <div className="flex items-center justify-between text-xs text-[#535C73] dark:text-[#A5AEC1]">
                    <span>{lang === 'ar' ? 'التذكيرات والمناسبات' : 'Upcoming Reminders'}</span>
                    <button
                      type="button"
                      onClick={() => setActiveSection('calendar')}
                      className="text-[#B8913A] dark:text-[#D6B66D] hover:underline"
                    >
                      {lang === 'ar' ? 'عرض' : 'View'}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {state.events.slice(0, 3).map((evt) => (
                      <div key={evt.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium">{evt.title}</span>
                        <span className="font-mono-tabular text-[#535C73] dark:text-[#A5AEC1] shrink-0">
                          {evt.dateIso}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (card.kind === 'shortcuts') {
              return (
                <section key={card.id} className={`${spanClass} oryvia-glass rounded-2xl p-5 space-y-3`}>
                  <div className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
                    {lang === 'ar' ? 'اختصارات سريعة' : 'Quick Shortcuts'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { sec: 'wallpapers' as const, ar: 'الخلفيات', en: 'Wallpapers' },
                      { sec: 'widgets' as const, ar: 'الويدجت', en: 'Widgets' },
                      { sec: 'notes' as const, ar: 'الملاحظات', en: 'Notes' },
                      { sec: 'tools' as const, ar: 'الأدوات', en: 'PC Tools' },
                    ].map((sc) => (
                      <button
                        key={sc.sec}
                        type="button"
                        onClick={() => setActiveSection(sc.sec)}
                        className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-[#D6B66D]/15 text-xs font-medium text-start transition-colors"
                      >
                        {sc[lang]}
                      </button>
                    ))}
                  </div>
                </section>
              );
            }

            // System status card
            return (
              <section key={card.id} className={`${spanClass} oryvia-glass rounded-2xl p-5 space-y-3`}>
                <div className="flex items-center justify-between text-xs text-[#535C73] dark:text-[#A5AEC1]">
                  <span className="flex items-center gap-1.5">
                    <Cpu className="w-4 h-4 text-[#D6B66D]" />
                    <span>{lang === 'ar' ? 'نظرة عامة على النظام' : 'System Status Overview'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSection('tools')}
                    className="flex items-center gap-1 text-[#B8913A] dark:text-[#D6B66D] hover:underline"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'الأدوات' : 'Tools'}</span>
                  </button>
                </div>
                {systemMetrics ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                      <div className="text-[#535C73] dark:text-[#A5AEC1]">{lang === 'ar' ? 'المعالج' : 'CPU'}</div>
                      <div className="text-lg font-bold font-mono-tabular mt-1">
                        {systemMetrics.cpuUsagePercent}%
                      </div>
                      <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] truncate">
                        {systemMetrics.cpuCores} {lang === 'ar' ? 'أنوية' : 'cores'}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                      <div className="text-[#535C73] dark:text-[#A5AEC1]">{lang === 'ar' ? 'الذاكرة' : 'RAM'}</div>
                      <div className="text-lg font-bold font-mono-tabular mt-1">
                        {systemMetrics.memory.usedPercent}%
                      </div>
                      <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular">
                        {(systemMetrics.memory.usedBytes / 1073741824).toFixed(1)} /{' '}
                        {(systemMetrics.memory.totalBytes / 1073741824).toFixed(1)} GB
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                      <div className="text-[#535C73] dark:text-[#A5AEC1]">{lang === 'ar' ? 'التخزين' : 'Storage'}</div>
                      <div className="text-lg font-bold font-mono-tabular mt-1">
                        {systemMetrics.disk.usedPercent}%
                      </div>
                      <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular">
                        {(systemMetrics.disk.freeBytes / 1073741824).toFixed(0)} GB {lang === 'ar' ? 'متاح' : 'free'}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                      <div className="text-[#535C73] dark:text-[#A5AEC1]">{lang === 'ar' ? 'المنصة' : 'Host'}</div>
                      <div className="text-sm font-semibold mt-1 truncate">{systemMetrics.platform}</div>
                      <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular">
                        {systemMetrics.arch}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#535C73] dark:text-[#A5AEC1]">{t(lang, 'loading')}</div>
                )}
              </section>
            );
          })}
      </div>
    </div>
  );
}
