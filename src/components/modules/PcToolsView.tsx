import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  Camera,
  Clipboard,
  Cpu,
  FileImage,
  HardDrive,
  Lock,
  Power,
  RefreshCw,
  RotateCcw,
  Video,
  Wifi,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { getDesktopBridge } from '../../core/platform/desktopBridge';

export function PcToolsView() {
  const { state, systemMetrics, refreshSystemMetrics, updateState, setFocusMode, notify } = useOryvia();
  const lang = state.preferences.language;

  const [battery, setBattery] = useState<{ level: number; charging: boolean } | null>(null);
  const [recordingScreen, setRecordingScreen] = useState(false);
  const [convertFormat, setConvertFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/webp');
  const [extractedFiles, setExtractedFiles] = useState<Array<{ name: string; size: number; url: string }>>([]);
  const [confirmPower, setConfirmPower] = useState<'lock' | 'restart' | 'shutdown' | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (nav.getBattery) {
      void nav
        .getBattery()
        .then((b) => setBattery({ level: Math.round(b.level * 100), charging: b.charging }))
        .catch(() => {});
    }
  }, []);

  const captureScreenshot = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0);
      stream.getTracks().forEach((t) => t.stop());

      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `oryvia_screenshot_${Date.now()}.png`;
        a.click();
        URL.revokeObjectURL(url);
        notify(lang === 'ar' ? 'تم التقاط وحفظ لقطة الشاشة' : 'Screenshot captured and saved', 'success');
      }, 'image/png');
    } catch {
      notify(
        lang === 'ar' ? 'تم إلغاء التقاط الشاشة أو تعذر الوصول' : 'Screen capture cancelled or unavailable',
        'info',
      );
    }
  };

  const toggleScreenRecord = async () => {
    if (recordingScreen && recorderRef.current) {
      recorderRef.current.stop();
      setRecordingScreen(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      screenStreamRef.current = stream;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `oryvia_recording_${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        notify(lang === 'ar' ? 'تم حفظ تسجيل الشاشة' : 'Screen recording saved', 'success');
      };
      rec.start();
      recorderRef.current = rec;
      setRecordingScreen(true);
    } catch {
      notify(lang === 'ar' ? 'تعذر بدء تسجيل الشاشة' : 'Screen recording cancelled or unavailable', 'info');
    }
  };

  const captureClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        notify(lang === 'ar' ? 'الحافظة فارغة' : 'Clipboard is empty', 'info');
        return;
      }
      updateState((prev) => ({
        ...prev,
        clipboardHistory: [
          { id: `cb_${Date.now()}`, text, copiedAt: new Date().toISOString() },
          ...prev.clipboardHistory.slice(0, 19),
        ],
      }));
      notify(lang === 'ar' ? 'تم حفظ النص من الحافظة' : 'Saved from clipboard', 'success');
    } catch {
      notify(
        lang === 'ar'
          ? 'يرجى منح المتصفح إذن قراءة الحافظة'
          : 'Clipboard read permission denied by browser',
        'error',
      );
    }
  };

  const compressToZip = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const zip = new JSZip();
    for (const f of Array.from(files)) {
      zip.file(f.name, await f.arrayBuffer());
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oryvia_archive_${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    notify(lang === 'ar' ? 'تم ضغط الملفات في أرشيف ZIP' : 'Files compressed into ZIP archive', 'success');
  };

  const extractZip = async (file: File | undefined) => {
    if (!file) return;
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const out: Array<{ name: string; size: number; url: string }> = [];
      for (const [name, entry] of Object.entries(zip.files)) {
        if (entry.dir) continue;
        const blob = await entry.async('blob');
        out.push({ name, size: blob.size, url: URL.createObjectURL(blob) });
      }
      setExtractedFiles(out);
      notify(
        lang === 'ar' ? `تم فك ضغط ${out.length} ملف` : `Extracted ${out.length} file(s)`,
        'success',
      );
    } catch {
      notify(lang === 'ar' ? 'ملف ZIP غير صالح' : 'Invalid ZIP archive', 'error');
    }
  };

  const convertImage = async (file: File | undefined) => {
    if (!file) return;
    const img = new Image();
    const srcUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d')?.drawImage(img, 0, 0);
      URL.revokeObjectURL(srcUrl);
      const ext = convertFormat.split('/')[1];
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const dl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = dl;
          a.download = `${file.name.replace(/\.[^.]+$/, '')}.${ext}`;
          a.click();
          URL.revokeObjectURL(dl);
          notify(lang === 'ar' ? `تم تحويل الصورة إلى ${ext.toUpperCase()}` : `Converted image to ${ext.toUpperCase()}`, 'success');
        },
        convertFormat,
        0.92,
      );
    };
    img.src = srcUrl;
  };

  return (
    <div className="space-y-5 pb-24">
      {/* Real Hardware & OS Monitoring */}
      <div className="oryvia-glass rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Cpu className="w-4 h-4 text-[#D6B66D]" />
            <span>{lang === 'ar' ? 'مراقبة العتاد والنظام (بيانات فعلية)' : 'Real System & Hardware Monitor'}</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshSystemMetrics()}
            className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>

        {systemMetrics ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 space-y-1">
              <div className="text-[#535C73] dark:text-[#A5AEC1]">CPU · {systemMetrics.cpuCores} Cores</div>
              <div className="text-2xl font-bold font-mono-tabular">{systemMetrics.cpuUsagePercent}%</div>
              <div className="text-[11px] truncate opacity-75">{systemMetrics.cpuModel}</div>
            </div>
            <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 space-y-1">
              <div className="text-[#535C73] dark:text-[#A5AEC1]">RAM</div>
              <div className="text-2xl font-bold font-mono-tabular">{systemMetrics.memory.usedPercent}%</div>
              <div className="text-[11px] font-mono-tabular opacity-75">
                {(systemMetrics.memory.usedBytes / 1073741824).toFixed(2)} /{' '}
                {(systemMetrics.memory.totalBytes / 1073741824).toFixed(2)} GB
              </div>
            </div>
            <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 space-y-1">
              <div className="text-[#535C73] dark:text-[#A5AEC1] flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'التخزين' : 'Disk Storage'}</span>
              </div>
              <div className="text-2xl font-bold font-mono-tabular">{systemMetrics.disk.usedPercent}%</div>
              <div className="text-[11px] font-mono-tabular opacity-75">
                {(systemMetrics.disk.freeBytes / 1073741824).toFixed(1)} GB {lang === 'ar' ? 'متاح' : 'free'}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 space-y-1">
              <div className="text-[#535C73] dark:text-[#A5AEC1] flex items-center gap-1">
                <Wifi className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'الشبكة والبطارية' : 'Network & Battery'}</span>
              </div>
              <div className="text-sm font-semibold font-mono-tabular">
                {systemMetrics.network.interfaces[0]?.address || 'Localhost'}
              </div>
              <div className="text-[11px] opacity-75">
                {battery
                  ? `${battery.level}% ${battery.charging ? '(Charging)' : ''}`
                  : lang === 'ar'
                    ? 'GPU والبطارية الكاملة عبر Windows Electron'
                    : 'Full GPU/Battery via Electron Windows'}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Screen Capture, Compression, Image Converter */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="oryvia-glass rounded-2xl p-5 space-y-3 text-xs">
          <div className="text-sm font-semibold">{lang === 'ar' ? 'التقاط وتسجيل الشاشة' : 'Screen Capture & Recording'}</div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void captureScreenshot()}
              className="py-2.5 px-3 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4" />
              <span>{lang === 'ar' ? 'التقاط صورة شاشة (PNG)' : 'Take Screenshot (PNG)'}</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleScreenRecord()}
              className={`py-2.5 px-3 rounded-xl font-semibold flex items-center justify-center gap-2 ${
                recordingScreen ? 'bg-red-500 text-white' : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10'
              }`}
            >
              <Video className="w-4 h-4" />
              <span>
                {recordingScreen
                  ? lang === 'ar'
                    ? 'إيقاف وحفظ التسجيل'
                    : 'Stop & Save Video'
                  : lang === 'ar'
                    ? 'بدء تسجيل الشاشة (WebM)'
                    : 'Record Screen (WebM)'}
              </span>
            </button>
          </div>
        </div>

        <div className="oryvia-glass rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Archive className="w-4 h-4 text-[#8172B5]" />
            <span>{lang === 'ar' ? 'ضغط وفك ضغط الملفات (ZIP)' : 'File Compression & Extraction'}</span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="py-2.5 px-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-center cursor-pointer hover:border-[#D6B66D]">
              <span>{lang === 'ar' ? 'اختر ملفات لضغطها (ZIP)' : 'Select Files to Compress (.zip)'}</span>
              <input type="file" multiple className="hidden" onChange={(e) => void compressToZip(e.target.files)} />
            </label>
            <label className="py-2.5 px-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-center cursor-pointer hover:border-[#8172B5]">
              <span>{lang === 'ar' ? 'فتح وفك أرشيف ZIP' : 'Extract .zip Archive'}</span>
              <input type="file" accept=".zip" className="hidden" onChange={(e) => void extractZip(e.target.files?.[0])} />
            </label>
          </div>
          {extractedFiles.length > 0 && (
            <div className="max-h-28 overflow-y-auto space-y-1 pt-1">
              {extractedFiles.map((f) => (
                <a
                  key={f.name}
                  href={f.url}
                  download={f.name}
                  className="block truncate text-[#D6B66D] hover:underline"
                >
                  {f.name} ({(f.size / 1024).toFixed(1)} KB)
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="oryvia-glass rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <FileImage className="w-4 h-4 text-[#D6B66D]" />
            <span>{lang === 'ar' ? 'تحويل صيغ الصور' : 'Image Format Converter'}</span>
          </div>
          <select
            value={convertFormat}
            onChange={(e) => setConvertFormat(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')}
            className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
          >
            <option value="image/webp">WebP</option>
            <option value="image/png">PNG</option>
            <option value="image/jpeg">JPEG</option>
          </select>
          <label className="block py-2.5 px-3 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold text-center cursor-pointer">
            <span>{lang === 'ar' ? 'اختر صورة للتحويل والتنزيل' : 'Choose Image to Convert'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => void convertImage(e.target.files?.[0])} />
          </label>
        </div>
      </div>

      {/* Clipboard History & Power / Mode Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="oryvia-glass rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold flex items-center gap-2">
              <Clipboard className="w-4 h-4 text-[#D6B66D]" />
              <span>{lang === 'ar' ? 'سجل الحافظة (بإذنك)' : 'Clipboard History (Opt-in)'}</span>
            </span>
            <button
              type="button"
              onClick={() => void captureClipboard()}
              className="px-3 py-1.5 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold"
            >
              {lang === 'ar' ? 'التقاط من الحافظة' : 'Capture Clipboard'}
            </button>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {state.clipboardHistory.length === 0 ? (
              <p className="text-[#535C73] dark:text-[#A5AEC1] py-4 text-center">
                {lang === 'ar' ? 'لا توجد عناصر محفوظة بعد.' : 'No saved clipboard items yet.'}
              </p>
            ) : (
              state.clipboardHistory.map((item) => (
                <div key={item.id} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2">
                  <span className="truncate">{item.text}</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(item.text);
                      notify(lang === 'ar' ? 'تم النسخ' : 'Copied', 'success');
                    }}
                    className="text-[#D6B66D] shrink-0"
                  >
                    {lang === 'ar' ? 'نسخ' : 'Copy'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="oryvia-glass rounded-2xl p-5 space-y-3 text-xs">
          <div className="text-sm font-semibold">{lang === 'ar' ? 'اختصارات النظام والطاقة' : 'System Modes & Power Shortcuts'}</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFocusMode('gaming')}
              className="px-3.5 py-2 rounded-xl bg-[#8172B5]/20 text-[#8172B5] font-semibold"
            >
              {lang === 'ar' ? 'تفعيل وضع الألعاب' : 'Activate Gaming Mode'}
            </button>
            <button
              type="button"
              onClick={() => setFocusMode('work')}
              className="px-3.5 py-2 rounded-xl bg-[#D6B66D]/20 text-[#D6B66D] font-semibold"
            >
              {lang === 'ar' ? 'تفعيل وضع التركيز' : 'Activate Focus Mode'}
            </button>
          </div>
          <div className="pt-2 border-t border-black/10 dark:border-white/10 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setConfirmPower('lock')}
              className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'قفل الشاشة' : 'Lock PC'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmPower('restart')}
              className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إعادة التشغيل' : 'Restart'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmPower('shutdown')}
              className="px-3 py-2 rounded-xl bg-red-500/15 text-red-400 flex items-center gap-1.5"
            >
              <Power className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إيقاف التشغيل' : 'Shut Down'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Modal for Power Actions */}
      {confirmPower && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmPower(null)}
        >
          <div className="w-full max-w-sm oryvia-surface rounded-2xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold">
              {lang === 'ar' ? `تأكيد أمر النظام: ${confirmPower}` : `Confirm System Action: ${confirmPower}`}
            </h3>
            <p className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
              {lang === 'ar'
                ? 'هل أنت متأكد من تنفيذ هذا الإجراء على نظام ويندوز؟'
                : 'Are you sure you want to execute this Windows power command?'}
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmPower(null)}
                className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await getDesktopBridge().powerAction?.(confirmPower);
                  setConfirmPower(null);
                  notify(res?.message || 'Action dispatched', res?.ok ? 'success' : 'info');
                }}
                className="px-4 py-2 rounded-xl bg-red-500 text-white font-semibold"
              >
                {lang === 'ar' ? 'تأكيد' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
