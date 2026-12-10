import React from 'react';
import { NotionProvider, useNotion } from './context/NotionContext';
import { Sidebar } from './components/Sidebar/Sidebar';
import { PageHeader } from './components/Editor/PageHeader';
import { PageProperties } from './components/Editor/PageProperties';
import { PageComments } from './components/Editor/PageComments';
import { NotionBlockNoteEditor } from './components/Editor/NotionBlockNoteEditor';
import { NotionDatabaseView } from './components/Database/NotionDatabaseView';
import { CommandPalette } from './components/Modals/CommandPalette';
import { TrashModal } from './components/Modals/TrashModal';
import { SettingsModal } from './components/Modals/SettingsModal';
import { ShareModal } from './components/Modals/ShareModal';
import { TemplatesModal } from './components/Modals/TemplatesModal';
import { Plus } from 'lucide-react';

const NotionMain: React.FC = () => {
  const { activePage, createPage, settings } = useNotion();

  const fontClass =
    settings.font === 'serif'
      ? 'font-serif'
      : settings.font === 'mono'
      ? 'font-mono'
      : 'font-sans';

  return (
    <div className={`flex h-screen w-screen overflow-hidden bg-white dark:bg-[#191919] text-[#37352f] dark:text-[#ebebeb] ${fontClass}`}>
      {/* Left Resizable Sidebar */}
      <Sidebar />

      {/* Main Workspace Area */}
      <main className="flex-1 h-screen overflow-y-auto flex flex-col relative select-text">
        {activePage && !activePage.isArchived ? (
          <div>
            <PageHeader page={activePage} />
            <PageProperties key={`props-${activePage.id}`} page={activePage} />
            <PageComments page={activePage} />
            {activePage.viewMode === 'board' ? (
              <NotionDatabaseView key={activePage.id} page={activePage} />
            ) : (
              <NotionBlockNoteEditor key={activePage.id} page={activePage} />
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-3xl mb-4 shadow-xs">
              📝
            </div>
            <h2 className="text-xl font-bold text-neutral-800 dark:text-neutral-100 mb-2">
              No page selected
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mb-6">
              Select a page from the sidebar or create a new document or database board to get started.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => createPage(null, 'Untitled', 'document')}
                className="flex items-center gap-1.5 px-4 py-2 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>New Page</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Global Modals */}
      <CommandPalette />
      <TrashModal />
      <SettingsModal />
      <ShareModal />
      <TemplatesModal />
    </div>
  );
};

export default function App() {
  return (
    <NotionProvider>
      <NotionMain />
    </NotionProvider>
  );
}
