import React, { useState } from 'react';
import {
  Activity,
  Bot,
  Calendar,
  FolderOpen,
  Gamepad2,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  Music,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { getDesktopBridge } from '../../core/platform/desktopBridge';
import type { DockItem, NavSectionId } from '../../core/types';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Music,
  StickyNote,
  Bot,
  Calendar,
  FolderOpen,
  Gamepad2,
  ImageIcon,
  Activity,
  Globe,
};

export function SmartDock() {
  const { state, activeSection, setActiveSection, updateState, notify } = useOryvia();
  const { dockEnabled, dockPosition, dockSize, dockAutoHide, language } = state.preferences;
  const [hovered, setHovered] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const [newLabel, setNewLabel] = useState('');
  const [newKind, setNewKind] = useState<DockItem['kind']>('section');
  const [newTarget, setNewTarget] = useState('dashboard');
  const [newIcon, setNewIcon] = useState('Globe');

  if (!dockEnabled) return null;

  const sizeClass =
    dockSize === 'sm' ? 'w-9 h-9' : dockSize === 'lg' ? 'w-12 h-12' : 'w-10 h-10';

  const isVertical = dockPosition === 'left' || dockPosition === 'right';
  const positionClass =
    dockPosition === 'left'
      ? 'start-3 top-1/2 -translate-y-1/2 flex-col'
      : dockPosition === 'right'
        ? 'end-3 top-1/2 -translate-y-1/2 flex-col'
        : 'bottom-3 left-1/2 -translate-x-1/2 flex-row';

  const handleDockClick = async (item: DockItem) => {
    if (item.kind === 'section') {
      setActiveSection(item.target as NavSectionId);
      return;
    }
    const bridge = getDesktopBridge();
    const res = await bridge.openExternalUrl(item.target);
    if (!res.ok) {
      notify(res.message || 'Action requires Windows Electron desktop runtime.', 'info');
    }
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    updateState((prev) => {
      const items = [...prev.dockItems].sort((a, b) => a.order - b.order);
      const fromIdx = items.findIndex((i) => i.id === draggedId);
      const toIdx = items.findIndex((i) => i.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const [moved] = items.splice(fromIdx, 1);
      items.splice(toIdx, 0, moved);
      return {
        ...prev,
        dockItems: items.map((it, idx) => ({ ...it, order: idx + 1 })),
      };
    });
    setDraggedId(null);
  };

  const addDockItem = () => {
    if (!newLabel.trim() || !newTarget.trim()) return;
    const item: DockItem = {
      id: `dock_${Date.now()}`,
      labelAr: newLabel.trim(),
      labelEn: newLabel.trim(),
      kind: newKind,
      target: newTarget.trim(),
      iconName: newIcon,
      order: state.dockItems.length + 1,
    };
    updateState((prev) => ({ ...prev, dockItems: [...prev.dockItems, item] }));
    setNewLabel('');
    setModalOpen(false);
  };

  const removeDockItem = (id: string) => {
    updateState((prev) => ({
      ...prev,
      dockItems: prev.dockItems.filter((d) => d.id !== id),
    }));
  };

  const sortedItems = [...state.dockItems].sort((a, b) => a.order - b.order);

  return (
    <>
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`fixed z-30 ${positionClass} flex items-center gap-1.5 px-2.5 py-2 rounded-2xl oryvia-glass shadow-xl transition-all duration-200 ${
          dockAutoHide && !hovered ? 'opacity-20 scale-95' : 'opacity-100 scale-100'
        }`}
      >
        {sortedItems.map((item) => {
          const Icon = ICON_MAP[item.iconName] || Globe;
          const active = item.kind === 'section' && activeSection === item.target;
          const label = language === 'ar' ? item.labelAr : item.labelEn;
          return (
            <div
              key={item.id}
              draggable
              onDragStart={() => setDraggedId(item.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropOn(item.id)}
              className="group relative"
            >
              <button
                type="button"
                onClick={() => void handleDockClick(item)}
                title={label}
                className={`${sizeClass} rounded-xl flex items-center justify-center transition-transform duration-150 hover:scale-110 ${
                  active
                    ? 'bg-[#D6B66D] text-[#0B1020]'
                    : 'bg-black/5 dark:bg-white/5 text-[#101524] dark:text-[#F4F4F7] hover:bg-[#D6B66D]/20'
                }`}
              >
                <Icon className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => removeDockItem(item.id)}
                title={language === 'ar' ? 'إزالة من الشريط' : 'Remove'}
                className="hidden group-hover:flex absolute -top-1.5 -end-1.5 w-4 h-4 rounded-full bg-red-500 text-white items-center justify-center text-[10px]"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </div>
          );
        })}

        <div className={`${isVertical ? 'w-6 h-px' : 'w-px h-6'} bg-black/10 dark:bg-white/10 mx-0.5`} />

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          title={language === 'ar' ? 'إضافة اختصار للشريط الذكي' : 'Add dock shortcut'}
          className={`${sizeClass} rounded-xl flex items-center justify-center bg-black/5 dark:bg-white/5 text-[#535C73] dark:text-[#A5AEC1] hover:text-[#D6B66D] transition-colors`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md oryvia-surface rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">
                {language === 'ar' ? 'إضافة اختصار إلى الشريط الذكي' : 'Add Smart Dock Shortcut'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-[#535C73] dark:text-[#A5AEC1] mb-1">
                  {language === 'ar' ? 'الاسم' : 'Label'}
                </label>
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder={language === 'ar' ? 'مثال: الاستوديو' : 'e.g., Studio'}
                  className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#535C73] dark:text-[#A5AEC1] mb-1">
                  {language === 'ar' ? 'النوع' : 'Type'}
                </label>
                <select
                  value={newKind}
                  onChange={(e) => setNewKind(e.target.value as DockItem['kind'])}
                  className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
                >
                  <option value="section">{language === 'ar' ? 'قسم في ORYVIA' : 'ORYVIA Section'}</option>
                  <option value="folder">{language === 'ar' ? 'مسار مجلد ويندوز' : 'Folder Path'}</option>
                  <option value="game">{language === 'ar' ? 'اختصار لعبة / برنامج' : 'Game / App Shortcut'}</option>
                  <option value="url">{language === 'ar' ? 'رابط' : 'URL'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#535C73] dark:text-[#A5AEC1] mb-1">
                  {language === 'ar' ? 'الهدف / المسار' : 'Target'}
                </label>
                {newKind === 'section' ? (
                  <select
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
                  >
                    <option value="dashboard">Dashboard</option>
                    <option value="wallpapers">Wallpaper Studio</option>
                    <option value="widgets">Widgets</option>
                    <option value="music">Music Center</option>
                    <option value="visualizer">Visualizer</option>
                    <option value="calendar">ELARA Calendar</option>
                    <option value="notes">Notes</option>
                    <option value="projects">Projects</option>
                    <option value="ai">Gemini Assistant</option>
                    <option value="tools">PC Tools</option>
                    <option value="files">File Organizer</option>
                    <option value="games">Game Library</option>
                    <option value="focus">Focus Mode</option>
                    <option value="themes">Theme Studio</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    placeholder="C:\Users\...\Documents"
                    className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs text-[#535C73] dark:text-[#A5AEC1] mb-1">
                  {language === 'ar' ? 'الأيقونة' : 'Icon'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(ICON_MAP).map((iconKey) => {
                    const Icon = ICON_MAP[iconKey];
                    return (
                      <button
                        key={iconKey}
                        type="button"
                        onClick={() => setNewIcon(iconKey)}
                        className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
                          newIcon === iconKey
                            ? 'border-[#D6B66D] bg-[#D6B66D]/20 text-[#D6B66D]'
                            : 'border-black/10 dark:border-white/10'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/5"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={addDockItem}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#D6B66D] text-[#0B1020]"
              >
                {language === 'ar' ? 'إضافة' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
