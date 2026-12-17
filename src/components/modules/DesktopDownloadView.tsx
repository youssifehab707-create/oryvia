import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  Laptop,
  RefreshCw,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { navLabels } from '../../core/i18n/translations';
import {
  ALLOWED_DEEP_LINK_SECTIONS,
  buildDesktopProtocolUrl,
  getDesktopBridge,
  type DesktopInfo,
} from '../../core/platform/desktopBridge';
import type { NavSectionId } from '../../core/types';

interface ReleaseStatusResponse {
  available: boolean;
  runningInDesktop?: boolean;
  version: string;
  assetName?: string;
  expectedArtifact?: string;
  sizeBytes?: number | null;
  downloadUrl?: string;
  releaseUrl?: string | null;
  publishedAt?: string | null;
  releaseNotes?: string | null;
  repoChecked?: string | null;
  supportedOs?: string;
  source?: 'local-release' | 'github-release' | 'desktop-runtime' | 'none';
  message?: string;
  error?: string;
}

const SAFE_DOWNLOAD_PREFIXES = [
  '/api/desktop/download/',
  'https://github.com/',
  'https://objects.githubusercontent.com/',
];

function isSafeDownloadUrl(url?: string): url is string {
  if (!url || typeof url !== 'string') return false;
  return SAFE_DOWNLOAD_PREFIXES.some((prefix) => url.startsWith(prefix));
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

const PROTOCOL_SECTION_OPTIONS: NavSectionId[] = [
  'dashboard',
  'notes',
  'projects',
  'calendar',
  'music',
  'ai',
  'wallpapers',
  'settings',
];

export function DesktopDownloadView() {
  const { state, user, lastSyncedAt, isSyncing, triggerSync, signIn, notify } = useOryvia();
  const lang = state.preferences.language;
  const bridge = getDesktopBridge();

  const [repoSlug, setRepoSlug] = useState<string>(() => {
    try {
      return localStorage.getItem('oryvia_github_repo') || '';
    } catch {
      return '';
    }
  });
  const [releaseStatus, setReleaseStatus] = useState<ReleaseStatusResponse | null>(null);
  const [loadingRelease, setLoadingRelease] = useState(true);
  const [desktopInfo, setDesktopInfo] = useState<DesktopInfo | null>(null);
  const [targetSection, setTargetSection] = useState<NavSectionId>('dashboard');
  const [confirmProtocolOpen, setConfirmProtocolOpen] = useState(false);

  const checkReleaseStatus = useCallback(
    async (explicitRepo?: string) => {
      setLoadingRelease(true);
      try {
        const repoToCheck = (explicitRepo !== undefined ? explicitRepo : repoSlug).trim();
        const url = repoToCheck
          ? `/api/desktop/release-status?repo=${encodeURIComponent(repoToCheck)}`
          : '/api/desktop/release-status';
        const res = await fetch(url);
        const data = (await res.json()) as ReleaseStatusResponse;
        setReleaseStatus(data);
        if (!repoToCheck && data.repoChecked) {
          setRepoSlug(data.repoChecked);
        }
        if (repoToCheck && res.ok) {
          try {
            localStorage.setItem('oryvia_github_repo', data.repoChecked || repoToCheck);
          } catch {
            // ignore storage errors
          }
        }
      } catch {
        setReleaseStatus({
          available: false,
          version: '1.0.0',
          expectedArtifact: 'ORYVIA-Setup-1.0.0.exe',
          supportedOs: 'Windows 10 / Windows 11 (x64)',
          source: 'none',
          message:
            lang === 'ar'
              ? 'تعذر التحقق من حالة الإصدار حالياً (وضع عدم الاتصال).'
              : 'Could not check release status while offline.',
        });
      } finally {
        setLoadingRelease(false);
      }
    },
    [lang, repoSlug],
  );

  useEffect(() => {
    void checkReleaseStatus();
    if (bridge.isElectron) {
      void bridge.getDesktopInfo().then((info) => {
        if (info) setDesktopInfo(info);
      });
    }
  }, [bridge.isElectron]); // eslint-disable-line react-hooks/exhaustive-deps

  const validatedProtocolUri = buildDesktopProtocolUrl(
    ALLOWED_DEEP_LINK_SECTIONS.has(targetSection) ? targetSection : 'dashboard',
  );

  const launchDesktopViaProtocol = () => {
    setConfirmProtocolOpen(false);
    const link = document.createElement('a');
    link.href = validatedProtocolUri;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    notify(
      lang === 'ar'
        ? `تم إرسال طلب فتح ${validatedProtocolUri} — إذا لم يكن التطبيق مثبتاً، شغّل ملف التثبيت أولاً.`
        : `Requested ${validatedProtocolUri}. If ORYVIA Desktop is not installed yet, install it first.`,
      'info',
    );
  };

  const installerReady = Boolean(
    releaseStatus?.available && isSafeDownloadUrl(releaseStatus.downloadUrl),
  );

  return (
    <div className="space-y-6 pb-24 max-w-6xl mx-auto">
      {/* Primary Focal Card: Windows Desktop Installer */}
      <section className="oryvia-glass rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular">
              <span className="text-[#B8913A] dark:text-[#D6B66D] font-semibold">ORYVIA Desktop</span>
              <span aria-hidden="true">·</span>
              <span>v{releaseStatus?.version || '1.0.0'}</span>
              <span aria-hidden="true">·</span>
              <span>{releaseStatus?.supportedOs || 'Windows 10 / Windows 11 (x64)'}</span>
              <span aria-hidden="true">·</span>
              <span>NSIS (.exe)</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold text-[#101524] dark:text-[#F4F4F7] tracking-tight">
              {lang === 'ar'
                ? 'تحميل ORYVIA لسطح مكتب ويندوز'
                : 'ORYVIA for Windows Desktop'}
            </h2>

            <p className="text-sm text-[#535C73] dark:text-[#A5AEC1] leading-relaxed">
              {lang === 'ar'
                ? 'تطبيق Electron أصلي لويندوز 10 و 11 يضم نفس مساحة العمل والخلفيات والموسيقى والملاحظات مع دعم العمل دون اتصال ومزامنة حساب Google و Firestore نفسه.'
                : 'Native Electron application for Windows 10 and Windows 11 sharing your full ORYVIA workspace, offline storage, system wallpaper controls, and real-time Firebase Auth & Firestore sync.'}
            </p>
          </div>

          {/* Real Installer Action Area (Never exposes a broken/fake download link) */}
          <div className="shrink-0 flex flex-col items-stretch sm:items-end gap-2.5 min-w-[260px]">
            {loadingRelease ? (
              <div className="px-5 py-3 rounded-xl bg-black/5 dark:bg-white/5 text-xs text-[#535C73] dark:text-[#A5AEC1] flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#D6B66D]" />
                <span>{lang === 'ar' ? 'جاري التحقق من ملف التثبيت...' : 'Checking published installer...'}</span>
              </div>
            ) : installerReady && releaseStatus?.downloadUrl ? (
              <>
                <a
                  href={releaseStatus.downloadUrl}
                  download={releaseStatus.assetName || releaseStatus.expectedArtifact}
                  rel="noopener noreferrer"
                  className="px-6 py-3.5 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold text-sm flex items-center justify-center gap-2.5 hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'ar' ? 'تحميل لويندوز (.exe)' : 'Download for Windows (.exe)'}
                  </span>
                </a>
                <div className="text-xs text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular text-center sm:text-end">
                  {releaseStatus.assetName} · {formatBytes(releaseStatus.sizeBytes)}
                </div>
              </>
            ) : (
              <div className="space-y-2 text-start sm:text-end">
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-black/10 dark:bg-white/10 text-[#535C73] dark:text-[#A5AEC1] font-semibold text-sm flex items-center justify-center gap-2 cursor-not-allowed opacity-75 whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'ملف التثبيت غير منشور بعد'
                      : 'Installer Not Published Yet'}
                  </span>
                </button>
                <p className="text-xs text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular">
                  {lang === 'ar'
                    ? `الملف المتوقع: ${releaseStatus?.expectedArtifact || 'ORYVIA-Setup-1.0.0.exe'}`
                    : `Target artifact: ${releaseStatus?.expectedArtifact || 'ORYVIA-Setup-1.0.0.exe'}`}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Hairline separator & Live GitHub Release Checker */}
        <div className="pt-5 border-t border-black/10 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <div className="font-semibold text-[#101524] dark:text-[#F4F4F7]">
              {lang === 'ar'
                ? 'التحقق من إصدار GitHub Releases الفعلي'
                : 'Verify Published GitHub Release (.exe)'}
            </div>
            <p className="text-[#535C73] dark:text-[#A5AEC1]">
              {releaseStatus?.repoChecked
                ? `${releaseStatus.repoChecked} · ${releaseStatus.message || (lang === 'ar' ? 'تم العثور على ملف التثبيت.' : 'Installer verified.')}`
                : lang === 'ar'
                  ? 'يتم تفعيل زر التحميل تلقائياً فقط عند توفر ملف .exe حقيقي من بناء GitHub Actions أو مجلد release/ المحلي.'
                  : 'The download button activates automatically only when an actual .exe asset is detected from GitHub Releases or release/.'}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void checkReleaseStatus(repoSlug);
            }}
            className="flex flex-wrap items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={repoSlug}
              onChange={(e) => setRepoSlug(e.target.value)}
              placeholder="owner/repo or https://github.com/owner/repo"
              dir="ltr"
              className="px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs font-mono-tabular outline-none w-64 focus:border-[#D6B66D]/60"
            />
            <button
              type="submit"
              disabled={loadingRelease}
              className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-[#D6B66D]/20 font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingRelease ? 'animate-spin' : ''}`} />
              <span>{lang === 'ar' ? 'تحقق الآن' : 'Check Release'}</span>
            </button>
          </form>
        </div>

        {releaseStatus?.error && (
          <div className="text-xs text-amber-400">
            {lang === 'ar'
              ? 'أدخل اسم المستودع بصيغة owner/repo (مثال: youssif/oryvia-desktop) أو رابطه على GitHub.'
              : releaseStatus.error}
          </div>
        )}
      </section>

      {/* Two-Column Grid: Desktop-to-Web Bridge & Cloud Account Parity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Desktop <-> Web Protocol Bridge */}
        <section className="oryvia-glass rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Laptop className="w-5 h-5 text-[#D6B66D]" />
                <h3 className="text-base font-semibold">
                  {lang === 'ar'
                    ? 'الربط الآمن بين الويب وتطبيق ويندوز'
                    : 'Secure Web-to-Desktop Bridge'}
                </h3>
              </div>
              <span className="text-xs font-mono-tabular text-[#535C73] dark:text-[#A5AEC1]">
                {bridge.isElectron
                  ? `Electron · ${desktopInfo?.arch || 'x64'}`
                  : lang === 'ar'
                    ? 'بيئة المتصفح'
                    : 'Web Browser'}
              </span>
            </div>

            <p className="text-xs text-[#535C73] dark:text-[#A5AEC1] leading-relaxed">
              {bridge.isElectron
                ? lang === 'ar'
                  ? 'أنت تعمل الآن داخل نسخة سطح المكتب الفعلية لـ ORYVIA. بروتوكول oryvia:// مسجل ويستقبل الروابط العميقة بأمان دون السماح للمواقع بالوصول لملفات جهازك.'
                  : 'You are currently running inside the ORYVIA Windows Desktop runtime. The oryvia:// custom protocol is active with strict section allowlisting and zero filesystem exposure.'
                : lang === 'ar'
                  ? 'إذا كان تطبيق ORYVIA مثبتاً على جهاز ويندوز لديك، يمكنك الانتقال مباشرة إلى أي قسم داخل التطبيق عبر بروتوكول oryvia:// بعد تأكيدك الصريح.'
                  : 'If ORYVIA Desktop is installed on your Windows PC, you can launch directly into any workspace section using the verified oryvia:// URI protocol after confirming.'}
            </p>

            {bridge.isElectron && desktopInfo ? (
              <div className="pt-3 border-t border-black/10 dark:border-white/10 grid grid-cols-2 gap-3 text-xs font-mono-tabular">
                <div>
                  <div className="text-[#535C73] dark:text-[#A5AEC1]">
                    {lang === 'ar' ? 'إصدار التطبيق' : 'App Version'}
                  </div>
                  <div className="font-semibold mt-0.5">v{desktopInfo.version}</div>
                </div>
                <div>
                  <div className="text-[#535C73] dark:text-[#A5AEC1]">
                    {lang === 'ar' ? 'حالة الاتصال' : 'Network State'}
                  </div>
                  <div className="font-semibold mt-0.5">
                    {desktopInfo.online
                      ? lang === 'ar'
                        ? 'متصل'
                        : 'Online'
                      : lang === 'ar'
                        ? 'وضع محلي (دون إنترنت)'
                        : 'Offline Local Mode'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs">
                  <select
                    value={targetSection}
                    onChange={(e) => setTargetSection(e.target.value as NavSectionId)}
                    className="flex-1 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
                  >
                    {PROTOCOL_SECTION_OPTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {navLabels[sec][lang]}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setConfirmProtocolOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'فتح تطبيق ويندوز' : 'Open ORYVIA Desktop'}</span>
                  </button>
                </div>

                <div className="text-[11px] font-mono-tabular text-[#535C73] dark:text-[#A5AEC1]" dir="ltr">
                  URI: {validatedProtocolUri}
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center gap-2 text-xs text-[#535C73] dark:text-[#A5AEC1]">
            <ShieldCheck className="w-4 h-4 text-[#D6B66D] shrink-0" />
            <span>
              {lang === 'ar'
                ? 'يتحقق التطبيق من أسماء الأقسام المسموحة فقط ولا ينفّذ أي مسارات ملفات أو أوامر نظام من المتصفح.'
                : 'Deep-links allowlist workspace sections only and never pass file paths or shell commands from web pages.'}
            </span>
          </div>
        </section>

        {/* Shared Firebase Auth & Firestore Synchronization */}
        <section className="oryvia-glass rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Cloud className="w-5 h-5 text-[#8172B5]" />
                <h3 className="text-base font-semibold">
                  {lang === 'ar'
                    ? 'المزامنة المشتركة بين الويب وسطح المكتب'
                    : 'Web & Desktop Cloud Sync'}
                </h3>
              </div>
              <span className="text-xs font-mono-tabular text-[#535C73] dark:text-[#A5AEC1]">
                Firebase Auth · Firestore
              </span>
            </div>

            <p className="text-xs text-[#535C73] dark:text-[#A5AEC1] leading-relaxed">
              {lang === 'ar'
                ? 'يستخدم تطبيق ويندوز وموقع الويب نفس قاعدة بيانات Cloud Firestore ومصادقة Google، بحيث تنتقل ملاحظاتك ومشاريعك ومهامك وتفضيلاتك وإعداداتك تلقائياً بين الجهازين مع استمرار العمل محلياً عند انقطاع الإنترنت.'
                : 'Both the published web app and Windows desktop client share the same Firebase Authentication and Cloud Firestore collections—keeping your profile, preferences, notes, projects, tasks, calendar events, and games synchronized seamlessly.'}
            </p>

            <div className="pt-3 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-semibold">
                  {user
                    ? user.displayName || user.email
                    : lang === 'ar'
                      ? 'وضع الضيف المحلي (بدون تسجيل دخول)'
                      : 'Local Guest Mode (Offline Ready)'}
                </div>
                <div className="text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular mt-0.5">
                  {user
                    ? lastSyncedAt
                      ? `${lang === 'ar' ? 'آخر مزامنة:' : 'Last synced:'} ${new Date(lastSyncedAt).toLocaleTimeString()}`
                      : lang === 'ar'
                        ? 'الحساب مرتبط وجاهز للمزامنة'
                        : 'Account linked and ready'
                    : lang === 'ar'
                      ? 'سجّل الدخول بنفس حساب Google في الويب وويندوز للمزامنة.'
                      : 'Sign in with the same Google account across Web and Windows.'}
                </div>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => void triggerSync()}
                  disabled={isSyncing}
                  className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{lang === 'ar' ? 'مزامنة الآن' : 'Sync Now'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold whitespace-nowrap"
                >
                  {lang === 'ar' ? 'تسجيل الدخول بـ Google' : 'Sign in with Google'}
                </button>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-black/10 dark:border-white/10 text-xs text-[#535C73] dark:text-[#A5AEC1]">
            {lang === 'ar'
              ? 'بنية src/core/ المشتركة مفصولة بالكامل عن طبقة Electron لتسهيل إعادة الاستخدام في تطبيق Android لاحقاً.'
              : 'Shared src/core/ models and cloud sync services remain decoupled from Electron so future Android builds can reuse them directly.'}
          </div>
        </section>
      </div>

      {/* Installation Steps, Release Notes & GitHub Actions Build Workflow */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Installation Guide & Release Notes */}
        <section className="oryvia-glass rounded-2xl p-6 space-y-4 text-xs">
          <h3 className="text-base font-semibold">
            {lang === 'ar'
              ? 'خطوات التثبيت وملاحظات الإصدار (v1.0.0)'
              : 'Installation Guide & Release Notes (v1.0.0)'}
          </h3>

          <ol className="space-y-2.5 text-[#535C73] dark:text-[#A5AEC1] leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="font-mono-tabular font-semibold text-[#D6B66D]">01.</span>
              <span>
                {lang === 'ar'
                  ? 'حمّل ملف المثبّت ORYVIA-Setup-1.0.0.exe بعد تشغيل سير عمل Windows في GitHub Actions ونشره.'
                  : 'Download ORYVIA-Setup-1.0.0.exe once built and published by the Windows GitHub Actions workflow.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono-tabular font-semibold text-[#D6B66D]">02.</span>
              <span>
                {lang === 'ar'
                  ? 'شغّل المثبّت، واختر مجلد التثبيت المفضل، مع إنشاء اختصار سطح المكتب وقائمة ابدأ وتسجيل بروتوكول oryvia:// تلقائياً.'
                  : 'Run the NSIS installer, choose your install directory, create shortcuts, and register the oryvia:// URI protocol automatically.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono-tabular font-semibold text-[#D6B66D]">03.</span>
              <span>
                {lang === 'ar'
                  ? 'افتح ORYVIA وسجّل الدخول بنفس حساب Google لمزامنة ملاحظاتك ومشاريعك ومهامك فوراً.'
                  : 'Launch ORYVIA and sign in with your Google account to sync notes, projects, tasks, events, and preferences.'}
              </span>
            </li>
          </ol>

          <div className="pt-4 border-t border-black/10 dark:border-white/10 space-y-2">
            <div className="font-semibold text-[#101524] dark:text-[#F4F4F7]">
              {lang === 'ar' ? 'ملاحظات الإصدار v1.0.0' : 'Release Notes — v1.0.0'}
            </div>
            <ul className="space-y-1.5 text-[#535C73] dark:text-[#A5AEC1]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D6B66D] shrink-0" />
                <span>
                  {lang === 'ar'
                    ? 'حزمة سطح مكتب Electron كاملة لويندوز 10 و 11 (x64) عبر مثبّت NSIS قابل لإعادة التوزيع.'
                    : 'Full Electron desktop runtime for Windows 10/11 (x64) packaged via NSIS Setup.exe.'}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D6B66D] shrink-0" />
                <span>
                  {lang === 'ar'
                    ? 'خادم محلي مدمج في النسخة المثبّتة لضمان عمل الأصول والقياسات المحلية ومصادقة Google بسلاسة.'
                    : 'Embedded localhost runtime inside packaged builds for reliable offline metrics, assets, and Google Sign-In.'}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D6B66D] shrink-0" />
                <span>
                  {lang === 'ar'
                    ? 'دعم روابط oryvia://open من المتصفح لتشغيل تطبيق سطح المكتب مباشرة على القسم المطلوب.'
                    : 'Custom oryvia://open protocol support for launching specific workspace sections from the web app.'}
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Reproducible Windows CI Build Instructions */}
        <section className="oryvia-glass rounded-2xl p-6 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#D6B66D]" />
            <h3 className="text-base font-semibold">
              {lang === 'ar'
                ? 'بناء ملف التثبيت (.exe) عبر GitHub Actions'
                : 'Reproducible Windows Build Workflow'}
            </h3>
          </div>

          <p className="text-[#535C73] dark:text-[#A5AEC1] leading-relaxed">
            {lang === 'ar'
              ? 'لأن بيئة المعاينة الحالية تعمل على خادم Linux، تمت تهيئة ملف سير العمل .github/workflows/build-windows.yml ليعمل على خادم windows-latest وينتج ملف ORYVIA-Setup-1.0.0.exe حقيقي:'
              : 'Because this live preview host runs on Linux, .github/workflows/build-windows.yml is configured on a windows-latest runner to compile and package the genuine ORYVIA-Setup-1.0.0.exe installer:'}
          </p>

          <div
            dir="ltr"
            className="p-4 rounded-xl bg-black/15 dark:bg-[#0B1020] border border-black/10 dark:border-white/10 font-mono-tabular text-[11px] leading-relaxed text-[#101524] dark:text-[#F4F4F7] overflow-x-auto space-y-1"
          >
            <div>npm ci</div>
            <div>npm install --no-save electron electron-builder</div>
            <div>npm run build</div>
            <div>npm run electron:compile</div>
            <div>npx electron-builder --win nsis --publish never</div>
          </div>

          <p className="text-[#535C73] dark:text-[#A5AEC1] leading-relaxed">
            {lang === 'ar'
              ? 'عند دفع وسم إصدار مثل v1.0.0 إلى GitHub، يقوم سير العمل برفع المثبّت إلى GitHub Releases تلقائياً، وبعدها يمكنك إدخال owner/repo أعلاه لتفعيل زر التحميل مباشرة.'
              : 'Pushing a git tag like v1.0.0 (or dispatching the workflow manually) builds the NSIS .exe on Windows and publishes it to GitHub Releases. Enter owner/repo above to enable the verified download button.'}
          </p>
        </section>
      </div>

      {/* Explicit Confirmation Modal for oryvia:// protocol invocation */}
      {confirmProtocolOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmProtocolOpen(false)}
        >
          <div
            className="w-full max-w-md oryvia-surface rounded-2xl p-6 space-y-4 border border-black/10 dark:border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold">
                {lang === 'ar' ? 'تأكيد فتح تطبيق ORYVIA المكتبي' : 'Confirm Opening ORYVIA Desktop'}
              </h4>
              <button
                type="button"
                onClick={() => setConfirmProtocolOpen(false)}
                className="p-1 text-[#535C73] dark:text-[#A5AEC1] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#535C73] dark:text-[#A5AEC1] leading-relaxed">
              {lang === 'ar'
                ? 'سيطلب المتصفح إذنك لتشغيل تطبيق ORYVIA المثبّت على ويندوز باستخدام الرابط الموثّق التالي:'
                : 'Your browser will ask permission to launch the locally installed ORYVIA Windows app with this validated URI:'}
            </p>

            <div
              dir="ltr"
              className="p-3 rounded-xl bg-black/10 dark:bg-[#0B1020] font-mono-tabular text-xs text-[#D6B66D] break-all"
            >
              {validatedProtocolUri}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmProtocolOpen(false)}
                className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5 text-xs font-medium"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={launchDesktopViaProtocol}
                className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'متابعة وفتح التطبيق' : 'Continue & Open App'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
