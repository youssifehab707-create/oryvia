import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Eye,
  EyeOff,
  Pause,
  Pin,
  Play,
  RotateCcw,
  Save,
  SkipForward,
} from 'lucide-react';
import { audioEngine } from '../../core/audio/audioEngine';
import { calculatePrayerTimes, getHijriDate } from '../../core/calendar/hijriAndPrayer';
import { useOryvia } from '../../core/context/OryviaContext';
import { getDesktopBridge } from '../../core/platform/desktopBridge';
import type { DesktopWidgetConfig } from '../../core/types';

function AnalogClockFace({ now, accent }: { now: Date; accent: string }) {
  const sec = now.getSeconds() * 6;
  const min = now.getMinutes() * 6 + now.getSeconds() * 0.1;
  const hr = (now.getHours() % 12) * 30 + now.getMinutes() * 0.5;
  return (
    <svg viewBox="0 0 120 120" className="w-28 h-28 mx-auto">
      <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
      <line
        x1="60"
        y1="60"
        x2={60 + 26 * Math.sin((hr * Math.PI) / 180)}
        y2={60 - 26 * Math.cos((hr * Math.PI) / 180)}
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <line
        x1="60"
        y1="60"
        x2={60 + 38 * Math.sin((min * Math.PI) / 180)}
        y2={60 - 38 * Math.cos((min * Math.PI) / 180)}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="60"
        y1="60"
        x2={60 + 44 * Math.sin((sec * Math.PI) / 180)}
        y2={60 - 44 * Math.cos((sec * Math.PI) / 180)}
        stroke={accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="60" cy="60" r="3" fill={accent} />
    </svg>
  );
}

function MiniAudioVisualizer({ accent }: { accent: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { isPlaying } = useOryvia();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const buf = new Uint8Array(64);
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const active = audioEngine.getFrequencyData(buf);
      const bars = 24;
      const barW = canvas.width / bars;
      for (let i = 0; i < bars; i++) {
        const val = active ? buf[i] / 255 : 0.04;
        const h = Math.max(3, val * canvas.height);
        ctx.fillStyle = accent;
        ctx.fillRect(i * barW + 1, canvas.height - h, barW - 2, h);
      }
      if (isPlaying) {
        raf = requestAnimationFrame(draw);
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [accent, isPlaying]);

  return <canvas ref={canvasRef} width={250} height={70} className="w-full h-16" />;
}

export function WidgetsView() {
  const {
    state,
    now,
    weather,
    systemMetrics,
    activeTrack,
    isPlaying,
    togglePlayPause,
    nextTrack,
    updateState,
    setActiveSection,
    notify,
  } = useOryvia();
  const lang = state.preferences.language;

  const [selectedId, setSelectedId] = useState<string>(state.widgets[0]?.id || 'w_digital_clock');
  const [layoutName, setLayoutName] = useState('');
  const [dragState, setDragState] = useState<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [resizeState, setResizeState] = useState<{ id: string; startX: number; startY: number; origW: number; origH: number } | null>(null);

  // Interactive timer & stopwatch states
  const [timerSec, setTimerSec] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
    if (nav.getBattery) {
      void nav.getBattery().then((b) => setBatteryLevel(Math.round(b.level * 100))).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!swRunning) return;
    const id = setInterval(() => setSwMs((m) => m + 100), 100);
    return () => clearInterval(id);
  }, [swRunning]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (dragState) {
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        updateState((prev) => ({
          ...prev,
          widgets: prev.widgets.map((w) =>
            w.id === dragState.id
              ? { ...w, x: Math.max(0, dragState.origX + dx), y: Math.max(0, dragState.origY + dy) }
              : w,
          ),
        }));
      } else if (resizeState) {
        const dx = e.clientX - resizeState.startX;
        const dy = e.clientY - resizeState.startY;
        updateState((prev) => ({
          ...prev,
          widgets: prev.widgets.map((w) =>
            w.id === resizeState.id
              ? {
                  ...w,
                  width: Math.max(200, Math.min(520, resizeState.origW + dx)),
                  height: Math.max(120, Math.min(420, resizeState.origH + dy)),
                }
              : w,
          ),
        }));
      }
    };
    const onUp = () => {
      setDragState(null);
      setResizeState(null);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragState, resizeState, updateState]);

  const selectedWidget = state.widgets.find((w) => w.id === selectedId) || state.widgets[0];

  const updateWidget = (id: string, patch: Partial<DesktopWidgetConfig>) => {
    updateState((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  };

  const saveCurrentLayout = () => {
    if (!layoutName.trim()) return;
    updateState((prev) => ({
      ...prev,
      widgetLayouts: [
        ...prev.widgetLayouts,
        { id: `wl_${Date.now()}`, name: layoutName.trim(), widgets: prev.widgets },
      ],
    }));
    setLayoutName('');
    notify(lang === 'ar' ? 'تم حفظ تخطيط الويدجت' : 'Widget layout saved', 'success');
  };

  const stickyNote = state.notes.find((n) => n.isSticky) || state.notes[0];
  const hijri = getHijriDate(now, state.preferences.hijriOffset);
  const prayers = calculatePrayerTimes(
    now,
    state.preferences.prayerLat,
    state.preferences.prayerLon,
    state.preferences.prayerMethod,
  );

  const renderWidgetBody = (w: DesktopWidgetConfig) => {
    switch (w.kind) {
      case 'digital_clock':
        return (
          <div className="text-center py-2">
            <div className="text-3xl font-bold font-mono-tabular">
              {now.toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </div>
            <div className="text-xs opacity-75 mt-1">{now.toLocaleDateString()}</div>
          </div>
        );
      case 'analog_clock':
        return <AnalogClockFace now={now} accent={w.accentColor} />;
      case 'calendar':
        return (
          <div className="space-y-1 text-xs">
            <div className="font-semibold text-sm">{lang === 'ar' ? hijri.formattedAr : hijri.formattedEn}</div>
            <div className="opacity-80">{now.toDateString()}</div>
            <div className="pt-1 text-[11px]" style={{ color: w.accentColor }}>
              {lang === 'ar'
                ? `القادمة: ${prayers.nextPrayer.labelAr} (${prayers.nextPrayer.time})`
                : `Next: ${prayers.nextPrayer.labelEn} (${prayers.nextPrayer.time})`}
            </div>
          </div>
        );
      case 'weather':
        return weather ? (
          <div className="space-y-1">
            <div className="text-2xl font-bold font-mono-tabular">{Math.round(weather.current.temperature_2m)}°C</div>
            <div className="text-xs opacity-75">
              {state.preferences.prayerCity} · {weather.current.relative_humidity_2m}% RH
            </div>
          </div>
        ) : (
          <div className="text-xs opacity-70">{lang === 'ar' ? 'جاري جلب الطقس...' : 'Loading weather...'}</div>
        );
      case 'music_player':
        return (
          <div className="space-y-2">
            <div className="text-xs font-semibold truncate">{activeTrack?.title || '—'}</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void togglePlayPause()}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#0B1020]"
                style={{ backgroundColor: w.accentColor }}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => void nextTrack()}
                className="p-1.5 rounded-lg bg-white/10"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      case 'audio_visualizer':
        return <MiniAudioVisualizer accent={w.accentColor} />;
      case 'sticky_notes':
        return (
          <textarea
            value={stickyNote?.content || ''}
            onChange={(e) => {
              if (!stickyNote) return;
              const val = e.target.value;
              updateState((prev) => ({
                ...prev,
                notes: prev.notes.map((n) =>
                  n.id === stickyNote.id ? { ...n, content: val, updatedAt: new Date().toISOString() } : n,
                ),
              }));
            }}
            className="w-full h-24 bg-transparent text-xs outline-none resize-none"
            placeholder={lang === 'ar' ? 'اكتب ملاحظة سريعة...' : 'Quick sticky note...'}
          />
        );
      case 'todo_list':
        return (
          <div className="space-y-1.5 text-xs">
            {state.tasks.slice(0, 4).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  updateState((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((tk) =>
                      tk.id === t.id ? { ...tk, completed: !tk.completed, updatedAt: new Date().toISOString() } : tk,
                    ),
                  }))
                }
                className="w-full flex items-center gap-2 text-start"
              >
                {t.completed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 opacity-60 shrink-0" />
                )}
                <span className={`truncate ${t.completed ? 'line-through opacity-50' : ''}`}>{t.title}</span>
              </button>
            ))}
          </div>
        );
      case 'timer':
        return (
          <div className="space-y-2 text-center">
            <div className="text-2xl font-bold font-mono-tabular">
              {String(Math.floor(timerSec / 60)).padStart(2, '0')}:{String(timerSec % 60).padStart(2, '0')}
            </div>
            <div className="flex justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                className="px-3 py-1 rounded-lg text-[#0B1020] font-semibold"
                style={{ backgroundColor: w.accentColor }}
              >
                {timerRunning ? (lang === 'ar' ? 'إيقاف' : 'Pause') : lang === 'ar' ? 'بدء' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSec(25 * 60);
                }}
                className="p-1.5 rounded-lg bg-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      case 'stopwatch':
        return (
          <div className="space-y-2 text-center">
            <div className="text-2xl font-bold font-mono-tabular">{(swMs / 1000).toFixed(1)}s</div>
            <div className="flex justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSwRunning((v) => !v)}
                className="px-3 py-1 rounded-lg text-[#0B1020] font-semibold"
                style={{ backgroundColor: w.accentColor }}
              >
                {swRunning ? (lang === 'ar' ? 'إيقاف' : 'Stop') : lang === 'ar' ? 'بدء' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwRunning(false);
                  setSwMs(0);
                }}
                className="p-1.5 rounded-lg bg-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      case 'system_monitor':
        return systemMetrics ? (
          <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
            <div>CPU: {systemMetrics.cpuUsagePercent}%</div>
            <div>RAM: {systemMetrics.memory.usedPercent}%</div>
            <div>Disk: {systemMetrics.disk.usedPercent}%</div>
            <div>Cores: {systemMetrics.cpuCores}</div>
          </div>
        ) : (
          <div className="text-xs opacity-70">Loading...</div>
        );
      case 'battery_storage':
        return (
          <div className="space-y-1.5 text-xs font-mono-tabular">
            <div>
              {lang === 'ar' ? 'البطارية' : 'Battery'}:{' '}
              {batteryLevel !== null ? `${batteryLevel}%` : lang === 'ar' ? 'غير متوفر (مكتبي)' : 'N/A (Desktop)'}
            </div>
            <div>
              {lang === 'ar' ? 'التخزين المتاح' : 'Free Disk'}:{' '}
              {systemMetrics ? `${(systemMetrics.disk.freeBytes / 1073741824).toFixed(1)} GB` : '—'}
            </div>
          </div>
        );
      case 'quick_shortcuts':
        return (
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <button type="button" onClick={() => setActiveSection('notes')} className="p-1.5 rounded bg-white/10">
              {lang === 'ar' ? 'ملاحظات' : 'Notes'}
            </button>
            <button type="button" onClick={() => setActiveSection('music')} className="p-1.5 rounded bg-white/10">
              {lang === 'ar' ? 'الموسيقى' : 'Music'}
            </button>
            <button type="button" onClick={() => setActiveSection('ai')} className="p-1.5 rounded bg-white/10">
              {lang === 'ar' ? 'المساعد' : 'AI'}
            </button>
            <button type="button" onClick={() => setActiveSection('files')} className="p-1.5 rounded bg-white/10">
              {lang === 'ar' ? 'الملفات' : 'Files'}
            </button>
          </div>
        );
      case 'upcoming_events':
        return (
          <div className="space-y-1 text-xs">
            {state.events.slice(0, 3).map((e) => (
              <div key={e.id} className="flex justify-between gap-2">
                <span className="truncate">{e.title}</span>
                <span className="font-mono-tabular opacity-75">{e.dateIso}</span>
              </div>
            ))}
          </div>
        );
    }
  };

  return (
    <div className="space-y-5 pb-24">
      {/* Widget Toggle Bar & Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 oryvia-glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{lang === 'ar' ? 'مكتبة الويدجت (14 ويدجت)' : 'Widget Catalog (14 Widgets)'}</h2>
            <span className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
              {lang === 'ar' ? 'اسحب وحرّك أي ويدجت على اللوحة' : 'Drag to reposition & resize on canvas'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {state.widgets.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  setSelectedId(w.id);
                  updateWidget(w.id, { visible: !w.visible });
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  w.visible
                    ? 'bg-[#D6B66D] text-[#0B1020]'
                    : 'bg-black/5 dark:bg-white/5 text-[#535C73] dark:text-[#A5AEC1]'
                }`}
              >
                {w.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{lang === 'ar' ? w.titleAr : w.titleEn}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Widget Style Controls */}
        {selectedWidget && (
          <div className="oryvia-glass rounded-2xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#D6B66D]">
                {lang === 'ar' ? selectedWidget.titleAr : selectedWidget.titleEn}
              </span>
              <button
                type="button"
                onClick={async () => {
                  const res = await getDesktopBridge().spawnFloatingWidget?.(selectedWidget.id);
                  notify(res?.message || 'Widget window action triggered', 'info');
                }}
                className="flex items-center gap-1 text-[#8172B5] hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{lang === 'ar' ? 'نافذة عائمة' : 'Float Window'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span>{lang === 'ar' ? 'الشفافية' : 'Opacity'}</span>
                <input
                  type="range"
                  min="0.3"
                  max="1"
                  step="0.05"
                  value={selectedWidget.opacity}
                  onChange={(e) => updateWidget(selectedWidget.id, { opacity: Number(e.target.value) })}
                  className="w-full accent-[#D6B66D]"
                />
              </label>
              <label className="space-y-1">
                <span>{lang === 'ar' ? 'النمط' : 'Style'}</span>
                <select
                  value={selectedWidget.style}
                  onChange={(e) =>
                    updateWidget(selectedWidget.id, { style: e.target.value as DesktopWidgetConfig['style'] })
                  }
                  className="w-full px-2 py-1 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                >
                  <option value="glass">Glass</option>
                  <option value="solid">Solid</option>
                  <option value="minimal">Minimal</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2">
                <span>{lang === 'ar' ? 'اللون' : 'Color'}</span>
                <input
                  type="color"
                  value={selectedWidget.accentColor}
                  onChange={(e) => updateWidget(selectedWidget.id, { accentColor: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent"
                />
              </label>
              <button
                type="button"
                onClick={() => updateWidget(selectedWidget.id, { alwaysOnTop: !selectedWidget.alwaysOnTop })}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 border ${
                  selectedWidget.alwaysOnTop ? 'border-[#D6B66D] text-[#D6B66D]' : 'border-black/10 dark:border-white/10'
                }`}
              >
                <Pin className="w-3 h-3" />
                <span>{lang === 'ar' ? 'فوق النوافذ' : 'Always on Top'}</span>
              </button>
            </div>

            {/* Save Layout */}
            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={layoutName}
                onChange={(e) => setLayoutName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم التخطيط...' : 'Layout name...'}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
              <button
                type="button"
                onClick={saveCurrentLayout}
                className="px-3 py-1.5 rounded-lg bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1"
              >
                <Save className="w-3 h-3" />
                <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
              </button>
            </div>

            {state.widgetLayouts.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {state.widgetLayouts.map((ly) => (
                  <button
                    key={ly.id}
                    type="button"
                    onClick={() => updateState((prev) => ({ ...prev, widgets: ly.widgets }))}
                    className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-[#D6B66D]/20"
                  >
                    {ly.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Interactive Freeform Desktop Widget Canvas */}
      <div
        dir="ltr"
        className="relative w-full min-h-[620px] rounded-2xl border border-black/10 dark:border-white/10 bg-black/10 dark:bg-[#0B1020]/45 overflow-auto"
      >
        {state.widgets
          .filter((w) => w.visible)
          .map((w) => {
            const bgStyle: React.CSSProperties =
              w.style === 'minimal'
                ? { backgroundColor: 'transparent', borderColor: w.accentColor }
                : w.style === 'solid'
                  ? { backgroundColor: `rgba(24, 36, 58, ${w.opacity})` }
                  : {
                      backgroundColor: `rgba(18, 26, 45, ${w.opacity})`,
                      backdropFilter: 'blur(16px)',
                    };
            return (
              <div
                key={w.id}
                onClick={() => setSelectedId(w.id)}
                style={{
                  left: w.x,
                  top: w.y,
                  width: w.width,
                  height: w.height,
                  zIndex: w.alwaysOnTop ? 20 : selectedId === w.id ? 10 : 1,
                  ...bgStyle,
                }}
                className={`absolute rounded-2xl border p-3.5 text-[#F4F4F7] shadow-xl flex flex-col justify-between select-none ${
                  selectedId === w.id ? 'border-[#D6B66D]' : 'border-white/15'
                }`}
              >
                <div
                  onMouseDown={(e) =>
                    setDragState({ id: w.id, startX: e.clientX, startY: e.clientY, origX: w.x, origY: w.y })
                  }
                  className="flex items-center justify-between text-xs font-semibold cursor-grab active:cursor-grabbing pb-1.5 border-b border-white/10"
                >
                  <span style={{ color: w.accentColor }}>{lang === 'ar' ? w.titleAr : w.titleEn}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateWidget(w.id, { visible: false });
                    }}
                    className="opacity-60 hover:opacity-100"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 overflow-hidden py-1.5">{renderWidgetBody(w)}</div>

                <div
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setResizeState({
                      id: w.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origW: w.width,
                      origH: w.height,
                    });
                  }}
                  title="Drag to resize"
                  className="self-end w-3.5 h-3.5 cursor-nwse-resize border-b-2 border-r-2 border-white/40"
                />
              </div>
            );
          })}
      </div>
    </div>
  );
}
