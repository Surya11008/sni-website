import React from 'react';
import {
  X,
  Calendar,
  Tag,
  CheckSquare,
  FileText,
  User,
  Hash,
  Link,
  ChevronRight,
  Paperclip,
} from 'lucide-react';
import type {
  DatabaseColumn,
  DatabaseRecord,
  PageProperty,
  PagePropertyType,
} from '../../types/notion';
import { useNotion } from '../../context/NotionContext';
import {
  DateValueCell,
  FilesValueCell,
  PersonValueCell,
} from '../Editor/PropertyValueEditors';

interface RecordPageModalProps {
  record: DatabaseRecord | null;
  columns: DatabaseColumn[];
  onClose: () => void;
  onUpdateRecord: (updated: DatabaseRecord) => void;
  onUpdateColumn?: (colId: string, patch: Partial<DatabaseColumn>) => void;
}

export const RecordPageModal: React.FC<RecordPageModalProps> = ({
  record,
  columns,
  onClose,
  onUpdateRecord,
  onUpdateColumn,
}) => {
  const { settings } = useNotion();
  if (!record) return null;

  const titleCol = columns.find((c) => c.type === 'title') || columns[0];
  const title = record.cells[titleCol.id] || 'Untitled';

  const handleCellChange = (colId: string, val: any) => {
    onUpdateRecord({
      ...record,
      cells: {
        ...record.cells,
        [colId]: val,
      },
    });
  };

  const handleEditorUpdate =
    (col: DatabaseColumn) => (updates: Partial<PageProperty>) => {
      if (updates.dateConfig || updates.personConfig) {
        onUpdateColumn?.(col.id, {
          ...(updates.dateConfig ? { dateConfig: updates.dateConfig } : {}),
          ...(updates.personConfig
            ? { personConfig: updates.personConfig }
            : {}),
        });
      }
      if ('value' in updates) {
        handleCellChange(col.id, updates.value);
      }
    };

  const getColIcon = (type: DatabaseColumn['type']) => {
    switch (type) {
      case 'number':
        return <Hash className="w-3.5 h-3.5 text-neutral-400" />;
      case 'date':
        return <Calendar className="w-3.5 h-3.5 text-neutral-400" />;
      case 'checkbox':
        return <CheckSquare className="w-3.5 h-3.5 text-neutral-400" />;
      case 'person':
        return <User className="w-3.5 h-3.5 text-neutral-400" />;
      case 'files':
        return <Paperclip className="w-3.5 h-3.5 text-neutral-400" />;
      case 'url':
        return <Link className="w-3.5 h-3.5 text-neutral-400" />;
      case 'multi-select':
      case 'select':
        return <Tag className="w-3.5 h-3.5 text-neutral-400" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-neutral-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end p-0 sm:p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />

      {/* Side-Peek Panel */}
      <div className="relative w-full sm:max-w-2xl h-full sm:h-[92vh] bg-white dark:bg-[#1f1f1f] border-l sm:border border-neutral-200 dark:border-neutral-800 sm:rounded-2xl shadow-2xl z-10 flex flex-col overflow-hidden animate-in slide-in-from-right duration-200 text-xs">
        {/* Top Control Bar */}
        <div className="h-11 px-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 text-neutral-400 text-[11px]">
            <span>Database</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-neutral-700 dark:text-neutral-300 font-medium truncate max-w-[200px]">
              {title}
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Cover & Icon header */}
          <div>
            <div className="text-4xl mb-3 cursor-pointer">
              {record.icon || '📄'}
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => handleCellChange(titleCol.id, e.target.value)}
              placeholder="Untitled"
              className="w-full text-2xl font-bold bg-transparent text-neutral-900 dark:text-neutral-100 outline-hidden pb-2"
            />
          </div>

          {/* Properties Table */}
          <div className="border-t border-b border-neutral-100 dark:border-neutral-800 py-3 space-y-2">
            {columns
              .filter((c) => c.type !== 'title')
              .map((col) => {
                const val = record.cells[col.id];
                return (
                  <div key={col.id} className="grid grid-cols-3 gap-2 items-center py-1">
                    <div className="flex items-center gap-2 text-neutral-500 font-medium">
                      {getColIcon(col.type)}
                      <span>{col.name}</span>
                    </div>

                    <div className="col-span-2">
                      {col.type === 'status' ? (
                        <select
                          value={val || 'Not started'}
                          onChange={(e) => handleCellChange(col.id, e.target.value)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium outline-hidden bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 cursor-pointer"
                        >
                          <option value="Not started">Not started</option>
                          <option value="In progress">In progress</option>
                          <option value="Done">Done</option>
                        </select>
                      ) : col.type === 'select' ? (
                        <select
                          value={val || 'Medium'}
                          onChange={(e) => handleCellChange(col.id, e.target.value)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium outline-hidden bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 cursor-pointer"
                        >
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                        </select>
                      ) : col.type === 'checkbox' ? (
                        <input
                          type="checkbox"
                          checked={!!val}
                          onChange={(e) => handleCellChange(col.id, e.target.checked)}
                          className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                        />
                      ) : col.type === 'number' ? (
                        <input
                          type="number"
                          value={val || ''}
                          onChange={(e) => handleCellChange(col.id, e.target.value)}
                          placeholder="Empty"
                          className="w-full px-2 py-1 rounded bg-transparent border border-neutral-200 dark:border-neutral-700 outline-hidden"
                        />
                      ) : col.type === 'date' ? (
                        <DateValueCell
                          property={{
                            id: col.id,
                            name: col.name,
                            type: col.type as PagePropertyType,
                            value: val,
                            dateConfig: col.dateConfig,
                          }}
                          onUpdateProperty={handleEditorUpdate(col)}
                        />
                      ) : col.type === 'person' ? (
                        <PersonValueCell
                          property={{
                            id: col.id,
                            name: col.name,
                            type: col.type as PagePropertyType,
                            value: val,
                            personConfig: col.personConfig,
                          }}
                          currentUserName={settings.name || 'Surya'}
                          workspaceName={settings.name || 'SNI'}
                          onUpdateProperty={handleEditorUpdate(col)}
                        />
                      ) : col.type === 'files' ? (
                        <FilesValueCell
                          property={{
                            id: col.id,
                            name: col.name,
                            type: col.type as PagePropertyType,
                            value: val,
                          }}
                          onUpdateProperty={handleEditorUpdate(col)}
                        />
                      ) : (
                        <input
                          type="text"
                          value={val || ''}
                          onChange={(e) => handleCellChange(col.id, e.target.value)}
                          placeholder="Empty"
                          className="w-full px-2 py-1 rounded bg-transparent border border-neutral-200 dark:border-neutral-700 outline-hidden"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Notes / Page Content Area */}
          <div>
            <h4 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">
              Notes & Content
            </h4>
            <textarea
              value={record.notes || ''}
              onChange={(e) => onUpdateRecord({ ...record, notes: e.target.value })}
              placeholder="Write notes, details, or documentation for this item..."
              rows={8}
              className="w-full p-3 rounded-xl border border-neutral-200 dark:border-neutral-750 bg-neutral-50 dark:bg-neutral-850/50 text-neutral-800 dark:text-neutral-200 outline-hidden resize-none text-xs leading-relaxed focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
