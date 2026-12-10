import React, { useState, useEffect } from 'react';
import {
  Table as TableIcon,
  KanbanSquare,
  List as ListIcon,
  LayoutGrid,
  Plus,
  Trash2,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowRight,
  ArrowLeft,
  Search,
  ChevronDown,
  ChevronRight,
  Hash,
  FileText,
  Tag,
  CheckSquare,
  User,
  Link as LinkIcon,
  Filter,
  ArrowUpDown,
  Maximize2,
  Eye,
  EyeOff,
  Layers,
  Download,
  Check,
  X,
  WrapText,
  SlidersHorizontal,
  Paperclip,
} from 'lucide-react';
import type {
  Page,
  DatabaseColumn,
  DatabaseRecord,
  DatabaseViewType,
  PageProperty,
  PagePropertyType,
  PropertyType,
} from '../../types/notion';
import { useNotion } from '../../context/NotionContext';
import { RecordPageModal } from './RecordPageModal';
import {
  DateValueCell,
  FilesValueCell,
  PersonValueCell,
  getFileItems,
  getPersonNames,
} from '../Editor/PropertyValueEditors';
import {
  DEFAULT_DATE_CONFIG,
  DEFAULT_PERSON_CONFIG,
  formatDatePropertyValue,
} from '../Editor/PagePropertyConfigModal';

interface NotionDatabaseViewProps {
  page: Page;
}

export const DEFAULT_COLUMNS: DatabaseColumn[] = [
  { id: 'col-title', name: 'Name', type: 'title', width: 260, calculation: 'count' },
  { id: 'col-status', name: 'Status', type: 'status', width: 140, calculation: 'count_not_empty' },
  { id: 'col-priority', name: 'Priority', type: 'select', width: 130 },
  { id: 'col-tags', name: 'Tags', type: 'multi-select', width: 160 },
  { id: 'col-date', name: 'Due Date', type: 'date', width: 130 },
  { id: 'col-done', name: 'Done?', type: 'checkbox', width: 90, calculation: 'percent_checked' },
];

export const DEFAULT_RECORDS: DatabaseRecord[] = [
  {
    id: 'rec-1',
    icon: '🚀',
    cells: {
      'col-title': 'Design Notion-like Block Editor',
      'col-status': 'Done',
      'col-priority': 'High',
      'col-tags': ['Frontend', 'UI'],
      'col-date': '2026-11-02',
      'col-done': true,
    },
    notes: 'Implement full block-based interactions and drag handles with BlockNote.',
  },
  {
    id: 'rec-2',
    icon: '📊',
    cells: {
      'col-title': 'Setup Database Multi-View System',
      'col-status': 'In progress',
      'col-priority': 'High',
      'col-tags': ['Database', 'Core'],
      'col-date': '2026-11-05',
      'col-done': false,
    },
    notes: 'Table, Kanban Board, List, and Gallery views with filtering and calculations.',
  },
  {
    id: 'rec-3',
    icon: '💬',
    cells: {
      'col-title': 'User Collaboration & Comments',
      'col-status': 'Not started',
      'col-priority': 'Medium',
      'col-tags': ['Team'],
      'col-date': '2026-11-10',
      'col-done': false,
    },
    notes: 'Add real-time threaded discussion below page title.',
  },
  {
    id: 'rec-4',
    icon: '🎨',
    cells: {
      'col-title': 'Dark / Light Notion Themes',
      'col-status': 'Done',
      'col-priority': 'Low',
      'col-tags': ['Theme', 'Design'],
      'col-date': '2026-11-01',
      'col-done': true,
    },
    notes: 'Exact charcoal and cream color schemes.',
  },
];

