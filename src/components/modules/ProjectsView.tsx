import { useState } from 'react';
import {
  Archive,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  Columns3,
  FolderKanban,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import type { ProjectItem, StudySlot, TaskItem } from '../../core/types';

export function ProjectsView() {
  const { state, updateState, deleteSyncedItem } = useOryvia();
  const lang = state.preferences.language;

  const [viewTab, setViewTab] = useState<'projects' | 'kanban' | 'study'>('projects');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Project form
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projCategory, setProjCategory] = useState('Work');
  const [projPriority, setProjPriority] = useState<ProjectItem['priority']>('medium');
  const [projDeadline, setProjDeadline] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskProjectId, setTaskProjectId] = useState(state.projects[0]?.id || '');

  // Study slot form
  const [subject, setSubject] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState(0);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [locationOrLink, setLocationOrLink] = useState('');

  const createProject = () => {
    if (!projTitle.trim()) return;
    const nowIso = new Date().toISOString();
    const p: ProjectItem = {
      id: `proj_${Date.now()}`,
      title: projTitle.trim(),
      description: projDesc.trim(),
      category: projCategory,
      priority: projPriority,
      status: 'active',
      deadline: projDeadline,
      progress: 0,
      notes: '',
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => ({ ...prev, projects: [p, ...prev.projects] }));
    setProjTitle('');
    setProjDesc('');
  };

  const createTask = () => {
    if (!taskTitle.trim()) return;
    const nowIso = new Date().toISOString();
    const t: TaskItem = {
      id: `task_${Date.now()}`,
      projectId: taskProjectId,
      title: taskTitle.trim(),
      status: 'todo',
      priority: 'medium',
      dueDate: new Date().toISOString().slice(0, 10),
      completed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => ({ ...prev, tasks: [t, ...prev.tasks] }));
    setTaskTitle('');
  };

  const moveTaskStatus = (id: string, status: TaskItem['status']) => {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, status, completed: status === 'done', updatedAt: new Date().toISOString() } : t,
      ),
    }));
  };

  const createStudySlot = () => {
    if (!subject.trim()) return;
    const slot: StudySlot = {
      id: `study_${Date.now()}`,
      subject: subject.trim(),
      dayOfWeek,
      startTime,
      endTime,
      locationOrLink: locationOrLink.trim(),
      lectureNotes: '',
    };
    updateState((prev) => ({ ...prev, studySchedule: [...prev.studySchedule, slot] }));
    setSubject('');
    setLocationOrLink('');
  };

  const filteredProjects = state.projects
    .filter((p) => (showArchived ? p.archived : !p.archived))
    .filter(
      (p) =>
        !search.trim() ||
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase()),
    );

  const days =
    lang === 'ar'
      ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
      : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="space-y-5 pb-24">
      {/* Header Tabs & Search */}
      <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setViewTab('projects')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
              viewTab === 'projects' ? 'bg-[#D6B66D] text-[#0B1020]' : 'bg-black/5 dark:bg-white/5'
            }`}
          >
            <FolderKanban className="w-4 h-4" />
            <span>{lang === 'ar' ? 'المشاريع والمهام' : 'Projects & Tasks'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('kanban')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
              viewTab === 'kanban' ? 'bg-[#D6B66D] text-[#0B1020]' : 'bg-black/5 dark:bg-white/5'
            }`}
          >
            <Columns3 className="w-4 h-4" />
            <span>{lang === 'ar' ? 'لوحة كانبان' : 'Kanban Board'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('study')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
              viewTab === 'study' ? 'bg-[#D6B66D] text-[#0B1020]' : 'bg-black/5 dark:bg-white/5'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{lang === 'ar' ? 'جدول الدراسة والمحاضرات' : 'Study & Lectures'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
            <Search className="w-3.5 h-3.5 text-[#A5AEC1]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث...' : 'Search...'}
              className="bg-transparent text-xs outline-none w-36"
            />
          </div>
          {viewTab === 'projects' && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs border flex items-center gap-1.5 ${
                showArchived ? 'border-[#D6B66D] text-[#D6B66D]' : 'border-black/10 dark:border-white/10'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'المكتمل/المؤرشف' : 'Archive'}</span>
            </button>
          )}
        </div>
      </div>

      {viewTab === 'projects' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Create Project Form */}
          <div className="oryvia-glass rounded-2xl p-5 space-y-3 h-fit">
            <h3 className="text-sm font-semibold">{lang === 'ar' ? 'مشروع جديد' : 'Create Project'}</h3>
            <div className="space-y-2.5 text-xs">
              <input
                type="text"
                value={projTitle}
                onChange={(e) => setProjTitle(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم المشروع...' : 'Project title...'}
                className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
              <textarea
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                rows={2}
                placeholder={lang === 'ar' ? 'الوصف...' : 'Description...'}
                className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={projCategory}
                  onChange={(e) => setProjCategory(e.target.value)}
                  placeholder="Category"
                  className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
                />
                <select
                  value={projPriority}
                  onChange={(e) => setProjPriority(e.target.value as ProjectItem['priority'])}
                  className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
                >
                  <option value="low">{lang === 'ar' ? 'أولوية منخفضة' : 'Low'}</option>
                  <option value="medium">{lang === 'ar' ? 'متوسطة' : 'Medium'}</option>
                  <option value="high">{lang === 'ar' ? 'عالية' : 'High'}</option>
                  <option value="urgent">{lang === 'ar' ? 'عاجلة' : 'Urgent'}</option>
                </select>
              </div>
              <input
                type="date"
                value={projDeadline}
                onChange={(e) => setProjDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
              <button
                type="button"
                onClick={createProject}
                className="w-full py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إنشاء المشروع' : 'Add Project'}</span>
              </button>
            </div>
          </div>

          {/* Projects List */}
          <div className="xl:col-span-2 space-y-3">
            {filteredProjects.map((proj) => {
              const projTasks = state.tasks.filter((t) => t.projectId === proj.id);
              return (
                <div key={proj.id} className="oryvia-glass rounded-2xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-base font-bold">{proj.title}</div>
                      <div className="text-xs text-[#535C73] dark:text-[#A5AEC1]">
                        {proj.category} · {proj.priority} · {lang === 'ar' ? 'الموعد:' : 'Due:'}{' '}
                        <span className="font-mono-tabular">{proj.deadline}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            projects: prev.projects.map((p) =>
                              p.id === proj.id ? { ...p, archived: !p.archived, updatedAt: new Date().toISOString() } : p,
                            ),
                          }))
                        }
                        className="p-1.5 rounded-lg bg-black/5 dark:bg-white/5"
                        title={lang === 'ar' ? 'أرشفة' : 'Archive'}
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateState((prev) => ({ ...prev, projects: prev.projects.filter((p) => p.id !== proj.id) }));
                          deleteSyncedItem('projects', proj.id);
                        }}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {proj.description && (
                    <p className="text-xs text-[#535C73] dark:text-[#A5AEC1]">{proj.description}</p>
                  )}

                  <div className="flex items-center gap-3 text-xs">
                    <span>{lang === 'ar' ? 'التقدم' : 'Progress'}</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={proj.progress}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateState((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p) =>
                            p.id === proj.id
                              ? {
                                  ...p,
                                  progress: val,
                                  status: val === 100 ? 'completed' : p.status,
                                  updatedAt: new Date().toISOString(),
                                }
                              : p,
                          ),
                        }));
                      }}
                      className="flex-1 accent-[#D6B66D]"
                    />
                    <span className="font-mono-tabular font-semibold text-[#D6B66D]">{proj.progress}%</span>
                  </div>

                  {projTasks.length > 0 && (
                    <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-1.5 text-xs">
                      {projTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => moveTaskStatus(t.id, t.completed ? 'todo' : 'done')}
                          className="w-full flex items-center gap-2 text-start"
                        >
                          {t.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#A5AEC1]" />
                          )}
                          <span className={t.completed ? 'line-through opacity-60' : ''}>{t.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewTab === 'kanban' && (
        <div className="space-y-4">
          <div className="oryvia-glass rounded-2xl p-4 flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder={lang === 'ar' ? 'إضافة مهمة جديدة...' : 'Add new task...'}
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <select
              value={taskProjectId}
              onChange={(e) => setTaskProjectId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            >
              <option value="">{lang === 'ar' ? 'مهمة عامة' : 'General Task'}</option>
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={createTask}
              className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold"
            >
              {lang === 'ar' ? 'إضافة' : 'Add Task'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(
              [
                ['todo', lang === 'ar' ? 'للتنفيذ' : 'To Do'],
                ['in_progress', lang === 'ar' ? 'قيد التنفيذ' : 'In Progress'],
                ['done', lang === 'ar' ? 'مكتمل' : 'Done'],
              ] as const
            ).map(([statusKey, colLabel]) => (
              <div key={statusKey} className="oryvia-glass rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{colLabel}</span>
                  <span className="font-mono-tabular text-[#D6B66D]">
                    {state.tasks.filter((t) => t.status === statusKey).length}
                  </span>
                </div>
                <div className="space-y-2">
                  {state.tasks
                    .filter((t) => t.status === statusKey)
                    .map((task) => (
                      <div key={task.id} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 space-y-2 text-xs">
                        <div className="font-medium">{task.title}</div>
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex gap-1">
                            {(['todo', 'in_progress', 'done'] as const)
                              .filter((s) => s !== statusKey)
                              .map((target) => (
                                <button
                                  key={target}
                                  type="button"
                                  onClick={() => moveTaskStatus(task.id, target)}
                                  className="px-2 py-1 rounded bg-black/10 dark:bg-white/10 text-[11px]"
                                >
                                  {target === 'todo'
                                    ? 'To Do'
                                    : target === 'in_progress'
                                      ? 'Progress'
                                      : 'Done'}
                                </button>
                              ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              updateState((prev) => ({
                                ...prev,
                                tasks: prev.tasks.filter((t) => t.id !== task.id),
                              }));
                              deleteSyncedItem('tasks', task.id);
                            }}
                            className="text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {viewTab === 'study' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="oryvia-glass rounded-2xl p-5 space-y-3 h-fit text-xs">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CalendarClock className="w-4 h-4 text-[#D6B66D]" />
              <span>{lang === 'ar' ? 'إضافة محاضرة / جلسة مذاكرة' : 'Add Study / Lecture Slot'}</span>
            </div>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم المادة أو المحاضرة...' : 'Subject / Lecture name...'}
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            >
              {days.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
              />
            </div>
            <input
              type="text"
              value={locationOrLink}
              onChange={(e) => setLocationOrLink(e.target.value)}
              placeholder={lang === 'ar' ? 'القاعة أو رابط المحاضرة...' : 'Room or lecture link...'}
              className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
            />
            <button
              type="button"
              onClick={createStudySlot}
              className="w-full py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] font-semibold"
            >
              {lang === 'ar' ? 'إضافة للجدول' : 'Add to Schedule'}
            </button>
          </div>

          <div className="lg:col-span-2 oryvia-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-semibold">{lang === 'ar' ? 'الجدول الدراسي الأسبوعي' : 'Weekly Study Schedule'}</h3>
            <div className="space-y-2">
              {state.studySchedule.map((slot) => (
                <div
                  key={slot.id}
                  className="p-3.5 rounded-xl bg-black/5 dark:bg-white/5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-sm">{slot.subject}</div>
                    <div className="text-[#535C73] dark:text-[#A5AEC1]">
                      {days[slot.dayOfWeek]} · <span className="font-mono-tabular">{slot.startTime} - {slot.endTime}</span>
                      {slot.locationOrLink ? ` · ${slot.locationOrLink}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        studySchedule: prev.studySchedule.filter((s) => s.id !== slot.id),
                      }))
                    }
                    className="p-1.5 text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
