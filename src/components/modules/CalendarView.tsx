import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Moon, Plus, Trash2 } from 'lucide-react';
import {
  calculatePrayerTimes,
  formatTimeRemaining,
  getDaysUntilOccasion,
  getHijriDate,
  ISLAMIC_OCCASIONS,
  PRESET_CITIES,
} from '../../core/calendar/hijriAndPrayer';
import { useOryvia } from '../../core/context/OryviaContext';
import type { CalendarEvent } from '../../core/types';

export function CalendarView() {
  const { state, now, updatePreferences, updateState, deleteSyncedItem } = useOryvia();
  const lang = state.preferences.language;

  const [viewMonth, setViewMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [title, setTitle] = useState('');
  const [dateIso, setDateIso] = useState(() => now.toISOString().slice(0, 10));
  const [kind, setKind] = useState<CalendarEvent['kind']>('event');
  const [notes, setNotes] = useState('');

  const hijriToday = getHijriDate(now, state.preferences.hijriOffset);
  const prayers = calculatePrayerTimes(
    now,
    state.preferences.prayerLat,
    state.preferences.prayerLon,
    state.preferences.prayerMethod,
  );
  const daysToRamadan = getDaysUntilOccasion(now, 9, 1, state.preferences.hijriOffset);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ date: Date | null; iso: string }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ date: null, iso: `empty_${i}` });
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ date, iso });
    }
    return cells;
  }, [viewMonth]);

  const addEvent = () => {
    if (!title.trim()) return;
    const nowIso = new Date().toISOString();
    const evt: CalendarEvent = {
      id: `evt_${Date.now()}`,
      title: title.trim(),
      dateIso,
      kind,
      notes: notes.trim(),
      reminderMinutes: 30,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => ({ ...prev, events: [evt, ...prev.events] }));
    setTitle('');
    setNotes('');
  };

  const removeEvent = (id: string) => {
    updateState((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
    deleteSyncedItem('events', id);
  };

  const weekdayLabels =
    lang === 'ar'
      ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-5 pb-24">
      {/* Top Dual Summary & Prayer Countdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="oryvia-glass rounded-2xl p-5 space-y-2">
          <div className="text-xs text-[#D6B66D] font-semibold">
            {lang === 'ar' ? 'التاريخ الهجري والميلادي' : 'Combined Gregorian & Hijri'}
          </div>
          <div className="text-lg font-bold">{lang === 'ar' ? hijriToday.formattedAr : hijriToday.formattedEn}</div>
          <div className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
            {now.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </div>
          <div className="pt-2 flex items-center gap-2 text-xs">
            <span>{lang === 'ar' ? 'تعديل الهجري:' : 'Hijri Adjustment:'}</span>
            <select
              value={state.preferences.hijriOffset}
              onChange={(e) => updatePreferences({ hijriOffset: Number(e.target.value) })}
              className="px-2 py-1 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
            >
              {[-2, -1, 0, 1, 2].map((off) => (
                <option key={off} value={off}>
                  {off > 0 ? `+${off}` : off} {lang === 'ar' ? 'يوم' : 'day'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="oryvia-glass rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#8172B5] font-semibold flex items-center gap-1.5">
              <Moon className="w-4 h-4" />
              <span>{lang === 'ar' ? 'العد التنازلي لرمضان والمناسبات' : 'Ramadan & Occasions'}</span>
            </span>
          </div>
          <div className="text-2xl font-bold font-mono-tabular">
            {daysToRamadan === 0
              ? lang === 'ar'
                ? 'رمضان كريم الآن'
                : 'Ramadan is here'
              : lang === 'ar'
                ? `${daysToRamadan} يوماً حتى رمضان`
                : `${daysToRamadan} days to Ramadan`}
          </div>
          <div className="space-y-1 pt-1 text-xs text-[#535C73] dark:text-[#A5AEC1]">
            {ISLAMIC_OCCASIONS.slice(0, 3).map((occ) => {
              const days = getDaysUntilOccasion(now, occ.month, occ.day, state.preferences.hijriOffset);
              return (
                <div key={occ.titleEn} className="flex justify-between">
                  <span>{lang === 'ar' ? occ.titleAr : occ.titleEn}</span>
                  <span className="font-mono-tabular">
                    {days} {lang === 'ar' ? 'يوم' : 'd'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Prayer Times Card */}
        <div className="oryvia-glass rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#D6B66D] flex items-center gap-1.5">
              <Compass className="w-4 h-4" />
              <span>
                {lang === 'ar'
                  ? `الصلاة القادمة: ${prayers.nextPrayer.labelAr}`
                  : `Next: ${prayers.nextPrayer.labelEn}`}
              </span>
            </span>
            <span className="font-mono-tabular">
              {prayers.nextPrayer.time} ({formatTimeRemaining(prayers.nextPrayer.minutesRemaining, lang)})
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={state.preferences.prayerCity}
              onChange={(e) => {
                const city = PRESET_CITIES.find((c) => c.nameEn === e.target.value);
                if (city) {
                  updatePreferences({ prayerCity: city.nameEn, prayerLat: city.lat, prayerLon: city.lon });
                }
              }}
              className="px-2 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
            >
              {PRESET_CITIES.map((c) => (
                <option key={c.nameEn} value={c.nameEn}>
                  {lang === 'ar' ? c.nameAr : c.nameEn}
                </option>
              ))}
            </select>
            <select
              value={state.preferences.prayerMethod}
              onChange={(e) =>
                updatePreferences({
                  prayerMethod: e.target.value as 'MWL' | 'UmmAlQura' | 'Egyptian' | 'ISNA' | 'Karachi',
                })
              }
              className="px-2 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
            >
              <option value="UmmAlQura">Umm al-Qura</option>
              <option value="Egyptian">Egyptian</option>
              <option value="MWL">MWL</option>
              <option value="ISNA">ISNA</option>
              <option value="Karachi">Karachi</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-mono-tabular">
            {[
              [lang === 'ar' ? 'الفجر' : 'Fajr', prayers.fajr],
              [lang === 'ar' ? 'الشروق' : 'Sunrise', prayers.sunrise],
              [lang === 'ar' ? 'الظهر' : 'Dhuhr', prayers.dhuhr],
              [lang === 'ar' ? 'العصر' : 'Asr', prayers.asr],
              [lang === 'ar' ? 'المغرب' : 'Maghrib', prayers.maghrib],
              [lang === 'ar' ? 'العشاء' : 'Isha', prayers.isha],
            ].map(([name, time]) => (
              <div key={name} className="p-1.5 rounded-lg bg-black/5 dark:bg-white/5">
                <div className="text-[#535C73] dark:text-[#A5AEC1]">{name}</div>
                <div className="font-semibold">{time}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monthly Combined Calendar + Events Manager */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 oryvia-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {viewMonth.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}
                className="p-2 rounded-lg bg-black/5 dark:bg-white/5"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1))}
                className="px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 text-xs"
              >
                {lang === 'ar' ? 'اليوم' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}
                className="p-2 rounded-lg bg-black/5 dark:bg-white/5"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-[#535C73] dark:text-[#A5AEC1]">
            {weekdayLabels.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              if (!cell.date) return <div key={cell.iso} className="h-16 rounded-xl" />;
              const isToday = cell.iso === now.toISOString().slice(0, 10);
              const hCell = getHijriDate(cell.date, state.preferences.hijriOffset);
              const dayEvents = state.events.filter((e) => e.dateIso === cell.iso);
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setDateIso(cell.iso)}
                  className={`h-16 p-2 rounded-xl border text-start flex flex-col justify-between transition-colors ${
                    isToday
                      ? 'border-[#D6B66D] bg-[#D6B66D]/15'
                      : dateIso === cell.iso
                        ? 'border-[#8172B5] bg-[#8172B5]/10'
                        : 'border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between w-full font-mono-tabular text-xs">
                    <span className="font-semibold">{cell.date.getDate()}</span>
                    <span className="text-[10px] text-[#B8913A] dark:text-[#D6B66D]">{hCell.day}</span>
                  </div>
                  {dayEvents.length > 0 && (
                    <div className="text-[10px] truncate text-[#8172B5] font-medium">{dayEvents[0].title}</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Add Event / Birthday / Countdown */}
        <div className="oryvia-glass rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold">
            {lang === 'ar' ? 'إضافة مناسبة، عيد ميلاد، أو عد تنازلي' : 'Add Event, Birthday, or Countdown'}
          </h3>
          <div className="space-y-2.5 text-xs">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === 'ar' ? 'عنوان الحدث...' : 'Event title...'}
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as CalendarEvent['kind'])}
                className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              >
                <option value="event">{lang === 'ar' ? 'حدث' : 'Event'}</option>
                <option value="birthday">{lang === 'ar' ? 'عيد ميلاد' : 'Birthday'}</option>
                <option value="reminder">{lang === 'ar' ? 'تذكير' : 'Reminder'}</option>
                <option value="countdown">{lang === 'ar' ? 'عد تنازلي' : 'Countdown'}</option>
              </select>
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder={lang === 'ar' ? 'ملاحظات...' : 'Notes...'}
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <button
              type="button"
              onClick={addEvent}
              className="w-full py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'حفظ في التقويم' : 'Save to Calendar'}</span>
            </button>
          </div>

          <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10 max-h-64 overflow-y-auto">
            {state.events.map((evt) => {
              const diffDays = Math.ceil((Date.parse(evt.dateIso) - now.getTime()) / 86400000);
              return (
                <div
                  key={evt.id}
                  className="p-3 rounded-xl bg-black/5 dark:bg-white/5 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{evt.title}</div>
                    <div className="text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular">
                      {evt.dateIso} · {evt.kind} ·{' '}
                      {diffDays >= 0
                        ? lang === 'ar'
                          ? `متبقي ${diffDays} يوم`
                          : `${diffDays}d left`
                        : lang === 'ar'
                          ? 'مضى'
                          : 'Past'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeEvent(evt.id)}
                    className="p-1 text-red-400 hover:bg-red-500/10 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
