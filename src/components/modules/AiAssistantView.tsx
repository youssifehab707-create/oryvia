import { useRef, useState } from 'react';
import {
  Bot,
  Check,
  FileText,
  Languages,
  Mic,
  Paperclip,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import type { AiMessage, ProposedAiAction } from '../../core/types';

function extractProposedAction(rawText: string): { cleanText: string; action?: ProposedAiAction } {
  const match = rawText.match(/```oryvia-action\s*([\s\S]*?)```/);
  if (!match) return { cleanText: rawText };
  const cleanText = rawText.replace(match[0], '').trim();
  try {
    const parsed = JSON.parse(match[1]) as ProposedAiAction;
    if (parsed && parsed.type) {
      return { cleanText, action: parsed };
    }
  } catch {
    // ignore malformed proposal block
  }
  return { cleanText };
}

export function AiAssistantView() {
  const {
    state,
    aiMessages,
    setAiMessages,
    updatePreferences,
    updateState,
    setFocusMode,
    notify,
  } = useOryvia();
  const lang = state.preferences.language;

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [includeContext, setIncludeContext] = useState(true);
  const [listening, setListening] = useState(false);
  const [attachment, setAttachment] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAttachFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notify(lang === 'ar' ? 'الحد الأقصى لحجم الملف 10 ميجابايت' : 'Max attachment size is 10 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      setAttachment({
        name: file.name,
        mimeType: file.type || 'text/plain',
        base64Data: base64,
      });
    };
    reader.readAsDataURL(file);
  };

  const sendMessage = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? input).trim();
    if (!text && !attachment) return;
    if (loading) return;

    const userMsg: AiMessage = {
      id: `ai_u_${Date.now()}`,
      role: 'user',
      text: text || (lang === 'ar' ? `تحليل الملف: ${attachment?.name}` : `Analyze file: ${attachment?.name}`),
      timestamp: new Date().toISOString(),
      attachmentName: attachment?.name,
    };

    const nextHistory = [...aiMessages, userMsg];
    setAiMessages(nextHistory);
    setInput('');
    const currentAttachment = attachment;
    setAttachment(null);
    setLoading(true);

    try {
      const workspaceContext = includeContext
        ? {
            notesSummary: state.notes
              .slice(0, 6)
              .map((n) => `- ${n.title}: ${n.content.slice(0, 120)}`)
              .join('\n'),
            projectsSummary: state.projects
              .slice(0, 5)
              .map((p) => `- ${p.title} (${p.progress}%, due ${p.deadline})`)
              .join('\n'),
            tasksSummary: state.tasks
              .slice(0, 8)
              .map((t) => `- [${t.completed ? 'x' : ' '}] ${t.title}`)
              .join('\n'),
            eventsSummary: state.events
              .slice(0, 5)
              .map((e) => `- ${e.dateIso}: ${e.title}`)
              .join('\n'),
          }
        : undefined;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          assistantName: state.preferences.assistantName,
          language: lang,
          history: aiMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          workspaceContext,
          attachment: currentAttachment || undefined,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const { cleanText, action } = extractProposedAction(data.reply || '');
      const assistantMsg: AiMessage = {
        id: `ai_a_${Date.now()}`,
        role: 'assistant',
        text: cleanText,
        timestamp: new Date().toISOString(),
        proposedAction: action,
        actionStatus: action ? 'pending' : undefined,
      };
      setAiMessages((prev) => [...prev, assistantMsg]);

      if (state.preferences.assistantVoiceEnabled && 'speechSynthesis' in window && cleanText) {
        const utter = new SpeechSynthesisUtterance(cleanText.slice(0, 300));
        utter.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
        window.speechSynthesis.speak(utter);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI request failed';
      setAiMessages((prev) => [
        ...prev,
        {
          id: `ai_err_${Date.now()}`,
          role: 'assistant',
          text: msg,
          timestamp: new Date().toISOString(),
        },
      ]);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      notify(
        lang === 'ar'
          ? 'الإدخال الصوتي غير مدعوم في هذا المتصفح.'
          : 'Web Speech Recognition is not supported in this browser.',
        'info',
      );
      return;
    }
    const rec = new SpeechRec();
    rec.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
    rec.interimResults = false;
    rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const executeApprovedAction = (msgId: string, action: ProposedAiAction) => {
    const nowIso = new Date().toISOString();
    if (action.type === 'create_note') {
      updateState((prev) => ({
        ...prev,
        notes: [
          {
            id: `note_${Date.now()}`,
            title: action.title || (lang === 'ar' ? 'ملاحظة من المساعد' : 'AI Note'),
            content: action.content || '',
            category: action.category || 'AI',
            tags: ['assistant'],
            pinned: false,
            archived: false,
            isSticky: false,
            color: '#18243A',
            attachments: [],
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          ...prev.notes,
        ],
      }));
      notify(lang === 'ar' ? 'تم إنشاء الملاحظة بنجاح' : 'Note created', 'success');
    } else if (action.type === 'create_task') {
      updateState((prev) => ({
        ...prev,
        tasks: [
          {
            id: `task_${Date.now()}`,
            projectId: '',
            title: action.title || (lang === 'ar' ? 'مهمة جديدة' : 'New Task'),
            status: 'todo',
            priority: action.priority || 'medium',
            dueDate: action.dueDate || nowIso.slice(0, 10),
            completed: false,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          ...prev.tasks,
        ],
      }));
      notify(lang === 'ar' ? 'تمت إضافة المهمة بنجاح' : 'Task added', 'success');
    } else if (action.type === 'set_focus_mode' && action.focusMode) {
      setFocusMode(action.focusMode);
      notify(lang === 'ar' ? 'تم تفعيل وضع التركيز' : 'Focus mode activated', 'success');
    } else if (action.type === 'set_theme' && action.themeMode) {
      updatePreferences({ themeMode: action.themeMode });
      notify(lang === 'ar' ? 'تم تحديث المظهر' : 'Theme updated', 'success');
    }

    setAiMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, actionStatus: 'approved' } : m)));
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Assistant Header Controls */}
      <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D6B66D]/20 text-[#D6B66D] flex items-center justify-center">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <input
              type="text"
              value={state.preferences.assistantName}
              onChange={(e) => updatePreferences({ assistantName: e.target.value })}
              className="bg-transparent font-bold text-sm outline-none border-b border-transparent focus:border-[#D6B66D]"
              title={lang === 'ar' ? 'تخصيص اسم المساعد' : 'Customize assistant name'}
            />
            <div className="text-[11px] text-[#535C73] dark:text-[#A5AEC1]">
              {lang === 'ar' ? 'مدعوم بـ Gemini · ملخص PDF وترجمة وتنظيم' : 'Powered by Gemini · PDF summary, translation & workspace assistant'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="accent-[#D6B66D]"
            />
            <span>{lang === 'ar' ? 'مشاركة بياناتي المصرح بها' : 'Share workspace context'}</span>
          </label>
          <button
            type="button"
            onClick={() => updatePreferences({ assistantVoiceEnabled: !state.preferences.assistantVoiceEnabled })}
            className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 border ${
              state.preferences.assistantVoiceEnabled ? 'border-[#D6B66D] text-[#D6B66D]' : 'border-black/10 dark:border-white/10'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'الرد الصوتي' : 'Voice Reply'}</span>
          </button>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          {
            icon: FileText,
            label: lang === 'ar' ? 'اقترح خطة لإنجاز مهامي اليوم' : 'Plan my tasks for today',
            prompt:
              lang === 'ar'
                ? 'رتب لي مهامي ومشاريعي الحالية واقترح أولويات اليوم.'
                : 'Review my open tasks and projects and propose a prioritized schedule for today.',
          },
          {
            icon: Languages,
            label: lang === 'ar' ? 'ترجمة نص للإنجليزية' : 'Translate to Arabic',
            prompt:
              lang === 'ar'
                ? 'ساعدني في ترجمة النص التالي إلى الإنجليزية باحترافية:'
                : 'Help me translate the following text into clear Arabic:',
          },
          {
            icon: Sparkles,
            label: lang === 'ar' ? 'تحسين الإنتاجية' : 'Productivity Advice',
            prompt:
              lang === 'ar'
                ? 'بناءً على بياناتي الحالية، ما التحسينات العملية لرفع إنتاجيتي؟'
                : 'Based on my current projects and notes, suggest practical productivity improvements.',
          },
        ].map((qp) => (
          <button
            key={qp.label}
            type="button"
            onClick={() => setInput(qp.prompt)}
            className="px-3 py-1.5 rounded-xl oryvia-glass hover:border-[#D6B66D]/50 flex items-center gap-1.5"
          >
            <qp.icon className="w-3.5 h-3.5 text-[#D6B66D]" />
            <span>{qp.label}</span>
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="oryvia-glass rounded-2xl p-4 h-[420px] overflow-y-auto space-y-3">
        {aiMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-xs text-[#535C73] dark:text-[#A5AEC1]">
            <Bot className="w-9 h-9 text-[#D6B66D]" />
            <p>
              {lang === 'ar'
                ? `اسأل ${state.preferences.assistantName} عن أي شيء، أو أرفق ملف PDF/صورة لتلخيصه وشرحه.`
                : `Ask ${state.preferences.assistantName} anything, or attach a PDF/image/text file to summarize and explain.`}
            </p>
          </div>
        ) : (
          aiMessages.map((msg) => (
            <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#D6B66D] text-[#0B1020] font-medium'
                    : 'bg-black/10 dark:bg-white/5 border border-black/10 dark:border-white/10'
                }`}
              >
                {msg.attachmentName && (
                  <div className="text-[11px] opacity-80 mb-1 flex items-center gap-1">
                    <Paperclip className="w-3 h-3" />
                    <span>{msg.attachmentName}</span>
                  </div>
                )}
                {msg.text}

                {msg.proposedAction && msg.actionStatus === 'pending' && (
                  <div className="mt-3 p-3 rounded-xl bg-black/20 border border-[#D6B66D]/40 space-y-2 text-xs">
                    <div className="font-semibold text-[#D6B66D]">
                      {lang === 'ar' ? 'إجراء مقترح يتطلب موافقتك:' : 'Proposed action awaiting approval:'}{' '}
                      {msg.proposedAction.type}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => executeApprovedAction(msg.id, msg.proposedAction!)}
                        className="px-3 py-1 rounded-lg bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'موافقة وتنفيذ' : 'Approve'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAiMessages((prev) =>
                            prev.map((m) => (m.id === msg.id ? { ...m, actionStatus: 'dismissed' } : m)),
                          )
                        }
                        className="px-3 py-1 rounded-lg bg-white/10 flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'تجاهل' : 'Dismiss'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="text-xs text-[#D6B66D]">{lang === 'ar' ? 'يفكر المساعد الآن...' : 'Thinking...'}</div>
        )}
      </div>

      {/* Input Composer */}
      <div className="oryvia-glass rounded-2xl p-3 space-y-2">
        {attachment && (
          <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#D6B66D]/15 text-xs">
            <span className="truncate">{attachment.name}</span>
            <button type="button" onClick={() => setAttachment(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/*,.txt,.md,.csv,.json"
            className="hidden"
            onChange={(e) => handleAttachFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={lang === 'ar' ? 'إرفاق PDF أو صورة أو مستند' : 'Attach PDF, image, or text document'}
            className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleVoiceInput}
            title={lang === 'ar' ? 'إدخال صوتي' : 'Voice input'}
            className={`p-2.5 rounded-xl ${listening ? 'bg-red-500 text-white' : 'bg-black/5 dark:bg-white/5'}`}
          >
            <Mic className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder={lang === 'ar' ? 'اكتب رسالتك هنا...' : 'Type your message...'}
            className="flex-1 bg-transparent px-2 text-sm outline-none"
          />
          <button
            type="button"
            onClick={() => void sendMessage()}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إرسال' : 'Send'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
