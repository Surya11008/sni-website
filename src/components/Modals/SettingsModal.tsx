import React from 'react';
import { X, Settings, Download, RotateCcw } from 'lucide-react';
import { useNotion } from '../../context/NotionContext';
import { initialPages, defaultSettings } from '../../utils/initialData';

export const SettingsModal: React.FC = () => {
  const {
    settings,
    updateSettings,
    isSettingsOpen,
    setIsSettingsOpen,
    pages,
  } = useNotion();

  if (!isSettingsOpen) return null;

  const handleExportWorkspace = () => {
    const data = {
      settings,
      pages,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `notion_workspace_backup_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetData = () => {
    if (window.confirm('Are you sure you want to restore default template pages? Your custom pages will be reset.')) {
      localStorage.setItem('notion_clone_pages_v1', JSON.stringify(initialPages));
      localStorage.setItem('notion_clone_settings_v1', JSON.stringify(defaultSettings));
      window.location.reload();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs"
        onClick={() => setIsSettingsOpen(false)}
      />
      <div className="relative w-full max-w-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-5 z-10 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-neutral-500" />
            <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              Workspace Settings
            </h3>
          </div>
          <button
            onClick={() => setIsSettingsOpen(false)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-4 space-y-4 text-xs">
          {/* Workspace Name & Icon */}
          <div>
            <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1.5">
              Workspace Name & Icon
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={settings.icon}
                onChange={(e) => updateSettings({ icon: e.target.value })}
                className="w-12 text-center text-base p-2 border border-neutral-200 dark:border-neutral-700 rounded-lg bg-neutral-50 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
              />
              <input
                type="text"
                value={settings.name}
                onChange={(e) => updateSettings({ name: e.target.value })}
                className="flex-1 p-2 border border-neutral-200 dark:border-neutral-700 rounded-lg bg-neutral-50 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Typography */}
          <div>
            <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1.5">
              Font Style
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['default', 'serif', 'mono'] as const).map((font) => (
                <button
                  key={font}
                  onClick={() => updateSettings({ font })}
                  className={`py-2 px-3 rounded-lg border text-xs capitalize transition-colors ${
                    settings.font === font
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  {font === 'default' ? 'Sans-Serif' : font}
                </button>
              ))}
            </div>
          </div>

          {/* Full Width */}
          <div className="flex items-center justify-between py-2 border-t border-neutral-100 dark:border-neutral-800">
            <div>
              <div className="font-medium text-neutral-800 dark:text-neutral-200">
                Full Width Content
              </div>
              <div className="text-neutral-400 text-[11px]">
                Expand content area across full screen width
              </div>
            </div>
            <button
              onClick={() => updateSettings({ fullWidth: !settings.fullWidth })}
              className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                settings.fullWidth ? 'bg-blue-600 justify-end' : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
              }`}
            >
              <div className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </button>
          </div>

          {/* Data Management */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
            <button
              onClick={handleExportWorkspace}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Workspace JSON</span>
            </button>

            <button
              onClick={handleResetData}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Templates</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
