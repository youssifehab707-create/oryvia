import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bold,
  CheckSquare,
  Download,
  Heading2,
  Italic,
  List,
  Mic,
  Paperclip,
  Pin,
  Plus,
  Search,
  Square,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { getBlobAsset, saveBlobAsset } from '../../core/storage/localDb';
import type { NoteAttachment, NoteItem } from '../../core/types';

function AttachmentItem({ att }: { att: NoteAttachment }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    void getBlobAsset(att.indexedDbKey).then((blob) => {
      if (blob && active) {
        objUrl = URL.createObjectURL(blob);
        setUrl(objUrl);
      }
    });
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [att.indexedDbKey]);

  return (
    <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        {url && att.mimeType.startsWith('image/') && (
          <img src={url} alt={att.name} referrerPolicy="no-referrer" className="w-10 h-10 rounded-lg object-cover shrink-0" />
        )}
        <div className="min-w-0">
          <div className="font-medium truncate">{att.name}</div>
          <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] font-mono-tabular">
            {(att.sizeBytes / 1024).toFixed(1)} KB
          </div>
        </div>
      </div>
      {url && (
        <a href={url} download={att.name} className="p-1.5 rounded-lg hover:bg-black/10 text-[#D6B66D]">
          <Download className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
}

export function NotesView() {
  const { state, updateState, deleteSyncedItem, notify } = useOryvia();
  const lang = state.preferences.language;

  const [selectedId, setSelectedId] = useState<string>(state.notes[0]?.id || '');
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'active' | 'pinned' | 'sticky' | 'archived'>('active');
  const [recording, setRecording] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.notes
      .filter((n) => {
        if (filterMode === 'archived') return n.archived;
        if (n.archived) return false;
        if (filterMode === 'pinned') return n.pinned;
        if (filterMode === 'sticky') return n.isSticky;
        return true;
      })
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((tg) => tg.toLowerCase().includes(q)),
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [state.notes, search, filterMode]);

  const activeNote = state.notes.find((n) => n.id === selectedId) || filteredNotes[0] || null;

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (activeNote?.voiceNoteKey) {
      void getBlobAsset(activeNote.voiceNoteKey).then((blob) => {
        if (blob && active) {
          objUrl = URL.createObjectURL(blob);
          setVoiceUrl(objUrl);
        }
      });
    } else {
      setVoiceUrl(null);
    }
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [activeNote?.id, activeNote?.voiceNoteKey]);

  const createNote = () => {
    const nowIso = new Date().toISOString();
    const note: NoteItem = {
      id: `note_${Date.now()}`,
      title: lang === 'ar' ? 'ملاحظة جديدة' : 'Untitled Note',
      content: '',
      category: 'Personal',
      tags: [],
      pinned: false,
      archived: false,
      isSticky: false,
      color: '#18243A',
      attachments: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
    setSelectedId(note.id);
    setFilterMode('active');
  };

  const updateNote = (id: string, patch: Partial<NoteItem>) => {
    updateState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n)),
    }));
  };

  const deleteNote = (id: string) => {
    updateState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
    deleteSyncedItem('notes', id);
    if (selectedId === id) setSelectedId('');
  };

  const insertFormat = (prefix: string, suffix = '') => {
    if (!activeNote || !editorRef.current) return;
    const el = editorRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = activeNote.content.slice(start, end);
    const updated =
      activeNote.content.slice(0, start) + prefix + (selected || 'text') + suffix + activeNote.content.slice(end);
    updateNote(activeNote.id, { content: updated });
  };

  const handleAttach = async (files: FileList | null) => {
    if (!files || !activeNote) return;
    const added: NoteAttachment[] = [];
    for (const f of Array.from(files)) {
      const key = `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await saveBlobAsset(key, f);
      added.push({
        id: key,
        name: f.name,
        mimeType: f.type || 'application/octet-stream',
        sizeBytes: f.size,
        indexedDbKey: key,
      });
    }
    updateNote(activeNote.id, { attachments: [...activeNote.attachments, ...added] });
  };

  const toggleVoiceRecording = async () => {
    if (!activeNote) return;
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const key = `voice_${Date.now()}`;
        await saveBlobAsset(key, blob);
        updateNote(activeNote.id, { voiceNoteKey: key });
        notify(lang === 'ar' ? 'تم حفظ المذكرة الصوتية' : 'Voice note saved', 'success');
      };
      rec.start();
      mediaRecorderRef.current = rec;
      setRecording(true);
    } catch {
      notify(
        lang === 'ar'
          ? 'تعذر الوصول إلى الميكروفون. تحقق من أذونات المتصفح.'
          : 'Microphone access denied or unavailable.',
        'error',
      );
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pb-24">
      {/* Notes Sidebar List */}
      <div className="oryvia-glass rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={createNote}
            className="flex-1 py-2 px-3 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'ملاحظة جديدة' : 'New Note'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
          <Search className="w-3.5 h-3.5 text-[#A5AEC1]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث في الملاحظات...' : 'Search notes...'}
            className="flex-1 bg-transparent text-xs outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1 text-[11px]">
          {(
            [
              ['active', lang === 'ar' ? 'الكل' : 'All'],
              ['pinned', lang === 'ar' ? 'مثبتة' : 'Pinned'],
              ['sticky', lang === 'ar' ? 'ملصقة' : 'Sticky'],
              ['archived', lang === 'ar' ? 'الأرشيف' : 'Archived'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterMode(id)}
              className={`px-2.5 py-1 rounded-lg ${
                filterMode === id ? 'bg-[#D6B66D] text-[#0B1020] font-semibold' : 'bg-black/5 dark:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5 max-h-[520px] overflow-y-auto">
          {filteredNotes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelectedId(n.id)}
              className={`w-full p-3 rounded-xl text-start border transition-colors ${
                activeNote?.id === n.id
                  ? 'border-[#D6B66D] bg-[#D6B66D]/10'
                  : 'border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold truncate">{n.title}</span>
                {n.pinned && <Pin className="w-3 h-3 text-[#D6B66D] shrink-0" />}
              </div>
              <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] truncate mt-1">
                {n.content || (lang === 'ar' ? 'ملاحظة فارغة' : 'Empty note')}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Note Rich Editor */}
      <div className="lg:col-span-2 oryvia-glass rounded-2xl p-5 flex flex-col gap-4">
        {activeNote ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/10 dark:border-white/10">
              <input
                type="text"
                value={activeNote.title}
                onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                className="flex-1 min-w-[200px] bg-transparent text-lg font-bold outline-none"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateNote(activeNote.id, { pinned: !activeNote.pinned })}
                  title={lang === 'ar' ? 'تثبيت' : 'Pin'}
                  className={`p-2 rounded-lg ${activeNote.pinned ? 'bg-[#D6B66D]/20 text-[#D6B66D]' : 'bg-black/5 dark:bg-white/5'}`}
                >
                  <Pin className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => updateNote(activeNote.id, { isSticky: !activeNote.isSticky })}
                  title={lang === 'ar' ? 'تثبيت كملصق ويدجت' : 'Sticky widget'}
                  className={`p-2 rounded-lg ${activeNote.isSticky ? 'bg-[#8172B5]/20 text-[#8172B5]' : 'bg-black/5 dark:bg-white/5'}`}
                >
                  <StickyNote className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => updateNote(activeNote.id, { archived: !activeNote.archived })}
                  title={lang === 'ar' ? 'أرشفة' : 'Archive'}
                  className="p-2 rounded-lg bg-black/5 dark:bg-white/5"
                >
                  <Archive className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteNote(activeNote.id)}
                  className="p-2 rounded-lg text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Formatting & Attachment Toolbar */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button type="button" onClick={() => insertFormat('**', '**')} className="p-2 rounded-lg bg-black/5 dark:bg-white/5">
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => insertFormat('_', '_')} className="p-2 rounded-lg bg-black/5 dark:bg-white/5">
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => insertFormat('\n## ', '')} className="p-2 rounded-lg bg-black/5 dark:bg-white/5">
                <Heading2 className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => insertFormat('\n- ', '')} className="p-2 rounded-lg bg-black/5 dark:bg-white/5">
                <List className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => insertFormat('\n[ ] ', '')} className="p-2 rounded-lg bg-black/5 dark:bg-white/5">
                <CheckSquare className="w-3.5 h-3.5" />
              </button>

              <label className="px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 flex items-center gap-1.5 cursor-pointer">
                <Paperclip className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إرفاق ملف / صورة' : 'Attach File'}</span>
                <input type="file" multiple className="hidden" onChange={(e) => void handleAttach(e.target.files)} />
              </label>

              <button
                type="button"
                onClick={() => void toggleVoiceRecording()}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
                  recording ? 'bg-red-500 text-white' : 'bg-black/5 dark:bg-white/5'
                }`}
              >
                {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#D6B66D]" />}
                <span>{recording ? (lang === 'ar' ? 'إيقاف التسجيل' : 'Stop Recording') : lang === 'ar' ? 'مذكرة صوتية' : 'Voice Note'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <input
                type="text"
                value={activeNote.category}
                onChange={(e) => updateNote(activeNote.id, { category: e.target.value })}
                placeholder={lang === 'ar' ? 'التصنيف' : 'Category'}
                className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
              <input
                type="text"
                value={activeNote.tags.join(', ')}
                onChange={(e) =>
                  updateNote(activeNote.id, {
                    tags: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 10),
                  })
                }
                placeholder={lang === 'ar' ? 'الوسوم مفصولة بفاصلة...' : 'Tags (comma separated)...'}
                className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
            </div>

            <textarea
              ref={editorRef}
              value={activeNote.content}
              onChange={(e) => updateNote(activeNote.id, { content: e.target.value })}
              rows={12}
              placeholder={lang === 'ar' ? 'اكتب أفكارك وملاحظاتك هنا (حفظ تلقائي)...' : 'Write your notes and memories here (autosaved)...'}
              className="w-full p-4 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-sm outline-none resize-y"
            />

            {voiceUrl && (
              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 space-y-1.5">
                <div className="text-xs font-medium text-[#D6B66D]">
                  {lang === 'ar' ? 'المذكرة الصوتية المسجلة' : 'Recorded Voice Note'}
                </div>
                <audio controls src={voiceUrl} className="w-full h-9" />
              </div>
            )}

            {activeNote.attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeNote.attachments.map((att) => (
                  <AttachmentItem key={att.id} att={att} />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="py-20 text-center text-xs text-[#535C73] dark:text-[#A5AEC1]">
            {lang === 'ar' ? 'اختر ملاحظة أو أنشئ ملاحظة جديدة.' : 'Select a note or create a new one.'}
          </div>
        )}
      </div>
    </div>
  );
}
