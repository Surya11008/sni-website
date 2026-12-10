import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronRight,
  Flag,
  GripVertical,
  Info,
  MoreHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  OptionColorName,
  PageProperty,
  SelectOptionItem,
  StatusOptionItem,
} from '../../types/notion';

export const OPTION_COLOR_PALETTE: Array<{
  id: OptionColorName;
  label: string;
  pillClass: string;
  dotColor: string;
  swatchBg: string;
}> = [
  {
    id: 'default',
    label: 'Default',
    pillClass: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200',
    dotColor: '#8e8d8a',
    swatchBg: '#f1f1ef',
  },
  {
    id: 'gray',
    label: 'Gray',
    pillClass: 'bg-[#ebeced] text-[#555450] dark:bg-[#2f2f2f] dark:text-[#d4d4d4]',
    dotColor: '#787774',
    swatchBg: '#e5e5e3',
  },
  {
    id: 'brown',
    label: 'Brown',
    pillClass: 'bg-[#eee5df] text-[#6e4736] dark:bg-[#3a2e28] dark:text-[#d6a38d]',
    dotColor: '#9f6b53',
    swatchBg: '#ece0d9',
  },
  {
    id: 'orange',
    label: 'Orange',
    pillClass: 'bg-[#f6e3d3] text-[#9c5210] dark:bg-[#422e22] dark:text-[#f0a565]',
    dotColor: '#d9730d',
    swatchBg: '#f5dcc7',
  },
  {
    id: 'yellow',
    label: 'Yellow',
    pillClass: 'bg-[#fbf0d2] text-[#8f6415] dark:bg-[#403721] dark:text-[#f0c75e]',
    dotColor: '#cb912f',
    swatchBg: '#f7e9c1',
  },
  {
    id: 'green',
    label: 'Green',
    pillClass: 'bg-[#deece3] text-[#2c6648] dark:bg-[#24382d] dark:text-[#7ac79d]',
    dotColor: '#448361',
    swatchBg: '#d3e5db',
  },
  {
    id: 'blue',
    label: 'Blue',
    pillClass: 'bg-[#dcecf8] text-[#1f5f8b] dark:bg-[#1f3344] dark:text-[#7ec0ee]',
    dotColor: '#2383e2',
    swatchBg: '#d2e6f7',
  },
  {
    id: 'purple',
    label: 'Purple',
    pillClass: 'bg-[#ede4f5] text-[#6d4591] dark:bg-[#33293f] dark:text-[#be9ee6]',
    dotColor: '#9065b0',
    swatchBg: '#e6d8f2',
  },
  {
    id: 'pink',
    label: 'Pink',
    pillClass: 'bg-[#f6e0ec] text-[#9b356c] dark:bg-[#3e2634] dark:text-[#e68bbb]',
    dotColor: '#c14c8a',
    swatchBg: '#f3d6e5',
  },
  {
    id: 'red',
    label: 'Red',
    pillClass: 'bg-[#fae0de] text-[#a1302b] dark:bg-[#412627] dark:text-[#f08b85]',
    dotColor: '#d44c47',
    swatchBg: '#f7d5d3',
  },
];

const PICKER_AUTO_COLORS: OptionColorName[] = [
  'orange',
  'green',
  'blue',
  'purple',
  'yellow',
  'pink',
  'brown',
  'red',
];

export function getOptionColorMeta(color?: OptionColorName) {
  return (
    OPTION_COLOR_PALETTE.find((c) => c.id === color) || OPTION_COLOR_PALETTE[0]
  );
}

export function getNormalizedSelectOptions(
  prop: PageProperty
): SelectOptionItem[] {
  if (Array.isArray(prop.optionItems) && prop.optionItems.length > 0) {
    return prop.optionItems;
  }
  const rawNames = Array.isArray(prop.options) ? prop.options : [];
  return rawNames.map((name, idx) => ({
    id: `opt-${idx}-${name}`,
    name,
    color: PICKER_AUTO_COLORS[idx % PICKER_AUTO_COLORS.length],
  }));
}

