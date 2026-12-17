import { useState } from 'react';
import { Bot, Compass, Sparkles, X } from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { GENERATED_ASSETS } from '../../core/defaults';
import { calculatePrayerTimes, formatTimeRemaining } from '../../core/calendar/hijriAndPrayer';

export function DesktopCompanion() {
  const { state, now, setActiveSection, updatePreferences } = useOryvia();
  const { companionEnabled, companionStyle, language, prayerLat, prayerLon, prayerMethod } = state.preferences;
  const [expanded, setExpanded] = useState(false);

  if (!companionEnabled) return null;

  const nextTask = state.tasks.find((t) => !t.completed);
  const prayers = calculatePrayerTimes(now, prayerLat, prayerLon, prayerMethod);

  return (
    <div className="fixed bottom-20 end-5 z-30 flex flex-col items-end gap-2.5">
      {expanded && (
        <div className="w-72 oryvia-glass rounded-2xl p-4 shadow-2xl space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#D6B66D]">{state.preferences.assistantName}</span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="text-[#A5AEC1] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5 text-xs text-[#535C73] dark:text-[#A5AEC1]">
            <p>
              {language === 'ar'
                ? `الصلاة القادمة: ${prayers.nextPrayer.labelAr} (${prayers.nextPrayer.time}) · بعد ${formatTimeRemaining(prayers.nextPrayer.minutesRemaining, 'ar')}`
                : `Next prayer: ${prayers.nextPrayer.labelEn} (${prayers.nextPrayer.time}) · in ${formatTimeRemaining(prayers.nextPrayer.minutesRemaining, 'en')}`}
            </p>
            {nextTask && (
              <p className="truncate">
                {language === 'ar' ? `المهمة التالية: ${nextTask.title}` : `Next task: ${nextTask.title}`}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setActiveSection('ai');
                setExpanded(false);
              }}
              className="flex-1 py-2 px-3 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'فتح المساعد' : 'Open Assistant'}</span>
            </button>
            <button
              type="button"
              onClick={() => updatePreferences({ companionEnabled: false })}
              className="py-2 px-2.5 rounded-xl bg-black/5 dark:bg-white/5 text-xs text-[#535C73] dark:text-[#A5AEC1]"
              title={language === 'ar' ? 'إخفاء الرفيق' : 'Hide companion'}
            >
              {language === 'ar' ? 'إخفاء' : 'Hide'}
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        title={language === 'ar' ? 'الرفيق المكتبي' : 'Desktop Companion'}
        className="w-14 h-14 rounded-2xl oryvia-glass shadow-xl overflow-hidden flex items-center justify-center hover:scale-105 transition-transform duration-200 border border-[#D6B66D]/40"
      >
        {companionStyle === 'owl' ? (
          <img
            src={GENERATED_ASSETS.companionOwl}
            alt="ORYVIA Companion"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : companionStyle === 'orb' ? (
          <Sparkles className="w-6 h-6 text-[#D6B66D]" />
        ) : (
          <Compass className="w-6 h-6 text-[#8172B5]" />
        )}
      </button>
    </div>
  );
}
