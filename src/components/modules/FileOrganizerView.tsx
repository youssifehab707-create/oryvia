import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  CopyCheck,
  Download,
  Eye,
  FolderOpen,
  Pin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';

interface InspectedFile {
  id: string;
  name: string;
  path: string;
  size: number;
  lastModified: number;
  type: string;
  category: 'Documents' | 'Images' | 'Audio' | 'Video' | 'Archives' | 'Code' | 'Other';
  file: File;
  sha256?: string;
}

function categorizeFile(name: string, mime: string): InspectedFile['category'] {
  const lower = name.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp)$/.test(lower)) return 'Images';
  if (mime.startsWith('audio/') || /\.(mp3|wav|flac|aac|ogg|m4a)$/.test(lower)) return 'Audio';
  if (mime.startsWith('video/') || /\.(mp4|mkv|webm|mov|avi)$/.test(lower)) return 'Video';
  if (/\.(zip|rar|7z|tar|gz)$/.test(lower)) return 'Archives';
  if (/\.(ts|tsx|js|jsx|py|json|html|css|md|yml|xml)$/.test(lower)) return 'Code';
  if (/\.(pdf|docx?|xlsx?|pptx?|txt|csv|rtf)$/.test(lower)) return 'Documents';
  return 'Other';
}

async function computeSha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function FileOrganizerView() {
  const { state, updateState, notify } = useOryvia();
  const lang = state.preferences.language;

  const [files, setFiles] = useState<InspectedFile[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<InspectedFile['category'] | 'All'>('All');
  const [sortBy, setSortBy] = useState<'name' | 'size' | 'date'>('name');
  const [search, setSearch] = useState('');
  const [duplicateGroups, setDuplicateGroups] = useState<InspectedFile[][]>([]);
  const [scanningDupes, setScanningDupes] = useState(false);
  const [previewFile, setPreviewFile] = useState<{ name: string; text?: string; imageUrl?: string } | null>(null);
  const [confirmOrganize, setConfirmOrganize] = useState(false);

  const loadFolder = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const mapped: InspectedFile[] = Array.from(fileList).map((f, idx) => ({
      id: `f_${idx}_${f.name}`,
      name: f.name,
      path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
      size: f.size,
      lastModified: f.lastModified,
      type: f.type,
      category: categorizeFile(f.name, f.type),
      file: f,
    }));
    setFiles(mapped);
    setDuplicateGroups([]);
    notify(
      lang === 'ar' ? `تم فحص ${mapped.length} ملف بنجاح` : `Indexed ${mapped.length} file(s)`,
      'success',
    );
  };

  const findDuplicates = async () => {
    if (files.length === 0) return;
    setScanningDupes(true);
    try {
      // First bucket by exact byte size to avoid hashing unique files
      const bySize = new Map<number, InspectedFile[]>();
      files.forEach((f) => {
        const list = bySize.get(f.size) || [];
        list.push(f);
        bySize.set(f.size, list);
      });

      const dupGroups: InspectedFile[][] = [];
      for (const group of bySize.values()) {
        if (group.length < 2) continue;
        const byHash = new Map<string, InspectedFile[]>();
        for (const item of group) {
          const hash = item.sha256 || (await computeSha256(item.file));
          item.sha256 = hash;
          const hList = byHash.get(hash) || [];
          hList.push(item);
          byHash.set(hash, hList);
        }
        for (const hGroup of byHash.values()) {
          if (hGroup.length > 1) dupGroups.push(hGroup);
        }
      }
      setDuplicateGroups(dupGroups);
      notify(
        dupGroups.length > 0
          ? lang === 'ar'
            ? `تم العثور على ${dupGroups.length} مجموعات متطابقة`
            : `Found ${dupGroups.length} duplicate group(s) via SHA-256`
          : lang === 'ar'
            ? 'لا توجد ملفات مكررة'
            : 'No duplicate files detected',
        'info',
      );
    } finally {
      setScanningDupes(false);
    }
  };

  const openPreview = async (item: InspectedFile) => {
    if (item.category === 'Images') {
      setPreviewFile({ name: item.name, imageUrl: URL.createObjectURL(item.file) });
    } else if (item.size < 512 * 1024 && (item.category === 'Code' || item.name.endsWith('.txt') || item.name.endsWith('.csv'))) {
      const text = await item.file.text();
      setPreviewFile({ name: item.name, text });
    } else {
      notify(
        lang === 'ar' ? 'المعاينة المباشرة متاحة للصور والملفات النصية' : 'Inline preview supports images and text/code files',
        'info',
      );
    }
  };

  const exportOrganizedZip = async () => {
    const zip = new JSZip();
    for (const item of files) {
      zip.folder(item.category)?.file(item.name, await item.file.arrayBuffer());
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oryvia_organized_folder_${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    setConfirmOrganize(false);
    notify(
      lang === 'ar' ? 'تم تصدير المجلد منظماً في أرشيف مصنف دون المساس بالملفات الأصلية' : 'Exported categorized archive safely without modifying originals',
      'success',
    );
  };

  const visibleFiles = useMemo(() => {
    return files
      .filter((f) => selectedCategory === 'All' || f.category === selectedCategory)
      .filter((f) => !search.trim() || f.name.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => {
        if (sortBy === 'size') return b.size - a.size;
        if (sortBy === 'date') return b.lastModified - a.lastModified;
        return a.name.localeCompare(b.name);
      });
  }, [files, selectedCategory, search, sortBy]);

  return (
    <div className="space-y-5 pb-24">
      {/* Folder Toolbar */}
      <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-2 cursor-pointer">
            <FolderOpen className="w-4 h-4" />
            <span>{lang === 'ar' ? 'اختيار مجلد (مثل التنزيلات)' : 'Select Folder (e.g., Downloads)'}</span>
            <input
              type="file"
              multiple
              webkitdirectory=""
              className="hidden"
              onChange={(e) => loadFolder(e.target.files)}
            />
          </label>

          <button
            type="button"
            disabled={files.length === 0 || scanningDupes}
            onClick={() => void findDuplicates()}
            className="px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center gap-1.5 disabled:opacity-40"
          >
            <CopyCheck className="w-4 h-4 text-[#8172B5]" />
            <span>{lang === 'ar' ? 'كشف المكررات (SHA-256)' : 'Find Duplicates (SHA-256)'}</span>
          </button>

          <button
            type="button"
            disabled={files.length === 0}
            onClick={() => setConfirmOrganize(true)}
            className="px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center gap-1.5 disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4 text-[#D6B66D]" />
            <span>{lang === 'ar' ? 'تنظيم المجلد (بموافقتك)' : 'Organize Folder'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              updateState((prev) => ({
                ...prev,
                dockItems: [
                  ...prev.dockItems,
                  {
                    id: `dock_folder_${Date.now()}`,
                    labelAr: 'التنزيلات',
                    labelEn: 'Downloads',
                    kind: 'section',
                    target: 'files',
                    iconName: 'FolderOpen',
                    order: prev.dockItems.length + 1,
                  },
                ],
              }));
              notify(lang === 'ar' ? 'تمت إضافة الاختصار للشريط الذكي' : 'Folder shortcut pinned to Smart Dock', 'success');
            }}
            className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 flex items-center gap-1"
          >
            <Pin className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تثبيت في الشريط' : 'Pin Shortcut'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
            <Search className="w-3.5 h-3.5 text-[#A5AEC1]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث في الملفات...' : 'Filter files...'}
              className="bg-transparent outline-none w-32"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'size' | 'date')}
            className="px-2.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
          >
            <option value="name">{lang === 'ar' ? 'بالاسم' : 'Name'}</option>
            <option value="size">{lang === 'ar' ? 'بالحجم' : 'Size'}</option>
            <option value="date">{lang === 'ar' ? 'بالتاريخ' : 'Date'}</option>
          </select>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {(['All', 'Documents', 'Images', 'Audio', 'Video', 'Archives', 'Code', 'Other'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg font-medium ${
              selectedCategory === cat ? 'bg-[#D6B66D] text-[#0B1020]' : 'oryvia-glass text-[#535C73] dark:text-[#A5AEC1]'
            }`}
          >
            {cat} (
            {cat === 'All' ? files.length : files.filter((f) => f.category === cat).length})
          </button>
        ))}
      </div>

      {/* Duplicate Detection Results */}
      {duplicateGroups.length > 0 && (
        <div className="oryvia-glass rounded-2xl p-4 space-y-2 border border-amber-500/30 text-xs">
          <div className="font-semibold text-amber-400">
            {lang === 'ar' ? 'الملفات المتطابقة المكتشفة (بصمة SHA-256)' : 'Detected Exact Duplicates (SHA-256)'}
          </div>
          {duplicateGroups.map((grp, i) => (
            <div key={i} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 space-y-1">
              {grp.map((f) => (
                <div key={f.id} className="font-mono-tabular truncate">
                  {f.path} · {(f.size / 1024).toFixed(1)} KB
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Files List */}
      <div className="oryvia-glass rounded-2xl overflow-hidden divide-y divide-black/10 dark:divide-white/10 text-xs">
        {visibleFiles.length === 0 ? (
          <div className="p-10 text-center text-[#535C73] dark:text-[#A5AEC1]">
            {lang === 'ar'
              ? 'اختر مجلداً من جهازك لتصنيف الملفات وفحص التكرار بأمان تام.'
              : 'Select a folder from your computer to categorize, sort, preview, and inspect duplicates safely.'}
          </div>
        ) : (
          visibleFiles.slice(0, 120).map((item) => (
            <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-black/5 dark:hover:bg-white/5">
              <div className="min-w-0">
                <div className="font-medium truncate">{item.name}</div>
                <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] truncate">
                  {item.category} · {item.path}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0 font-mono-tabular">
                <span>{(item.size / 1024).toFixed(1)} KB</span>
                <button
                  type="button"
                  onClick={() => void openPreview(item)}
                  className="p-1.5 rounded-lg bg-black/5 dark:bg-white/5 hover:text-[#D6B66D]"
                  title={lang === 'ar' ? 'معاينة' : 'Preview'}
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Confirmation Dialog before creating organized archive */}
      {confirmOrganize && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmOrganize(false)}
        >
          <div className="w-full max-w-md oryvia-surface rounded-2xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold">
              {lang === 'ar' ? 'تأكيد خطة تنظيم الملفات' : 'Confirm Folder Organization Plan'}
            </h3>
            <p className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
              {lang === 'ar'
                ? `سيتم تجميع ${files.length} ملفاً في مجلدات مصنفة (مستندات، صور، صوتيات، فيديو، برمجة) وتنزيلها كحزمة منظمة دون حذف ملفاتك الأصلية.`
                : `ORYVIA will package ${files.length} files into categorized folders (Documents, Images, Audio, Video, Code) as an organized ZIP without modifying or deleting originals.`}
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setConfirmOrganize(false)} className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5">
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void exportOrganizedZip()}
                className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'موافقة وتنزيل' : 'Approve & Export'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Preview Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewFile(null)}
        >
          <div className="w-full max-w-2xl oryvia-surface rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm truncate">{previewFile.name}</span>
              <button type="button" onClick={() => setPreviewFile(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            {previewFile.imageUrl && (
              <img
                src={previewFile.imageUrl}
                alt={previewFile.name}
                referrerPolicy="no-referrer"
                className="max-h-[420px] mx-auto rounded-xl object-contain"
              />
            )}
            {previewFile.text !== undefined && (
              <pre className="p-4 rounded-xl bg-black/20 text-xs overflow-auto max-h-96 font-mono-tabular">
                {previewFile.text}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