export function sortSelectOptions(
  items: SelectOptionItem[],
  sortOrder?: 'manual' | 'alpha' | 'reverse_alpha'
): SelectOptionItem[] {
  if (sortOrder === 'alpha') {
    return [...items].sort((a, b) => a.name.localeCompare(b.name));
  }
  if (sortOrder === 'reverse_alpha') {
    return [...items].sort((a, b) => b.name.localeCompare(a.name));
  }
  return items;
}

export const DEFAULT_STATUS_OPTIONS: StatusOptionItem[] = [
  { id: 'status-todo', name: 'Not started', color: 'gray', group: 'todo', isDefault: true },
  { id: 'status-prog', name: 'In progress', color: 'blue', group: 'in_progress' },
  { id: 'status-done', name: 'Done', color: 'green', group: 'complete' },
];

export function getNormalizedStatusOptions(
  prop: PageProperty
): StatusOptionItem[] {
  if (Array.isArray(prop.statusOptions) && prop.statusOptions.length > 0) {
    return prop.statusOptions;
  }
  return DEFAULT_STATUS_OPTIONS;
}

export const STATUS_GROUPS: Array<{
  id: 'todo' | 'in_progress' | 'complete';
  label: string;
}> = [
  { id: 'todo', label: 'To-do' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'complete', label: 'Complete' },
];

interface OptionConfigMenuProps {
  name: string;
  color: OptionColorName;
  statusGroup?: 'todo' | 'in_progress' | 'complete';
  isDefaultStatus?: boolean;
  onRename: (nextName: string) => void;
  onChangeColor: (color: OptionColorName) => void;
  onDelete: () => void;
  onSetDefaultStatus?: () => void;
  onChangeStatusGroup?: (group: 'todo' | 'in_progress' | 'complete') => void;
}

export const OptionConfigMenu: React.FC<OptionConfigMenuProps> = ({
  name,
  color,
  statusGroup,
  isDefaultStatus,
  onRename,
  onChangeColor,
  onDelete,
  onSetDefaultStatus,
  onChangeStatusGroup,
}) => {
  const [draft, setDraft] = useState(name);
  const [groupOpen, setGroupOpen] = useState(false);

  return (
    <div className="relative w-[224px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-1.5 text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none">
      {/* Editable Option Name */}
      <div className="p-1 pb-1.5 relative flex items-center">
        <input
          type="text"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (e.target.value.trim()) onRename(e.target.value.trim());
          }}
          className="w-full pl-2.5 pr-7 py-1 text-[13px] rounded-md bg-white dark:bg-[#1e1e1e] border border-blue-500 ring-2 ring-blue-500/20 outline-hidden"
        />
        <Info className="w-3.5 h-3.5 text-neutral-400 absolute right-3 pointer-events-none" />
      </div>

      <button
        type="button"
        onClick={onDelete}
        className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 text-left cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Delete</span>
      </button>

      {onSetDefaultStatus && (
        <button
          type="button"
          onClick={onSetDefaultStatus}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Flag className="w-3.5 h-3.5 text-neutral-500" />
            <span>Set as default</span>
          </span>
          {isDefaultStatus && <Check className="w-3.5 h-3.5 text-blue-600" />}
        </button>
      )}

      {statusGroup && onChangeStatusGroup && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setGroupOpen(!groupOpen)}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Check className="w-3.5 h-3.5 text-neutral-500" />
              <span>Group</span>
            </span>
            <span className="flex items-center gap-1 text-xs text-neutral-400">
              <span>
                {STATUS_GROUPS.find((g) => g.id === statusGroup)?.label}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {groupOpen && (
            <div className="absolute left-full top-0 ml-1 w-40 rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-1 text-[13px] z-70">
              {STATUS_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    onChangeStatusGroup(g.id);
                    setGroupOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                >
                  <span>{g.label}</span>
                  {statusGroup === g.id && (
                    <Check className="w-3.5 h-3.5 text-blue-600" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="my-1.5 border-t border-neutral-100 dark:border-neutral-800" />
      <div className="px-2 pb-1 text-[11px] font-medium text-neutral-400">
        Colors
      </div>
      <div className="max-h-52 overflow-y-auto space-y-0.5">
        {OPTION_COLOR_PALETTE.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onChangeColor(c.id)}
            className="w-full flex items-center justify-between px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <span
                className="w-4 h-4 rounded-[4px] border border-neutral-300/80 dark:border-neutral-600 shrink-0"
                style={{ backgroundColor: c.swatchBg }}
              />
              <span>{c.label}</span>
            </span>
            {color === c.id && <Check className="w-3.5 h-3.5 text-blue-600" />}
          </button>
        ))}
      </div>
    </div>
  );
};

