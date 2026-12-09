import React, { useState } from 'react';
import { X, LayoutTemplate, Check } from 'lucide-react';
import { useNotion } from '../../context/NotionContext';
import type { Block, BoardColumn } from '../../types/notion';

interface TemplateOption {
  id: string;
  title: string;
  icon: string;
  category: string;
  description: string;
  viewMode: 'document' | 'board';
  blocks: Block[];
  boardColumns?: BoardColumn[];
}

const TEMPLATES: TemplateOption[] = [
  {
    id: 'habit-tracker',
    title: 'Habit & Daily Planner',
    icon: '✨',
    category: 'Personal',
    description: 'Track daily habits, morning routine, and priorities.',
    viewMode: 'document',
    blocks: [
      { id: 't1', type: 'h1', content: 'Daily Habits & Planner' },
      { id: 't2', type: 'callout', content: 'Consistency is the key to achieving great results.', calloutIcon: '🎯', calloutBg: '#edf3ec' },
      { id: 't3', type: 'h2', content: 'Morning Habits' },
      { id: 't4', type: 'todo', content: 'Drink 500ml water upon waking', checked: true },
      { id: 't5', type: 'todo', content: '30 minutes workout / morning walk', checked: false },
      { id: 't6', type: 'todo', content: 'Read 10 pages of a book', checked: false },
      { id: 't7', type: 'h2', content: 'Top 3 Daily Priorities' },
      { id: 't8', type: 'number', content: 'Complete major milestone deliverable' },
      { id: 't9', type: 'number', content: 'Review and reply to pending emails' },
      { id: 't10', type: 'number', content: 'Plan tomorrow\'s schedule' },
    ],
  },
  {
    id: 'eng-wiki',
    title: 'Engineering Wiki & Docs',
    icon: '💻',
    category: 'Work',
    description: 'Clean technical documentation template with code blocks and guidelines.',
    viewMode: 'document',
    blocks: [
      { id: 'w1', type: 'h1', content: 'Engineering Team Wiki' },
      { id: 'w2', type: 'paragraph', content: 'This wiki serves as the central documentation for technical architecture and conventions.' },
      { id: 'w3', type: 'h2', content: 'Development Guidelines' },
      { id: 'w4', type: 'bullet', content: 'Keep functions pure and modular.' },
      { id: 'w5', type: 'bullet', content: 'Run linting and typecheck before git commits.' },
      { id: 'w6', type: 'h2', content: 'Quick Start Script' },
      { id: 'w7', type: 'code', content: '# Setup development environment\ngit clone repo.git\nnpm install\nnpm run dev', language: 'bash' },
    ],
  },
  {
    id: 'kanban-roadmap',
    title: 'Sprint Task Board',
    icon: '📌',
    category: 'Productivity',
    description: 'Agile sprint Kanban board with To Do, In Progress, and Done cards.',
    viewMode: 'board',
    blocks: [],
    boardColumns: [
      {
        id: 'c1',
        title: 'Backlog 📝',
        color: '#6366f1',
        items: [
          { id: 'ci1', title: 'User authentication with OAuth', priority: 'High', tags: ['Backend'] },
          { id: 'ci2', title: 'Export to PDF functionality', priority: 'Medium', tags: ['Feature'] },
        ],
      },
      {
        id: 'c2',
        title: 'In Progress 🚀',
        color: '#f59e0b',
        items: [
          { id: 'ci3', title: 'Refactor state management', priority: 'High', tags: ['Refactor'] },
        ],
      },
      {
        id: 'c3',
        title: 'Review & Done ✅',
        color: '#10b981',
        items: [
          { id: 'ci4', title: 'UI dark mode theme polish', priority: 'Low', tags: ['Design'] },
        ],
      },
    ],
  },
];

export const TemplatesModal: React.FC = () => {
  const { isTemplatesOpen, setIsTemplatesOpen, applyTemplate } = useNotion();
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateOption>(TEMPLATES[0]);

  if (!isTemplatesOpen) return null;

  const handleUseTemplate = () => {
    applyTemplate(selectedTemplate);
    setIsTemplatesOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={() => setIsTemplatesOpen(false)} />
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#202020] border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-5 z-10 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="w-4 h-4 text-neutral-500" />
            <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              Notion Templates Gallery
            </h3>
          </div>
          <button
            onClick={() => setIsTemplatesOpen(false)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Templates layout: Left list, Right preview */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 flex-1 min-h-0 overflow-hidden">
          {/* Left: Templates list */}
          <div className="space-y-1.5 overflow-y-auto pr-1">
            {TEMPLATES.map((tmpl) => (
              <div
                key={tmpl.id}
                onClick={() => setSelectedTemplate(tmpl)}
                className={`p-2.5 rounded-lg cursor-pointer text-xs transition-colors border ${
                  selectedTemplate.id === tmpl.id
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                    : 'border-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <div className="flex items-center gap-2 font-medium">
                  <span className="text-base">{tmpl.icon}</span>
                  <span className="truncate">{tmpl.title}</span>
                </div>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1 line-clamp-1">
                  {tmpl.description}
                </p>
              </div>
            ))}
          </div>

          {/* Right: Template Preview */}
          <div className="sm:col-span-2 bg-neutral-50 dark:bg-[#191919] border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-3xl">{selectedTemplate.icon}</span>
                <div>
                  <h4 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                    {selectedTemplate.title}
                  </h4>
                  <span className="text-[10px] text-neutral-400 uppercase tracking-wider font-semibold">
                    {selectedTemplate.category} • {selectedTemplate.viewMode === 'board' ? 'Kanban Board' : 'Document'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
                {selectedTemplate.description}
              </p>

              {/* Sample preview items */}
              <div className="space-y-2 border-t border-neutral-200/60 dark:border-neutral-800 pt-3 opacity-80 pointer-events-none text-xs">
                {selectedTemplate.viewMode === 'board' ? (
                  <div className="grid grid-cols-2 gap-2">
                    {selectedTemplate.boardColumns?.slice(0, 2).map((col) => (
                      <div key={col.id} className="bg-white dark:bg-[#252525] p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-[11px]">
                        <div className="font-semibold mb-1">{col.title}</div>
                        {col.items.map((i) => (
                          <div key={i.id} className="bg-neutral-100 dark:bg-neutral-800 p-1.5 rounded mb-1">
                            {i.title}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ) : (
                  selectedTemplate.blocks.slice(0, 5).map((b) => (
                    <div key={b.id} className="text-neutral-700 dark:text-neutral-300">
                      {b.type === 'h1' && <div className="font-bold text-sm">{b.content}</div>}
                      {b.type === 'h2' && <div className="font-semibold text-xs mt-1">{b.content}</div>}
                      {b.type === 'todo' && <div className="flex items-center gap-1.5"><input type="checkbox" readOnly checked={b.checked} /> {b.content}</div>}
                      {b.type === 'paragraph' && <div>{b.content}</div>}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200/60 dark:border-neutral-800 flex justify-end">
              <button
                onClick={handleUseTemplate}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Use This Template</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
