import { useState } from 'react';
import {
  Activity,
  Bot,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  FolderOpen,
  Gamepad2,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  Monitor,
  MoonStar,
  Music,
  Palette,
  Settings,
  StickyNote,
  Waves,
} from 'lucide-react';
import { useOryvia } from '../../core/context/OryviaContext';
import { navLabels } from '../../core/i18n/translations';
import type { NavSectionId } from '../../core/types';

interface NavGroup {
  id: string;
  labelAr: string;
  labelEn: string;
  items: Array<{ id: NavSectionId; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'workspace',
    labelAr: 'مساحة العمل',
    labelEn: 'Workspace',
    items: [
      { id: 'dashboard', icon: LayoutDashboard },
      { id: 'calendar', icon: Calendar },
      { id: 'notes', icon: StickyNote },
      { id: 'projects', icon: FolderKanban },
      { id: 'ai', icon: Bot },
    ],
  },
  {
    id: 'media',
    labelAr: 'الوسائط والمظهر',
    labelEn: 'Media & Studio',
    items: [
      { id: 'music', icon: Music },
      { id: 'visualizer', icon: Waves },
      { id: 'wallpapers', icon: ImageIcon },
      { id: 'widgets', icon: LayoutGrid },
      { id: 'themes', icon: Palette },
    ],
  },
  {
    id: 'system',
    labelAr: 'الأدوات والنظام',
    labelEn: 'System & Play',
    items: [
      { id: 'tools', icon: Activity },
      { id: 'files', icon: FolderOpen },
      { id: 'games', icon: Gamepad2 },
      { id: 'focus', icon: MoonStar },
      { id: 'desktop', icon: Monitor },
      { id: 'settings', icon: Settings },
    ],
  },
];

export function Sidebar() {
  const { state, activeSection, setActiveSection } = useOryvia();
  const lang = state.preferences.language;
  const isRtl = lang === 'ar';
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    workspace: true,
    media: true,
    system: true,
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside
      className={`oryvia-glass shrink-0 flex flex-col border-e transition-all duration-200 select-none ${
        collapsed ? 'w-[74px]' : 'w-[252px]'
      }`}
    >
      {/* Brand header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-black/10 dark:border-white/10">
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-lg font-bold tracking-[0.16em] text-[#B8913A] dark:text-[#D6B66D] whitespace-nowrap">
              ORYVIA
            </div>
            <p className="text-[11px] text-[#535C73] dark:text-[#A5AEC1] truncate">
              {lang === 'ar' ? 'عالمك. حياتك. مساحتك.' : 'Your World. Your Life.'}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#535C73] dark:text-[#A5AEC1] hover:text-[#101524] dark:hover:text-[#F4F4F7] hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0"
        >
          {isRtl ? (
            collapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />
          ) : collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Collapsible navigation sections */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {NAV_GROUPS.map((group) => {
          const isOpen = openGroups[group.id] ?? true;
          return (
            <div key={group.id} className="space-y-1">
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="w-full px-2.5 py-1 flex items-center justify-between text-xs font-semibold text-[#535C73] dark:text-[#A5AEC1] hover:text-[#101524] dark:hover:text-[#F4F4F7] transition-colors"
                >
                  <span className="truncate">{lang === 'ar' ? group.labelAr : group.labelEn}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? '' : '-rotate-90'}`}
                  />
                </button>
              )}

              {(isOpen || collapsed) && (
                <div className="space-y-0.5">
                  {group.items.map(({ id, icon: Icon }) => {
                    const active = activeSection === id;
                    const label = navLabels[id][lang];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveSection(id)}
                        title={collapsed ? label : undefined}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#D6B66D]/15 text-[#9A7422] dark:text-[#D6B66D] border border-[#D6B66D]/30'
                            : 'text-[#535C73] dark:text-[#A5AEC1] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#101524] dark:hover:text-[#F4F4F7] border border-transparent'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        {!collapsed && <span className="truncate">{label}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
