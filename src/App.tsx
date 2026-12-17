import React from 'react';
import { X } from 'lucide-react';
import { OryviaProvider, useOryvia } from './core/context/OryviaContext';
import { DesktopBackdrop } from './components/shell/DesktopBackdrop';
import { Sidebar } from './components/shell/Sidebar';
import { TopBar } from './components/shell/TopBar';
import { SmartDock } from './components/shell/SmartDock';
import { DesktopCompanion } from './components/shell/DesktopCompanion';
import { MiniPlayer } from './components/shell/MiniPlayer';
import { DashboardView } from './components/modules/DashboardView';
import { WallpaperStudioView } from './components/modules/WallpaperStudioView';
import { WidgetsView } from './components/modules/WidgetsView';
import { MusicCenterView } from './components/modules/MusicCenterView';
import { VisualizerView } from './components/modules/VisualizerView';
import { CalendarView } from './components/modules/CalendarView';
import { NotesView } from './components/modules/NotesView';
import { ProjectsView } from './components/modules/ProjectsView';
import { AiAssistantView } from './components/modules/AiAssistantView';
import { PcToolsView } from './components/modules/PcToolsView';
import { FileOrganizerView } from './components/modules/FileOrganizerView';
import { GameLibraryView } from './components/modules/GameLibraryView';
import { FocusModeView } from './components/modules/FocusModeView';
import { ThemeStudioView } from './components/modules/ThemeStudioView';
import { DesktopDownloadView } from './components/modules/DesktopDownloadView';
import { SettingsView } from './components/modules/SettingsView';

class OryviaErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B1020] text-[#F4F4F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#18243A] border border-white/10 p-6 space-y-4 text-center">
            <h2 className="text-lg font-bold text-[#D6B66D]">ORYVIA Recovery</h2>
            <p className="text-xs text-[#A5AEC1] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#0B1020] text-xs font-semibold"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ToastHost() {
  const { toasts, dismissToast } = useOryvia();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-20 end-5 z-50 flex flex-col gap-2 max-w-xs">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`oryvia-glass rounded-xl px-4 py-3 text-xs shadow-xl flex items-center justify-between gap-3 border ${
            toast.type === 'error'
              ? 'border-red-500/40 text-red-300'
              : toast.type === 'success'
                ? 'border-[#D6B66D]/50'
                : 'border-white/15'
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={() => dismissToast(toast.id)}>
            <X className="w-3.5 h-3.5 opacity-70 hover:opacity-100" />
          </button>
        </div>
      ))}
    </div>
  );
}

function WorkspaceViewport() {
  const { activeSection } = useOryvia();

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'wallpapers':
        return <WallpaperStudioView />;
      case 'widgets':
        return <WidgetsView />;
      case 'music':
        return <MusicCenterView />;
      case 'visualizer':
        return <VisualizerView />;
      case 'calendar':
        return <CalendarView />;
      case 'notes':
        return <NotesView />;
      case 'projects':
        return <ProjectsView />;
      case 'ai':
        return <AiAssistantView />;
      case 'tools':
        return <PcToolsView />;
      case 'files':
        return <FileOrganizerView />;
      case 'games':
        return <GameLibraryView />;
      case 'focus':
        return <FocusModeView />;
      case 'themes':
        return <ThemeStudioView />;
      case 'desktop':
        return <DesktopDownloadView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden flex text-[#101524] dark:text-[#F4F4F7]">
      <DesktopBackdrop />
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">{renderSection()}</main>
      </div>
      <SmartDock />
      <DesktopCompanion />
      <MiniPlayer />
      <ToastHost />
    </div>
  );
}

export default function App() {
  return (
    <OryviaErrorBoundary>
      <OryviaProvider>
        <WorkspaceViewport />
      </OryviaProvider>
    </OryviaErrorBoundary>
  );
}