interface SelectValueCellProps {
  property: PageProperty;
  isMulti: boolean;
  onUpdateProperty: (updates: Partial<PageProperty>) => void;
}

export const SelectValueCell: React.FC<SelectValueCellProps> = ({
  property,
  isMulti,
  onUpdateProperty,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuOptId, setMenuOptId] = useState<string | null>(null);
  const [optMenuPos, setOptMenuPos] = useState<{ top: number; left: number }>({
    top: 120,
    left: 360,
  });
  const wrapRef = useRef<HTMLDivElement>(null);
  const optMenuPortalRef = useRef<HTMLDivElement>(null);

  const allOptions = useMemo(
    () =>
      sortSelectOptions(
        getNormalizedSelectOptions(property),
        property.sortOrder
      ),
    [property]
  );

  const selectedNames: string[] = isMulti
    ? Array.isArray(property.value)
      ? property.value
      : []
    : property.value
      ? [String(property.value)]
      : [];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        wrapRef.current &&
        !wrapRef.current.contains(target) &&
        !(optMenuPortalRef.current && optMenuPortalRef.current.contains(target))
      ) {
        setOpen(false);
        setMenuOptId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setMenuOptId(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allOptions;
    return allOptions.filter((o) => o.name.toLowerCase().includes(q));
  }, [allOptions, query]);

  const exactExists = allOptions.some(
    (o) => o.name.toLowerCase() === query.trim().toLowerCase()
  );
  const nextAutoColor =
    PICKER_AUTO_COLORS[allOptions.length % PICKER_AUTO_COLORS.length];

  const handleToggleOption = (optName: string) => {
    if (property.locked) return;
    if (isMulti) {
      const next = selectedNames.includes(optName)
        ? selectedNames.filter((n) => n !== optName)
        : [...selectedNames, optName];
      onUpdateProperty({ value: next });
    } else {
      onUpdateProperty({
        value: selectedNames[0] === optName ? '' : optName,
      });
      setOpen(false);
    }
  };

  const handleCreateAndSelect = (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed || property.locked) return;
    const newOpt: SelectOptionItem = {
      id: `opt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed,
      color: nextAutoColor,
    };
    const nextOptionItems = [...getNormalizedSelectOptions(property), newOpt];
    const nextOptions = nextOptionItems.map((o) => o.name);
    const nextValue = isMulti
      ? [...selectedNames.filter((n) => n !== trimmed), trimmed]
      : trimmed;
    onUpdateProperty({
      optionItems: nextOptionItems,
      options: nextOptions,
      value: nextValue,
    });
    setQuery('');
    if (!isMulti) setOpen(false);
  };

  const renderPill = (name: string, idx: number, removable: boolean) => {
    const matched = allOptions.find((o) => o.name === name);
    const meta = getOptionColorMeta(
      matched?.color || PICKER_AUTO_COLORS[idx % PICKER_AUTO_COLORS.length]
    );
    return (
      <span
        key={`${name}-${idx}`}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-xs font-medium ${meta.pillClass}`}
      >
        <span>{name}</span>
        {removable && !property.locked && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isMulti) {
                onUpdateProperty({
                  value: selectedNames.filter((_, i) => i !== idx),
                });
              } else {
                onUpdateProperty({ value: '' });
              }
            }}
            className="opacity-65 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </span>
    );
  };

  return (
    <div ref={wrapRef} className="relative">
      <div
        onClick={() => {
          if (!property.locked) setOpen(!open);
        }}
        className="flex items-center flex-wrap gap-1.5 min-h-[26px] px-1.5 py-0.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
      >
        {selectedNames.length > 0 ? (
          selectedNames.map((name, i) => renderPill(name, i, true))
        ) : (
          <span className="text-xs text-neutral-400 dark:text-neutral-500">
            Empty
          </span>
        )}
      </div>

      {open && (
        <div className="absolute left-0 top-0 z-50 w-[300px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl text-[13px] text-[#37352f] dark:text-[#ebebeb]">
          {/* Selected Pills + Inline Search Input */}
          <div className="px-2.5 py-2 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#1e1e1e] flex items-center flex-wrap gap-1.5 rounded-t-xl">
            {selectedNames.map((name, i) => renderPill(name, i, true))}
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim()) {
                  e.preventDefault();
                  const firstMatch = filtered[0];
                  if (exactExists && firstMatch) {
                    handleToggleOption(firstMatch.name);
                    setQuery('');
                  } else {
                    handleCreateAndSelect(query);
                  }
                }
              }}
              placeholder={
                selectedNames.length === 0 ? 'Search for an option...' : ''
              }
              className="flex-1 min-w-[90px] bg-transparent text-xs outline-hidden"
            />
          </div>

          <div className="p-1.5 max-h-60 overflow-y-auto">
            <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
              Select an option or create one
            </div>

            {filtered.map((opt) => {
              const meta = getOptionColorMeta(opt.color);
              const isSelected = selectedNames.includes(opt.name);
              const isOptMenu = menuOptId === opt.id;
              return (
                <div
                  key={opt.id}
                  className="group relative flex items-center justify-between px-1.5 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleOption(opt.name)}
                    className="flex-1 flex items-center gap-2 text-left cursor-pointer min-w-0"
                  >
                    <GripVertical className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span
                      className={`px-2 py-0.5 rounded-[5px] text-xs font-medium truncate ${meta.pillClass}`}
                    >
                      {opt.name}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-blue-600 ml-auto shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isOptMenu) {
                        setMenuOptId(null);
                      } else {
                        const rect = (
                          e.currentTarget as HTMLButtonElement
                        ).getBoundingClientRect();
                        const menuW = 224;
                        const estH = 340;
                        const left =
                          rect.right + 8 + menuW < window.innerWidth - 12
                            ? rect.right + 8
                            : Math.max(12, rect.left - menuW - 8);
                        const top = Math.min(
                          Math.max(12, rect.top - 12),
                          window.innerHeight - estH - 12
                        );
                        setOptMenuPos({ top, left });
                        setMenuOptId(opt.id);
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-400 cursor-pointer"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>

                  {isOptMenu &&
                    createPortal(
                      <div
                        ref={optMenuPortalRef}
                        style={{ top: optMenuPos.top, left: optMenuPos.left }}
                        className="fixed z-10000"
                      >
                        <OptionConfigMenu
                          name={opt.name}
                          color={opt.color}
                          onRename={(nextName) => {
                            const nextItems = getNormalizedSelectOptions(property).map(
                              (o) => (o.id === opt.id ? { ...o, name: nextName } : o)
                            );
                            const nextVal = isMulti
                              ? selectedNames.map((n) => (n === opt.name ? nextName : n))
                              : selectedNames[0] === opt.name
                                ? nextName
                                : property.value;
                            onUpdateProperty({
                              optionItems: nextItems,
                              options: nextItems.map((o) => o.name),
                              value: nextVal,
                            });
                          }}
                          onChangeColor={(nextColor) => {
                            const nextItems = getNormalizedSelectOptions(property).map(
                              (o) => (o.id === opt.id ? { ...o, color: nextColor } : o)
                            );
                            onUpdateProperty({
                              optionItems: nextItems,
                              options: nextItems.map((o) => o.name),
                            });
                          }}
                          onDelete={() => {
                            const nextItems = getNormalizedSelectOptions(property).filter(
                              (o) => o.id !== opt.id
                            );
                            const nextVal = isMulti
                              ? selectedNames.filter((n) => n !== opt.name)
                              : selectedNames[0] === opt.name
                                ? ''
                                : property.value;
                            onUpdateProperty({
                              optionItems: nextItems,
                              options: nextItems.map((o) => o.name),
                              value: nextVal,
                            });
                            setMenuOptId(null);
                          }}
                        />
                      </div>,
                      document.body
                    )}
                </div>
              );
            })}

            {query.trim() && !exactExists && (
              <button
                type="button"
                onClick={() => handleCreateAndSelect(query)}
                className="w-full flex items-center gap-2 px-2 py-1.5 mt-0.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span className="text-xs text-neutral-500">Create</span>
                <span
                  className={`px-2 py-0.5 rounded-[5px] text-xs font-medium ${
                    getOptionColorMeta(nextAutoColor).pillClass
                  }`}
                >
                  {query.trim()}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface StatusValueCellProps {
  property: PageProperty;
  onUpdateProperty: (updates: Partial<PageProperty>) => void;
}

export const StatusValueCell: React.FC<StatusValueCellProps> = ({
  property,
  onUpdateProperty,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const statusOptions = useMemo(
    () => getNormalizedStatusOptions(property),
    [property]
  );

  const defaultOpt =
    statusOptions.find((o) => o.isDefault) || statusOptions[0];
  const currentName = String(property.value || defaultOpt?.name || 'Not started');
  const currentOpt =
    statusOptions.find((o) => o.name === currentName) || defaultOpt;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (property.statusDisplayAs === 'checkbox') {
    const isComplete = currentOpt?.group === 'complete';
    const firstComplete =
      statusOptions.find((o) => o.group === 'complete')?.name || 'Done';
    const firstTodo =
      statusOptions.find((o) => o.group === 'todo')?.name || 'Not started';
    return (
      <button
        type="button"
        onClick={() => {
          if (!property.locked) {
            onUpdateProperty({ value: isComplete ? firstTodo : firstComplete });
          }
        }}
        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors cursor-pointer ${
          isComplete
            ? 'bg-[#2383e2] border-[#2383e2] text-white'
            : 'border-neutral-300 dark:border-neutral-600 hover:border-neutral-500'
        }`}
      >
        {isComplete && <Check className="w-3 h-3" />}
      </button>
    );
  }

  const meta = getOptionColorMeta(currentOpt?.color || 'gray');

  return (
    <div ref={wrapRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => {
          if (!property.locked) setOpen(!open);
        }}
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium cursor-pointer transition-opacity hover:opacity-85 ${meta.pillClass}`}
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: meta.dotColor }}
        />
        <span>{currentOpt?.name || currentName}</span>
      </button>

      {open && (
        <div className="absolute left-0 top-0 z-50 w-[260px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden text-[13px] text-[#37352f] dark:text-[#ebebeb]">
          <div className="px-3 py-2 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#1e1e1e] flex items-center">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${meta.pillClass}`}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: meta.dotColor }}
              />
              <span>{currentOpt?.name || currentName}</span>
            </span>
          </div>

          <div className="p-1.5 space-y-2 max-h-72 overflow-y-auto">
            {STATUS_GROUPS.map((grp, gIdx) => {
              const items = statusOptions.filter((o) => o.group === grp.id);
              if (items.length === 0) return null;
              return (
                <div key={grp.id}>
                  {gIdx > 0 && (
                    <div className="mb-1.5 border-t border-neutral-100 dark:border-neutral-800" />
                  )}
                  <div className="px-2 pb-1 text-[11px] font-medium text-neutral-400">
                    {grp.label}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((opt) => {
                      const optMeta = getOptionColorMeta(opt.color);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onUpdateProperty({ value: opt.name });
                            setOpen(false);
                          }}
                          className="w-full flex items-center justify-between px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                        >
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${optMeta.pillClass}`}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: optMeta.dotColor }}
                            />
                            <span>{opt.name}</span>
                          </span>
                          {currentOpt?.id === opt.id && (
                            <Check className="w-3.5 h-3.5 text-blue-600" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