export const NotionDatabaseView: React.FC<NotionDatabaseViewProps> = ({ page }) => {
  const { updatePage, settings } = useNotion();

  const [activeView, setActiveView] = useState<DatabaseViewType>(
    page.activeDatabaseView || 'table'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activePeekRecord, setActivePeekRecord] = useState<DatabaseRecord | null>(null);

  // Column Menu & Add Column State
  const [activeColMenu, setActiveColMenu] = useState<string | null>(null);
  const [showAddColMenu, setShowAddColMenu] = useState(false);

  // Calculation Menu State
  const [activeCalcMenu, setActiveCalcMenu] = useState<string | null>(null);

  // Filter, Sort & Grouping State
  const [sortBy, setSortBy] = useState<{ colId: string; dir: 'asc' | 'desc' } | null>(null);
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [groupBy, setGroupBy] = useState<'none' | 'status' | 'priority'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Toolbars modals
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showSortModal, setShowSortModal] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showPropertiesModal, setShowPropertiesModal] = useState(false);

  // Hidden Columns and Wrapped Columns state
  const [hiddenColIds, setHiddenColIds] = useState<Set<string>>(new Set());
  const [wrapCols, setWrapCols] = useState<Record<string, boolean>>({});

  // Multi-row Selection state
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  // Interactive Column Resizing
  const [resizingCol, setResizingCol] = useState<{ id: string; startX: number; startWidth: number } | null>(null);

  // Columns & Records
  const columns: DatabaseColumn[] = page.databaseColumns && page.databaseColumns.length > 0
    ? page.databaseColumns
    : DEFAULT_COLUMNS;

  const records: DatabaseRecord[] = page.databaseRecords && page.databaseRecords.length > 0
    ? page.databaseRecords
    : DEFAULT_RECORDS;

  const visibleColumns = columns.filter((c) => !hiddenColIds.has(c.id));

  // Column resizing mouse event handlers
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!resizingCol) return;
      const delta = e.clientX - resizingCol.startX;
      const newWidth = Math.max(80, resizingCol.startWidth + delta);
      handleUpdateColumns(
        columns.map((c) => (c.id === resizingCol.id ? { ...c, width: newWidth } : c))
      );
    };

    const handleMouseUp = () => {
      setResizingCol(null);
    };

    if (resizingCol) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizingCol, columns]);

  const handleUpdateColumns = (newCols: DatabaseColumn[]) => {
    updatePage(page.id, { databaseColumns: newCols });
  };

  const handleUpdateRecords = (newRecs: DatabaseRecord[]) => {
    updatePage(page.id, { databaseRecords: newRecs });
  };

  // Add New Record
  const handleAddRecord = (initialStatus?: string, initialPriority?: string) => {
    const newRecord: DatabaseRecord = {
      id: `rec-${Date.now()}`,
      icon: '📄',
      cells: {
        'col-title': 'New Item',
        'col-status': initialStatus || 'Not started',
        'col-priority': initialPriority || 'Medium',
        'col-tags': ['General'],
        'col-date': new Date().toISOString().slice(0, 10),
        'col-done': false,
      },
    };
    handleUpdateRecords([newRecord, ...records]);
    setActivePeekRecord(newRecord);
  };

  const handleCellChange = (recordId: string, colId: string, val: any) => {
    handleUpdateRecords(
      records.map((r) =>
        r.id === recordId ? { ...r, cells: { ...r.cells, [colId]: val } } : r
      )
    );
  };

  // Adapter: reuse page-property Date/Person/Files editors inside database cells.
  // Value updates go to the record cell; config updates go to the column.
  const makeCellProperty = (col: DatabaseColumn, val: any): PageProperty => ({
    id: col.id,
    name: col.name,
    type: col.type as PagePropertyType,
    value: val,
    dateConfig: col.dateConfig,
    personConfig: col.personConfig,
  });

  const handleCellEditorUpdate =
    (recordId: string, col: DatabaseColumn) =>
    (updates: Partial<PageProperty>) => {
      if (updates.dateConfig || updates.personConfig) {
        handleUpdateColumns(
          columns.map((c) =>
            c.id === col.id
              ? {
                  ...c,
                  ...(updates.dateConfig
                    ? { dateConfig: updates.dateConfig }
                    : {}),
                  ...(updates.personConfig
                    ? { personConfig: updates.personConfig }
                    : {}),
                }
              : c
          )
        );
      }
      if ('value' in updates) {
        handleCellChange(recordId, col.id, updates.value);
      }
    };

  const handleDeleteRecord = (id: string) => {
    handleUpdateRecords(records.filter((r) => r.id !== id));
    if (activePeekRecord?.id === id) setActivePeekRecord(null);
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleDuplicateRecord = (id: string) => {
    const target = records.find((r) => r.id === id);
    if (!target) return;
    const duplicated: DatabaseRecord = {
      ...target,
      id: `rec-${Date.now()}`,
      cells: {
        ...target.cells,
        'col-title': `${target.cells['col-title']} (Copy)`,
      },
    };
    handleUpdateRecords([...records, duplicated]);
  };

  // Bulk Actions
  const handleSelectAllRows = () => {
    if (selectedRowIds.size === filteredRecords.length) {
      setSelectedRowIds(new Set());
    } else {
      setSelectedRowIds(new Set(filteredRecords.map((r) => r.id)));
    }
  };

  const handleToggleSelectRow = (id: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = () => {
    handleUpdateRecords(records.filter((r) => !selectedRowIds.has(r.id)));
    setSelectedRowIds(new Set());
  };

  const handleBulkSetStatus = (status: 'Not started' | 'In progress' | 'Done') => {
    handleUpdateRecords(
      records.map((r) =>
        selectedRowIds.has(r.id)
          ? { ...r, cells: { ...r.cells, 'col-status': status } }
          : r
      )
    );
  };

  // Add Column
  const handleAddColumn = (type: PropertyType, name: string) => {
    const newCol: DatabaseColumn = {
      id: `col-${Date.now()}`,
      name: name || `New ${type}`,
      type,
      width: type === 'files' ? 200 : 140,
      dateConfig: type === 'date' ? { ...DEFAULT_DATE_CONFIG } : undefined,
      personConfig:
        type === 'person' ? { ...DEFAULT_PERSON_CONFIG } : undefined,
    };
    handleUpdateColumns([...columns, newCol]);
    setShowAddColMenu(false);
  };

  const handleDeleteColumn = (colId: string) => {
    if (columns.length <= 1) return;
    handleUpdateColumns(columns.filter((c) => c.id !== colId));
    setActiveColMenu(null);
  };

  const handleRenameColumn = (colId: string, newName: string) => {
    handleUpdateColumns(
      columns.map((c) => (c.id === colId ? { ...c, name: newName } : c))
    );
  };

  const handleChangeColumnType = (colId: string, newType: PropertyType) => {
    handleUpdateColumns(
      columns.map((c) =>
        c.id === colId
          ? {
              ...c,
              type: newType,
              dateConfig:
                newType === 'date' && !c.dateConfig
                  ? { ...DEFAULT_DATE_CONFIG }
                  : c.dateConfig,
              personConfig:
                newType === 'person' && !c.personConfig
                  ? { ...DEFAULT_PERSON_CONFIG }
                  : c.personConfig,
            }
          : c
      )
    );
    setActiveColMenu(null);
  };

  const handleSetCalculation = (colId: string, calculation: string) => {
    handleUpdateColumns(
      columns.map((c) => (c.id === colId ? { ...c, calculation } : c))
    );
    setActiveCalcMenu(null);
  };

  const toggleHideColumn = (colId: string) => {
    setHiddenColIds((prev) => {
      const next = new Set(prev);
      if (next.has(colId)) next.delete(colId);
      else next.add(colId);
      return next;
    });
  };

  const toggleWrapColumn = (colId: string) => {
    setWrapCols((prev) => ({ ...prev, [colId]: !prev[colId] }));
    setActiveColMenu(null);
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = visibleColumns.map((c) => `"${c.name}"`).join(',');
    const rowsText = records.map((r) =>
      visibleColumns
        .map((c) => {
          const val = r.cells[c.id];
          let text = '';
          if (val !== undefined && val !== null && val !== '') {
            if (c.type === 'date') {
              text = formatDatePropertyValue(val, c.dateConfig);
            } else if (c.type === 'person') {
              text = getPersonNames(val).join(', ');
            } else if (c.type === 'files') {
              text = getFileItems(val)
                .map((i) => i.name)
                .join('; ');
            } else if (Array.isArray(val)) {
              text = val.join(', ');
            } else {
              text = String(val);
            }
          }
          return `"${text.replace(/"/g, '""')}"`;
        })
        .join(',')
    ).join('\n');
    const csv = `${headers}\n${rowsText}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${page.title || 'notion_table'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Perform Calculation for a column
  const getCalculationResult = (col: DatabaseColumn, subsetRecords: DatabaseRecord[] = records) => {
    if (!col.calculation || col.calculation === 'none') return null;

    const values = subsetRecords.map((r) => r.cells[col.id]);
    const nonEmpty = values.filter((v) => v !== undefined && v !== null && v !== '');

    switch (col.calculation) {
      case 'count':
        return `Count ${subsetRecords.length}`;
      case 'count_not_empty':
        return `Filled ${nonEmpty.length}`;
      case 'count_empty':
        return `Empty ${subsetRecords.length - nonEmpty.length}`;
      case 'percent_empty':
        return `${Math.round(((subsetRecords.length - nonEmpty.length) / (subsetRecords.length || 1)) * 100)}%`;
      case 'percent_not_empty':
        return `${Math.round((nonEmpty.length / (subsetRecords.length || 1)) * 100)}%`;
      case 'percent_checked': {
        const checkedCount = values.filter(Boolean).length;
        return `${Math.round((checkedCount / (subsetRecords.length || 1)) * 100)}% checked`;
      }
      case 'sum': {
        const numSum = values.reduce((acc, v) => acc + (Number(v) || 0), 0);
        return `Sum ${numSum}`;
      }
      case 'avg': {
        const numSum = values.reduce((acc, v) => acc + (Number(v) || 0), 0);
        return `Avg ${(numSum / (subsetRecords.length || 1)).toFixed(1)}`;
      }
      default:
        return `Count ${subsetRecords.length}`;
    }
  };

  // Filter & Sort Records
  let filteredRecords = records.filter((r) => {
    const title = String(r.cells['col-title'] || '').toLowerCase();
    const matchSearch = title.includes(searchQuery.toLowerCase());
    const priority = String(r.cells['col-priority'] || '');
    const matchPriority = filterPriority === 'all' || priority === filterPriority;
    return matchSearch && matchPriority;
  });

  if (sortBy) {
    filteredRecords.sort((a, b) => {
      const valA = a.cells[sortBy.colId] || '';
      const valB = b.cells[sortBy.colId] || '';
      if (valA < valB) return sortBy.dir === 'asc' ? -1 : 1;
      if (valA > valB) return sortBy.dir === 'asc' ? 1 : -1;
      return 0;
    });
  }

  const isFullWidth = page.fullWidth !== undefined ? page.fullWidth : settings.fullWidth;

  const getColIcon = (type: PropertyType) => {
    switch (type) {
      case 'title':
        return <FileText className="w-3.5 h-3.5 text-neutral-400" />;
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
        return <LinkIcon className="w-3.5 h-3.5 text-neutral-400" />;
      case 'multi-select':
      case 'select':
      case 'status':
        return <Tag className="w-3.5 h-3.5 text-neutral-400" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-neutral-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Done':
        return 'bg-[#edf3ec] text-[#448361] dark:bg-emerald-950/60 dark:text-emerald-400';
      case 'In progress':
        return 'bg-[#e7f3f8] text-[#337ea9] dark:bg-blue-950/60 dark:text-blue-400';
      default:
        return 'bg-[#f1f1ef] text-[#787774] dark:bg-neutral-800 dark:text-neutral-400';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'High':
        return 'bg-[#fdebec] text-[#d44c47] dark:bg-red-950/60 dark:text-red-400';
      case 'Medium':
        return 'bg-[#fbf3db] text-[#cb912f] dark:bg-amber-950/60 dark:text-amber-400';
      default:
        return 'bg-[#e7f3f8] text-[#337ea9] dark:bg-blue-950/60 dark:text-blue-400';
    }
  };

  // Group Records logic
  const getGroupedData = () => {
    if (groupBy === 'none') {
      return [{ groupName: 'All', items: filteredRecords }];
    }
    const groupsMap: Record<string, DatabaseRecord[]> = {};
    if (groupBy === 'status') {
      ['Not started', 'In progress', 'Done'].forEach((s) => (groupsMap[s] = []));
      filteredRecords.forEach((r) => {
        const s = r.cells['col-status'] || 'Not started';
        if (!groupsMap[s]) groupsMap[s] = [];
        groupsMap[s].push(r);
      });
    } else if (groupBy === 'priority') {
      ['High', 'Medium', 'Low'].forEach((p) => (groupsMap[p] = []));
      filteredRecords.forEach((r) => {
        const p = r.cells['col-priority'] || 'Medium';
        if (!groupsMap[p]) groupsMap[p] = [];
        groupsMap[p].push(r);
      });
    }
    return Object.entries(groupsMap).map(([groupName, items]) => ({ groupName, items }));
  };

  const groupedData = getGroupedData();

  return (
    <div
      className={`mx-auto px-6 sm:px-16 py-4 pb-48 transition-all select-none ${
        isFullWidth ? 'max-w-full' : 'max-w-6xl'
      }`}
    >
      {/* Top Database View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-2 mb-4 text-xs">
        {/* View Tabs */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setActiveView('table');
              updatePage(page.id, { activeDatabaseView: 'table' });
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeView === 'table'
                ? 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>Table View</span>
          </button>

          <button
            onClick={() => {
              setActiveView('board');
              updatePage(page.id, { activeDatabaseView: 'board' });
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeView === 'board'
                ? 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            <KanbanSquare className="w-3.5 h-3.5" />
            <span>Board View</span>
          </button>

          <button
            onClick={() => {
              setActiveView('list');
              updatePage(page.id, { activeDatabaseView: 'list' });
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeView === 'list'
                ? 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            <ListIcon className="w-3.5 h-3.5" />
            <span>List View</span>
          </button>

          <button
            onClick={() => {
              setActiveView('gallery');
              updatePage(page.id, { activeDatabaseView: 'gallery' });
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeView === 'gallery'
                ? 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Gallery View</span>
          </button>
        </div>

        {/* Database Control Tools */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Properties Visibility Modal */}
          <div className="relative">
            <button
              onClick={() => setShowPropertiesModal(!showPropertiesModal)}
              title="Customize visible properties"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-750 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Properties</span>
            </button>

            {showPropertiesModal && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowPropertiesModal(false)} />
                <div className="absolute right-0 top-8 w-56 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-2.5 z-40 text-xs">
                  <div className="font-semibold text-neutral-400 uppercase text-[10px] px-2 py-1 mb-1">
                    Show / Hide Properties
                  </div>
                  {columns.map((col) => {
                    const isHidden = hiddenColIds.has(col.id);
                    return (
                      <div
                        key={col.id}
                        onClick={() => toggleHideColumn(col.id)}
                        className="flex items-center justify-between px-2 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          {getColIcon(col.type)}
                          <span className={isHidden ? 'text-neutral-400 line-through' : ''}>
                            {col.name}
                          </span>
                        </div>
                        {isHidden ? (
                          <EyeOff className="w-3.5 h-3.5 text-neutral-400" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-blue-600" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Group By Tool */}
          <div className="relative">
            <button
              onClick={() => setShowGroupModal(!showGroupModal)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                groupBy !== 'none'
                  ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                  : 'border-neutral-200 dark:border-neutral-750 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Group{groupBy !== 'none' ? `: ${groupBy}` : ''}</span>
            </button>

            {showGroupModal && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowGroupModal(false)} />
                <div className="absolute right-0 top-8 w-44 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xl p-2 z-40 text-xs">
                  <div className="font-semibold text-neutral-400 uppercase text-[10px] px-2 py-1">
                    Group by
                  </div>
                  {[
                    { id: 'none', label: 'None' },
                    { id: 'status', label: 'Status' },
                    { id: 'priority', label: 'Priority' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      onClick={() => {
                        setGroupBy(g.id as any);
                        setShowGroupModal(false);
                      }}
                      className={`w-full text-left px-2 py-1.5 rounded capitalize ${
                        groupBy === g.id
                          ? 'bg-blue-50 dark:bg-blue-950 text-blue-600 font-semibold'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Filter Button */}
          <div className="relative">
            <button
              onClick={() => setShowFilterModal(!showFilterModal)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                filterPriority !== 'all'
                  ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                  : 'border-neutral-200 dark:border-neutral-750 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filter{filterPriority !== 'all' ? `: ${filterPriority}` : ''}</span>
            </button>

            {showFilterModal && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowFilterModal(false)} />
                <div className="absolute right-0 top-8 w-48 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xl p-2 z-40 text-xs">
                  <div className="font-semibold text-neutral-400 uppercase text-[10px] px-2 py-1">
                    Filter by Priority
                  </div>
                  {['all', 'High', 'Medium', 'Low'].map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        setFilterPriority(p);
                        setShowFilterModal(false);
                      }}
                      className={`w-full text-left px-2 py-1.5 rounded text-xs transition-colors ${
                        filterPriority === p
                          ? 'bg-blue-50 dark:bg-blue-950 text-blue-600 font-semibold'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {p === 'all' ? 'All Items' : p}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Sort Button */}
          <div className="relative">
            <button
              onClick={() => setShowSortModal(!showSortModal)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                sortBy
                  ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                  : 'border-neutral-200 dark:border-neutral-750 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Sort{sortBy ? ` (${sortBy.dir})` : ''}</span>
            </button>

            {showSortModal && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowSortModal(false)} />
                <div className="absolute right-0 top-8 w-52 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xl p-2 z-40 text-xs">
                  <div className="font-semibold text-neutral-400 uppercase text-[10px] px-2 py-1">
                    Sort by Column
                  </div>
                  {columns.map((c) => (
                    <div key={c.id} className="flex items-center justify-between px-2 py-1">
                      <span className="truncate">{c.name}</span>
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            setSortBy({ colId: c.id, dir: 'asc' });
                            setShowSortModal(false);
                          }}
                          className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px]"
                        >
                          ASC
                        </button>
                        <button
                          onClick={() => {
                            setSortBy({ colId: c.id, dir: 'desc' });
                            setShowSortModal(false);
                          }}
                          className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px]"
                        >
                          DESC
                        </button>
                      </div>
                    </div>
                  ))}
                  {sortBy && (
                    <button
                      onClick={() => {
                        setSortBy(null);
                        setShowSortModal(false);
                      }}
                      className="w-full text-center py-1 mt-1 border-t border-neutral-100 dark:border-neutral-800 text-red-500 text-[11px]"
                    >
                      Clear Sort
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCSV}
            title="Export Table as CSV"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-750 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {/* Quick Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-2.5 py-1 text-xs rounded-md border border-neutral-200 dark:border-neutral-750 bg-neutral-50 dark:bg-neutral-800/80 outline-hidden focus:ring-1 focus:ring-blue-500 w-28 sm:w-36"
            />
          </div>

          {/* New Row Button */}
          <button
            onClick={() => handleAddRecord()}
            className="flex items-center gap-1 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-semibold transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* 1. TABLE VIEW WITH ALL NOTION EXACT OPTIONS */}
      {activeView === 'table' && (
        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-x-auto shadow-2xs">
          <table className="w-full text-left border-collapse text-xs">
            {/* Table Header Row */}
            <thead>
              <tr className="bg-[#fbfbfa] dark:bg-[#202020] border-b border-neutral-200 dark:border-neutral-800 text-[#787774] dark:text-[#9b9b9b] font-medium">
                {/* Master Selection Checkbox */}
                <th className="w-9 py-2 px-2.5 border-r border-neutral-200/60 dark:border-neutral-800 text-center">
                  <input
                    type="checkbox"
                    checked={
                      filteredRecords.length > 0 &&
                      selectedRowIds.size === filteredRecords.length
                    }
                    onChange={handleSelectAllRows}
                    className="w-3.5 h-3.5 rounded text-blue-600 cursor-pointer"
                  />
                </th>

                {/* Visible Column Headers */}
                {visibleColumns.map((col) => (
                  <th
                    key={col.id}
                    style={{ width: `${col.width}px` }}
                    className="group/col relative py-2 px-3 border-r border-neutral-200/60 dark:border-neutral-800 hover:bg-neutral-100/60 dark:hover:bg-neutral-800/60 cursor-pointer select-none"
                    onClick={() => setActiveColMenu(activeColMenu === col.id ? null : col.id)}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 truncate">
                        {getColIcon(col.type)}
                        <span className="font-semibold text-neutral-700 dark:text-neutral-300 truncate">
                          {col.name}
                        </span>
                      </div>
                      <ChevronDown className="w-3 h-3 opacity-0 group-hover/col:opacity-100 transition-opacity" />
                    </div>

                    {/* Resizer Handle */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setResizingCol({ id: col.id, startX: e.clientX, startWidth: col.width });
                      }}
                      className="absolute right-0 top-0 w-1.5 h-full cursor-col-resize hover:bg-blue-500 active:bg-blue-600"
                    />

                    {/* Column Header Dropdown Menu */}
                    {activeColMenu === col.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute left-0 top-full mt-1 w-52 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-2 z-50 text-xs text-neutral-800 dark:text-neutral-200"
                      >
                        {/* Rename input */}
                        <div className="mb-2">
                          <label className="text-[10px] uppercase font-semibold text-neutral-400 block mb-1">
                            Property Name
                          </label>
                          <input
                            type="text"
                            defaultValue={col.name}
                            onBlur={(e) => handleRenameColumn(col.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleRenameColumn(col.id, (e.target as any).value);
                                setActiveColMenu(null);
                              }
                            }}
                            className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs outline-hidden"
                          />
                        </div>

                        {/* Property Type Dropdown */}
                        <div className="mb-2">
                          <label className="text-[10px] uppercase font-semibold text-neutral-400 block mb-1">
                            Property Type
                          </label>
                          <select
                            value={col.type}
                            onChange={(e) =>
                              handleChangeColumnType(col.id, e.target.value as PropertyType)
                            }
                            className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs outline-hidden"
                          >
                            <option value="text">Text</option>
                            <option value="number">Number</option>
                            <option value="select">Select</option>
                            <option value="multi-select">Multi-select</option>
                            <option value="status">Status</option>
                            <option value="date">Date</option>
                            <option value="checkbox">Checkbox</option>
                            <option value="person">Person</option>
                            <option value="files">Files & media</option>
                            <option value="url">URL</option>
                          </select>
                        </div>

                        <div className="border-t border-neutral-100 dark:border-neutral-800 my-1" />

                        {/* Wrap column toggle */}
                        <button
                          onClick={() => toggleWrapColumn(col.id)}
                          className="w-full text-left px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded flex items-center justify-between"
                        >
                          <div className="flex items-center gap-1.5">
                            <WrapText className="w-3.5 h-3.5" />
                            <span>Wrap Column</span>
                          </div>
                          {wrapCols[col.id] && <Check className="w-3 h-3 text-blue-600" />}
                        </button>

                        {/* Sort Ascending / Descending */}
                        <button
                          onClick={() => {
                            setSortBy({ colId: col.id, dir: 'asc' });
                            setActiveColMenu(null);
                          }}
                          className="w-full text-left px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded"
                        >
                          Sort Ascending
                        </button>
                        <button
                          onClick={() => {
                            setSortBy({ colId: col.id, dir: 'desc' });
                            setActiveColMenu(null);
                          }}
                          className="w-full text-left px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded"
                        >
                          Sort Descending
                        </button>

                        {/* Hide in view */}
                        <button
                          onClick={() => {
                            toggleHideColumn(col.id);
                            setActiveColMenu(null);
                          }}
                          className="w-full text-left px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded flex items-center gap-1.5"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide in view</span>
                        </button>

                        <div className="border-t border-neutral-100 dark:border-neutral-800 my-1" />

                        {/* Delete Property */}
                        <button
                          onClick={() => handleDeleteColumn(col.id)}
                          className="w-full text-left px-2 py-1 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 rounded flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Property</span>
                        </button>
                      </div>
                    )}
                  </th>
                ))}

                {/* '+' Add Property Header Button */}
                <th className="py-2 px-2.5 w-12 text-center relative">
                  <button
                    onClick={() => setShowAddColMenu(!showAddColMenu)}
                    title="Add a property (+)"
                    className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded transition-colors text-neutral-500"
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  {/* Add Property Dropdown */}
                  {showAddColMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowAddColMenu(false)}
                      />
                      <div className="absolute right-0 top-full mt-1 w-52 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-2 z-50 text-left text-xs">
                        <div className="font-semibold text-neutral-400 uppercase text-[10px] px-2 py-1">
                          Property Types
                        </div>
                        {[
                          { type: 'text', label: 'Text', icon: <FileText className="w-3.5 h-3.5" /> },
                          { type: 'number', label: 'Number', icon: <Hash className="w-3.5 h-3.5" /> },
                          { type: 'select', label: 'Select', icon: <Tag className="w-3.5 h-3.5" /> },
                          { type: 'multi-select', label: 'Multi-select', icon: <Tag className="w-3.5 h-3.5" /> },
                          { type: 'status', label: 'Status', icon: <Tag className="w-3.5 h-3.5" /> },
                          { type: 'date', label: 'Date', icon: <Calendar className="w-3.5 h-3.5" /> },
                          { type: 'checkbox', label: 'Checkbox', icon: <CheckSquare className="w-3.5 h-3.5" /> },
                          { type: 'person', label: 'Person', icon: <User className="w-3.5 h-3.5" /> },
                          { type: 'files', label: 'Files & media', icon: <Paperclip className="w-3.5 h-3.5" /> },
                          { type: 'url', label: 'URL', icon: <LinkIcon className="w-3.5 h-3.5" /> },
                        ].map((item) => (
                          <button
                            key={item.type}
                            onClick={() =>
                              handleAddColumn(item.type as PropertyType, item.label)
                            }
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded transition-colors text-neutral-700 dark:text-neutral-300"
                          >
                            {item.icon}
                            <span>{item.label}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </th>
              </tr>
            </thead>

            {/* Table Rows (Grouped or Flat) */}
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {groupedData.map((group) => {
                const isCollapsed = collapsedGroups[group.groupName];
                return (
                  <React.Fragment key={group.groupName}>
                    {/* Group Header Row if grouped */}
                    {groupBy !== 'none' && (
                      <tr className="bg-neutral-100/70 dark:bg-neutral-800/60 font-semibold text-neutral-700 dark:text-neutral-300">
                        <td colSpan={visibleColumns.length + 2} className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() =>
                                setCollapsedGroups((prev) => ({
                                  ...prev,
                                  [group.groupName]: !prev[group.groupName],
                                }))
                              }
                              className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <span>{group.groupName}</span>
                            <span className="text-[10px] text-neutral-400 bg-neutral-200 dark:bg-neutral-700 px-1.5 py-0.2 rounded-full font-mono">
                              {group.items.length}
                            </span>
                            <button
                              onClick={() =>
                                handleAddRecord(
                                  groupBy === 'status' ? group.groupName : undefined,
                                  groupBy === 'priority' ? group.groupName : undefined
                                )
                              }
                              title="Add item to this group"
                              className="ml-auto text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 p-0.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}

                    {/* Group Rows */}
                    {!isCollapsed &&
                      group.items.map((record) => {
                        const isSelected = selectedRowIds.has(record.id);
                        return (
                          <tr
                            key={record.id}
                            className={`group transition-colors ${
                              isSelected
                                ? 'bg-blue-50/50 dark:bg-blue-950/20'
                                : 'hover:bg-[#f7f6f3]/60 dark:hover:bg-neutral-800/40'
                            }`}
                          >
                            {/* Row Selection Checkbox */}
                            <td className="py-1.5 px-2.5 border-r border-neutral-100 dark:border-neutral-800/80 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectRow(record.id)}
                                className="w-3.5 h-3.5 rounded text-blue-600 cursor-pointer"
                              />
                            </td>

                            {/* Visible Columns */}
                            {visibleColumns.map((col) => {
                              const val = record.cells[col.id];
                              const isWrapped = !!wrapCols[col.id];

                              // 1. Title Column with OPEN peek button
                              if (col.type === 'title') {
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80 relative"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 flex-1 min-w-0">
                                        <span className="text-sm shrink-0">{record.icon || '📄'}</span>
                                        <input
                                          type="text"
                                          value={val || ''}
                                          onChange={(e) =>
                                            handleCellChange(record.id, col.id, e.target.value)
                                          }
                                          className={`w-full bg-transparent outline-hidden font-medium text-neutral-800 dark:text-neutral-200 ${
                                            isWrapped ? 'whitespace-normal' : 'truncate'
                                          }`}
                                        />
                                      </div>

                                      {/* Notion's Signature OPEN button */}
                                      <button
                                        onClick={() => setActivePeekRecord(record)}
                                        className="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded bg-neutral-200/70 hover:bg-neutral-300 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-[10px] font-semibold text-neutral-700 dark:text-neutral-200 transition-opacity flex items-center gap-1 shrink-0"
                                      >
                                        <Maximize2 className="w-3 h-3" />
                                        <span>OPEN</span>
                                      </button>
                                    </div>
                                  </td>
                                );
                              }

                              // 2. Status Column
                              if (col.type === 'status') {
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80"
                                  >
                                    <select
                                      value={val || 'Not started'}
                                      onChange={(e) =>
                                        handleCellChange(record.id, col.id, e.target.value)
                                      }
                                      className={`px-2 py-0.5 rounded text-[11px] font-medium outline-hidden cursor-pointer border-none ${getStatusBadge(
                                        val || 'Not started'
                                      )}`}
                                    >
                                      <option value="Not started">Not started</option>
                                      <option value="In progress">In progress</option>
                                      <option value="Done">Done</option>
                                    </select>
                                  </td>
                                );
                              }

                              // 3. Select Column
                              if (col.type === 'select') {
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80"
                                  >
                                    <select
                                      value={val || 'Medium'}
                                      onChange={(e) =>
                                        handleCellChange(record.id, col.id, e.target.value)
                                      }
                                      className={`px-2 py-0.5 rounded text-[11px] font-medium outline-hidden cursor-pointer border-none ${getPriorityBadge(
                                        val || 'Medium'
                                      )}`}
                                    >
                                      <option value="Low">Low</option>
                                      <option value="Medium">Medium</option>
                                      <option value="High">High</option>
                                    </select>
                                  </td>
                                );
                              }

                              // 4. Multi-Select Tags Column
                              if (col.type === 'multi-select') {
                                const tags: string[] = Array.isArray(val) ? val : [];
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80"
                                  >
                                    <div className="flex flex-wrap gap-1">
                                      {tags.map((t, idx) => (
                                        <span
                                          key={idx}
                                          className="px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px] text-neutral-600 dark:text-neutral-400"
                                        >
                                          #{t}
                                        </span>
                                      ))}
                                    </div>
                                  </td>
                                );
                              }

                              // 5. Checkbox Column
                              if (col.type === 'checkbox') {
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80 text-center"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={!!val}
                                      onChange={(e) =>
                                        handleCellChange(record.id, col.id, e.target.checked)
                                      }
                                      className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                                    />
                                  </td>
                                );
                              }

                              // 6. Number Column
                              if (col.type === 'number') {
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80"
                                  >
                                    <input
                                      type="number"
                                      value={val || ''}
                                      onChange={(e) =>
                                        handleCellChange(record.id, col.id, e.target.value)
                                      }
                                      placeholder="Empty"
                                      className="w-full bg-transparent outline-hidden"
                                    />
                                  </td>
                                );
                              }

                              // 7. Date Column (calendar picker)
                              if (col.type === 'date') {
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80 text-neutral-500"
                                  >
                                    <DateValueCell
                                      property={makeCellProperty(col, val)}
                                      onUpdateProperty={handleCellEditorUpdate(record.id, col)}
                                    />
                                  </td>
                                );
                              }

                              // 8. Person Column (people picker)
                              if (col.type === 'person') {
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80"
                                  >
                                    <PersonValueCell
                                      property={makeCellProperty(col, val)}
                                      currentUserName={settings.name || 'Surya'}
                                      workspaceName={settings.name || 'SNI'}
                                      onUpdateProperty={handleCellEditorUpdate(record.id, col)}
                                    />
                                  </td>
                                );
                              }

                              // 9. Files & Media Column (upload / link)
                              if (col.type === 'files') {
                                return (
                                  <td
                                    key={col.id}
                                    className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80"
                                  >
                                    <FilesValueCell
                                      property={makeCellProperty(col, val)}
                                      onUpdateProperty={handleCellEditorUpdate(record.id, col)}
                                    />
                                  </td>
                                );
                              }

                              // Default Text Column
                              return (
                                <td
                                  key={col.id}
                                  className="py-1.5 px-3 border-r border-neutral-100 dark:border-neutral-800/80"
                                >
                                  <input
                                    type="text"
                                    value={val || ''}
                                    onChange={(e) =>
                                      handleCellChange(record.id, col.id, e.target.value)
                                    }
                                    placeholder="Empty"
                                    className={`w-full bg-transparent outline-hidden ${
                                      isWrapped ? 'whitespace-normal' : 'truncate'
                                    }`}
                                  />
                                </td>
                              );
                            })}

                            {/* Row Action Buttons: Duplicate & Delete */}
                            <td className="py-1.5 px-2 text-right">
                              <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  onClick={() => handleDuplicateRecord(record.id)}
                                  title="Duplicate Row"
                                  className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteRecord(record.id)}
                                  title="Delete Row"
                                  className="p-1 text-neutral-400 hover:text-red-500"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </React.Fragment>
                );
              })}
            </tbody>

            {/* Bottom Notion Calculate Footer Row */}
            <tfoot>
              <tr className="border-t border-neutral-200 dark:border-neutral-800 bg-[#fbfbfa]/60 dark:bg-[#1f1f1f] text-neutral-400 text-[11px]">
                <td className="py-1.5 px-2.5 border-r border-neutral-200/60 dark:border-neutral-800" />
                {visibleColumns.map((col) => {
                  const calcResult = getCalculationResult(col);
                  return (
                    <td
                      key={col.id}
                      className="group/calc py-1.5 px-3 border-r border-neutral-200/60 dark:border-neutral-800 relative cursor-pointer hover:bg-neutral-100/50 dark:hover:bg-neutral-800/50"
                      onClick={() => setActiveCalcMenu(activeCalcMenu === col.id ? null : col.id)}
                    >
                      <span className="font-mono text-neutral-500 dark:text-neutral-400 group-hover/calc:text-neutral-800 dark:group-hover/calc:text-neutral-200">
                        {calcResult || <span className="opacity-0 group-hover/calc:opacity-100">Calculate</span>}
                      </span>

                      {/* Calculation Menu Dropdown */}
                      {activeCalcMenu === col.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 bottom-full mb-1 w-48 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-1.5 z-50 text-xs text-neutral-800 dark:text-neutral-200"
                        >
                          <div className="font-semibold text-neutral-400 uppercase text-[10px] px-2 py-1">
                            Calculate Options
                          </div>
                          {[
                            { id: 'none', label: 'None' },
                            { id: 'count', label: 'Count all' },
                            { id: 'count_not_empty', label: 'Count values' },
                            { id: 'count_empty', label: 'Count empty' },
                            { id: 'percent_empty', label: 'Percent empty' },
                            { id: 'percent_not_empty', label: 'Percent not empty' },
                            { id: 'percent_checked', label: 'Percent checked' },
                            { id: 'sum', label: 'Sum' },
                            { id: 'avg', label: 'Average' },
                          ].map((item) => (
                            <button
                              key={item.id}
                              onClick={() => handleSetCalculation(col.id, item.id)}
                              className="w-full text-left px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded"
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                  );
                })}
                <td />
              </tr>
            </tfoot>
          </table>

          {/* Quick Row Add at Bottom */}
          <div
            onClick={() => handleAddRecord()}
            className="p-2.5 text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer flex items-center gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 border-t border-neutral-100 dark:border-neutral-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Page</span>
          </div>
        </div>
      )}

      {/* Floating Bulk Actions Toolbar when rows are selected */}
      {selectedRowIds.size > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-40 bg-[#252525] text-white px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3 text-xs border border-neutral-700 animate-in fade-in slide-in-from-bottom duration-150">
          <span className="font-semibold">{selectedRowIds.size} selected</span>

          <div className="w-[1px] h-4 bg-neutral-700" />

          <button
            onClick={() => handleBulkSetStatus('Done')}
            className="hover:text-emerald-400 flex items-center gap-1 transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Mark Done</span>
          </button>

          <button
            onClick={() => handleBulkSetStatus('In progress')}
            className="hover:text-blue-400 flex items-center gap-1 transition-colors"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Mark In Progress</span>
          </button>

          <button
            onClick={handleBulkDelete}
            className="hover:text-red-400 flex items-center gap-1 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <div className="w-[1px] h-4 bg-neutral-700" />

          <button
            onClick={() => setSelectedRowIds(new Set())}
            className="text-neutral-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. BOARD VIEW */}
      {activeView === 'board' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {['Not started', 'In progress', 'Done'].map((status) => {
            const columnRecs = filteredRecords.filter(
              (r) => (r.cells['col-status'] || 'Not started') === status
            );
            return (
              <div
                key={status}
                className="bg-neutral-50/80 dark:bg-[#202020] rounded-xl p-3 border border-neutral-200/80 dark:border-neutral-800 flex flex-col min-h-[380px]"
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-200/60 dark:border-neutral-800">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        status === 'Done'
                          ? 'bg-emerald-500'
                          : status === 'In progress'
                          ? 'bg-blue-500'
                          : 'bg-neutral-400'
                      }`}
                    />
                    <span className="font-semibold text-xs text-neutral-800 dark:text-neutral-200">
                      {status}
                    </span>
                    <span className="text-[10px] bg-neutral-200 dark:bg-neutral-700 px-1.5 py-0.2 rounded-full font-mono">
                      {columnRecs.length}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 flex-1">
                  {columnRecs.map((card) => (
                    <div
                      key={card.id}
                      onClick={() => setActivePeekRecord(card)}
                      className="group bg-white dark:bg-[#282828] border border-neutral-200/80 dark:border-neutral-750 p-3 rounded-lg shadow-2xs hover:shadow-md transition-all text-xs cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-medium text-neutral-800 dark:text-neutral-100 leading-snug">
                          {card.icon} {card.cells['col-title'] || 'Untitled'}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRecord(card.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-0.5 text-neutral-400 hover:text-red-500 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800/80 text-[10px]">
                        <span
                          className={`px-1.5 py-0.5 rounded font-medium ${getPriorityBadge(
                            card.cells['col-priority'] || 'Medium'
                          )}`}
                        >
                          {card.cells['col-priority'] || 'Medium'}
                        </span>

                        <div
                          className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {status !== 'Not started' && (
                            <button
                              title="Move left"
                              onClick={() =>
                                handleCellChange(
                                  card.id,
                                  'col-status',
                                  status === 'Done' ? 'In progress' : 'Not started'
                                )
                              }
                              className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-400 hover:text-neutral-700"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                          )}
                          {status !== 'Done' && (
                            <button
                              title="Move right"
                              onClick={() =>
                                handleCellChange(
                                  card.id,
                                  'col-status',
                                  status === 'Not started' ? 'In progress' : 'Done'
                                )
                              }
                              className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-400 hover:text-neutral-700"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. LIST VIEW */}
      {activeView === 'list' && (
        <div className="space-y-1.5 pt-1">
          {filteredRecords.map((row) => (
            <div
              key={row.id}
              onClick={() => setActivePeekRecord(row)}
              className="group flex items-center justify-between p-2.5 rounded-lg border border-neutral-200/80 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors text-xs cursor-pointer"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const currentStatus = row.cells['col-status'];
                    handleCellChange(
                      row.id,
                      'col-status',
                      currentStatus === 'Done' ? 'In progress' : 'Done'
                    );
                  }}
                  className="text-neutral-400 hover:text-emerald-500"
                >
                  {row.cells['col-status'] === 'Done' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Clock className="w-4 h-4" />
                  )}
                </button>
                <span
                  className={`font-medium truncate ${
                    row.cells['col-status'] === 'Done'
                      ? 'line-through text-neutral-400'
                      : 'text-neutral-800 dark:text-neutral-200'
                  }`}
                >
                  {row.icon} {row.cells['col-title']}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-medium ${getStatusBadge(
                    row.cells['col-status'] || 'Not started'
                  )}`}
                >
                  {row.cells['col-status'] || 'Not started'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-medium ${getPriorityBadge(
                    row.cells['col-priority'] || 'Medium'
                  )}`}
                >
                  {row.cells['col-priority'] || 'Medium'}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteRecord(row.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 text-neutral-400 hover:text-red-500 transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. GALLERY VIEW */}
      {activeView === 'gallery' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2">
          {filteredRecords.map((card) => (
            <div
              key={card.id}
              onClick={() => setActivePeekRecord(card)}
              className="group bg-white dark:bg-[#252525] border border-neutral-200/80 dark:border-neutral-800 rounded-xl overflow-hidden shadow-2xs hover:shadow-lg transition-all text-xs cursor-pointer"
            >
              <div className="h-32 bg-gradient-to-tr from-blue-100 to-indigo-100 dark:from-neutral-800 dark:to-neutral-700 flex items-center justify-center text-4xl">
                {card.icon || '📄'}
              </div>
              <div className="p-3">
                <h4 className="font-semibold text-sm text-neutral-800 dark:text-neutral-100 mb-2 truncate">
                  {card.cells['col-title']}
                </h4>
                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-neutral-100 dark:border-neutral-800">
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${getStatusBadge(
                      card.cells['col-status'] || 'Not started'
                    )}`}
                  >
                    {card.cells['col-status'] || 'Not started'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${getPriorityBadge(
                      card.cells['col-priority'] || 'Medium'
                    )}`}
                  >
                    {card.cells['col-priority'] || 'Medium'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Record Side-Peek Modal */}
      <RecordPageModal
        record={activePeekRecord}
        columns={columns}
        onClose={() => setActivePeekRecord(null)}
        onUpdateRecord={(updated) => {
          handleUpdateRecords(records.map((r) => (r.id === updated.id ? updated : r)));
          setActivePeekRecord(updated);
        }}
        onUpdateColumn={(colId, patch) => {
          handleUpdateColumns(
            columns.map((c) => (c.id === colId ? { ...c, ...patch } : c))
          );
        }}
      />
    </div>
  );
};
