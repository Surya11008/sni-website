import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Plus, Search, X } from 'lucide-react';
import type {
  DatabaseColumn,
  DatabaseRecord,
  Page,
  PageProperty,
} from '../../types/notion';
import {
  evaluateFormula,
  formatFormulaResult,
  type FormulaEvaluation,
  type FormulaValue,
} from '../../utils/formulaEvaluator';
import { getFileItems, getPersonNames } from './PropertyValueEditors';
import {
  formatDatePropertyValue,
  normalizeDateValue,
} from './PagePropertyConfigModal';
import {
  DEFAULT_COLUMNS,
  DEFAULT_RECORDS,
} from '../Database/NotionDatabaseView';

/* ---------------- Shared helpers ---------------- */

export function getRelationIds(value: any): string[] {
  if (Array.isArray(value)) {
    return value
      .map((v) =>
        typeof v === 'string'
          ? v
          : v && typeof v === 'object'
            ? String(v.id || v.title || '')
            : ''
      )
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const str = typeof value === 'string' ? value.trim() : '';
  return str ? [str] : [];
}

export function getDatabaseRecords(page: Page | undefined): DatabaseRecord[] {
  if (!page) return [];
  return page.databaseRecords && page.databaseRecords.length > 0
    ? page.databaseRecords
    : DEFAULT_RECORDS;
}

export function getDatabaseColumns(page: Page | undefined): DatabaseColumn[] {
  if (!page) return [];
  return page.databaseColumns && page.databaseColumns.length > 0
    ? page.databaseColumns
    : DEFAULT_COLUMNS;
}

export function getRecordTitle(
  record: DatabaseRecord,
  columns: DatabaseColumn[]
): string {
  const titleCol = columns.find((c) => c.type === 'title') || columns[0];
  if (!titleCol) return 'Untitled';
  const val = record.cells[titleCol.id];
  return String(val || 'Untitled');
}

export interface PropertyResolutionContext {
  properties: PageProperty[];
  page: Page;
  pages: Page[];
  settingsName: string;
}

function dateValueToDate(value: any): Date | null {
  const normalized = normalizeDateValue(value);
  if (!normalized.start) return null;
  const datePart = normalized.start.slice(0, 10);
  const timePart = normalized.includeTime
    ? normalized.startTime || '09:00'
    : '00:00';
  const parsed = new Date(`${datePart}T${timePart}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function convertPropertyValue(
  prop: PageProperty,
  ctx: PropertyResolutionContext,
  visited: Set<string>
): FormulaValue {
  const value: any = prop.value;
  switch (prop.type) {
    case 'text':
    case 'email':
    case 'phone':
    case 'url':
    case 'id':
    case 'place':
    case 'select':
    case 'status':
    case 'priority':
      return value === undefined || value === null ? '' : String(value);
    case 'number': {
      const n = Number(value);
      return value === '' || value === undefined || value === null || Number.isNaN(n)
        ? null
        : n;
    }
    case 'checkbox':
      return !!value;
    case 'multi-select':
    case 'tags':
      return Array.isArray(value) ? value.map(String) : value ? [String(value)] : [];
    case 'date':
      return dateValueToDate(value);
    case 'person':
      return getPersonNames(value);
    case 'files':
      return getFileItems(value).map((i) => i.name);
    case 'created_time':
      return ctx.page.createdAt ? new Date(ctx.page.createdAt) : null;
    case 'last_edited_time':
      return ctx.page.updatedAt ? new Date(ctx.page.updatedAt) : null;
    case 'created_by':
    case 'last_edited_by':
      return ctx.settingsName;
    case 'formula': {
      if (visited.has(prop.id)) return null;
      const expression = prop.formulaConfig?.expression || '';
      if (!expression.trim()) return null;
      const nextVisited = new Set(visited);
      nextVisited.add(prop.id);
      const resolver = buildPropertyResolver(ctx, nextVisited);
      return evaluateFormula(expression, resolver).value;
    }
    case 'relation': {
      const cfg = prop.relationConfig;
      const targetPage = cfg?.databaseId
        ? ctx.pages.find((p) => p.id === cfg.databaseId)
        : undefined;
      if (!targetPage) return [];
      const columns = getDatabaseColumns(targetPage);
      const records = getDatabaseRecords(targetPage);
      const ids = new Set(getRelationIds(value));
      return records
        .filter((r) => ids.has(r.id))
        .map((r) => getRecordTitle(r, columns));
    }
    case 'rollup': {
      if (visited.has(prop.id)) return null;
      const nextVisited = new Set(visited);
      nextVisited.add(prop.id);
      return computeRollupValue(prop, ctx.properties, ctx.pages, nextVisited)
        .value;
    }
    default:
      if (Array.isArray(value)) return value.map(String);
      return value === undefined || value === null ? '' : String(value);
  }
}

export function buildPropertyResolver(
  ctx: PropertyResolutionContext,
  visited: Set<string> = new Set()
): (name: string) => FormulaValue {
  return (name: string) => {
    const exact = ctx.properties.find((p) => p.name === name);
    const prop =
      exact ||
      ctx.properties.find(
        (p) => p.name.toLowerCase() === name.trim().toLowerCase()
      );
    if (!prop) return null;
    return convertPropertyValue(prop, ctx, visited);
  };
}

export function evaluatePropertyFormula(
  property: PageProperty,
  ctx: PropertyResolutionContext
): FormulaEvaluation {
  const expression = property.formulaConfig?.expression || '';
  const resolver = buildPropertyResolver(
    ctx,
    new Set([property.id])
  );
  return evaluateFormula(expression, resolver);
}

/* ---------------- Rollup computation ---------------- */

function formatRollupCellValue(
  val: any,
  column: DatabaseColumn | undefined
): string {
  if (val === undefined || val === null || val === '') return '';
  if (!column) return Array.isArray(val) ? val.join(', ') : String(val);
  if (column.type === 'date') {
    return formatDatePropertyValue(val, column.dateConfig) || String(val);
  }
  if (column.type === 'person') return getPersonNames(val).join(', ');
  if (column.type === 'files')
    return getFileItems(val)
      .map((i) => i.name)
      .join(', ');
  if (column.type === 'checkbox') return val ? 'Yes' : 'No';
  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'object') {
    const normalized = normalizeDateValue(val);
    return normalized.start || String(val);
  }
  return String(val);
}

export function computeRollupValue(
  rollupProp: PageProperty,
  properties: PageProperty[],
  pages: Page[],
  _visited?: Set<string>
): { display: string; value: FormulaValue } {
  const cfg = rollupProp.rollupConfig;
  if (!cfg?.relationPropertyId) return { display: '', value: null };
  const relationProp = properties.find((p) => p.id === cfg.relationPropertyId);
  if (!relationProp) return { display: '', value: null };
  const databaseId = relationProp.relationConfig?.databaseId;
  const targetPage = databaseId
    ? pages.find((p) => p.id === databaseId)
    : undefined;
  if (!targetPage) return { display: '', value: null };

  const targetColumns = getDatabaseColumns(targetPage);
  const targetColumn = cfg.targetColumnId
    ? targetColumns.find((c) => c.id === cfg.targetColumnId)
    : undefined;
  const relatedIds = new Set(getRelationIds(relationProp.value));
  const relatedRecords = getDatabaseRecords(targetPage).filter((r) =>
    relatedIds.has(r.id)
  );
  const calculation = cfg.calculation || 'show_original';

  if (calculation === 'count_all') {
    return { display: String(relatedRecords.length), value: relatedRecords.length };
  }

  const rawValues = targetColumn
    ? relatedRecords.map((r) => r.cells[targetColumn.id])
    : [];
  const isCounted = (v: any) =>
    v !== undefined &&
    v !== null &&
    v !== '' &&
    !(Array.isArray(v) && v.length === 0);
  const filled = rawValues.filter(isCounted);
  const emptyCount = rawValues.length - filled.length;

  switch (calculation) {
    case 'show_original': {
      const texts = rawValues
        .map((v) => formatRollupCellValue(v, targetColumn))
        .filter(Boolean);
      return { display: texts.join(', '), value: texts };
    }
    case 'count_values':
      return { display: String(filled.length), value: filled.length };
    case 'count_unique': {
      const unique = new Set(
        filled.map((v) => formatRollupCellValue(v, targetColumn))
      );
      return { display: String(unique.size), value: unique.size };
    }
    case 'empty':
      return { display: String(emptyCount), value: emptyCount };
    case 'not_empty':
      return { display: String(filled.length), value: filled.length };
    case 'percent_empty': {
      const pct =
        rawValues.length === 0
          ? 0
          : Math.round((emptyCount / rawValues.length) * 100);
      return { display: `${pct}%`, value: pct };
    }
    case 'percent_not_empty': {
      const pct =
        rawValues.length === 0
          ? 0
          : Math.round((filled.length / rawValues.length) * 100);
      return { display: `${pct}%`, value: pct };
    }
    case 'sum':
    case 'average':
    case 'min':
    case 'max': {
      const nums = filled
        .map((v) => Number(v))
        .filter((n) => !Number.isNaN(n));
      if (nums.length === 0) return { display: '', value: null };
      let result: number;
      if (calculation === 'sum') result = nums.reduce((a, b) => a + b, 0);
      else if (calculation === 'average')
        result = nums.reduce((a, b) => a + b, 0) / nums.length;
      else if (calculation === 'min') result = Math.min(...nums);
      else result = Math.max(...nums);
      const rounded = Math.round(result * 100) / 100;
      return { display: String(rounded), value: rounded };
    }
    case 'checked': {
      const n = rawValues.filter(Boolean).length;
      return { display: String(n), value: n };
    }
    case 'unchecked': {
      const n = rawValues.filter((v) => !v).length;
      return { display: String(n), value: n };
    }
    case 'percent_checked': {
      const checked = rawValues.filter(Boolean).length;
      const pct =
        rawValues.length === 0
          ? 0
          : Math.round((checked / rawValues.length) * 100);
      return { display: `${pct}%`, value: pct };
    }
    case 'percent_unchecked': {
      const unchecked = rawValues.filter((v) => !v).length;
      const pct =
        rawValues.length === 0
          ? 0
          : Math.round((unchecked / rawValues.length) * 100);
      return { display: `${pct}%`, value: pct };
    }
    case 'earliest':
    case 'latest': {
      const dates = filled
        .map((v) => normalizeDateValue(v).start)
        .filter(Boolean)
        .sort();
      if (dates.length === 0) return { display: '', value: null };
      const picked =
        calculation === 'earliest' ? dates[0] : dates[dates.length - 1];
      const parsed = dateValueToDate(picked);
      return {
        display: formatRollupCellValue(picked, targetColumn),
        value: parsed,
      };
    }
    default:
      return { display: '', value: null };
  }
}

/* ---------------- Formula value cell ---------------- */

interface FormulaValueCellProps {
  property: PageProperty;
  ctx: PropertyResolutionContext;
  onOpenEditor: () => void;
}

export const FormulaValueCell: React.FC<FormulaValueCellProps> = ({
  property,
  ctx,
  onOpenEditor,
}) => {
  const expression = property.formulaConfig?.expression || '';
  const result = useMemo(
    () => evaluatePropertyFormula(property, ctx),
    [property, ctx]
  );
  const display = formatFormulaResult(result);

  return (
    <button
      type="button"
      onClick={onOpenEditor}
      title={result.error ? `Error: ${result.error}` : 'Edit formula'}
      className={`text-xs px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer max-w-full truncate ${
        display
          ? 'text-neutral-700 dark:text-neutral-200'
          : 'text-neutral-400 dark:text-neutral-500'
      }`}
    >
      {display || (expression ? '' : 'Empty')}
      {result.error && !display ? 'Error' : ''}
    </button>
  );
};

/* ---------------- Relation value cell ---------------- */

interface RelationValueCellProps {
  property: PageProperty;
  pages: Page[];
  onUpdateProperty: (updates: Partial<PageProperty>) => void;
  onCreateDatabase: () => string | null;
  onUpdatePage: (id: string, updates: Partial<Page>) => void;
}

export const RelationValueCell: React.FC<RelationValueCellProps> = ({
  property,
  pages,
  onUpdateProperty,
  onCreateDatabase,
  onUpdatePage,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  const cfg = property.relationConfig || {};
  const isSingle = (cfg.limit || 'no_limit') === '1_page';
  const selectedIds = getRelationIds(property.value);

  const targetPage = cfg.databaseId
    ? pages.find((p) => p.id === cfg.databaseId)
    : undefined;
  const targetColumns = useMemo(
    () => getDatabaseColumns(targetPage),
    [targetPage]
  );
  const targetRecords = useMemo(
    () => getDatabaseRecords(targetPage),
    [targetPage]
  );
  const databases = useMemo(
    () => pages.filter((p) => p.viewMode === 'board' && !p.isArchived),
    [pages]
  );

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

  const selectedRecords = useMemo(
    () =>
      selectedIds
        .map((id) => targetRecords.find((r) => r.id === id))
        .filter(Boolean) as DatabaseRecord[],
    [selectedIds, targetRecords]
  );

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return targetRecords;
    return targetRecords.filter((r) =>
      getRecordTitle(r, targetColumns).toLowerCase().includes(q)
    );
  }, [targetRecords, targetColumns, query]);

  const filteredDatabases = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return databases;
    return databases.filter((p) => p.title.toLowerCase().includes(q));
  }, [databases, query]);

  const handleToggleRecord = (recordId: string) => {
    if (property.locked) return;
    if (isSingle) {
      onUpdateProperty({
        value: selectedIds[0] === recordId ? [] : [recordId],
      });
      setOpen(false);
      return;
    }
    onUpdateProperty({
      value: selectedIds.includes(recordId)
        ? selectedIds.filter((id) => id !== recordId)
        : [...selectedIds, recordId],
    });
  };

  const handleSelectDatabase = (db: Page) => {
    onUpdateProperty({
      relationConfig: {
        ...cfg,
        databaseId: db.id,
        databaseName: db.title || 'Untitled database',
      },
    });
    setQuery('');
  };

  const handleCreateDatabase = () => {
    const newId = onCreateDatabase();
    if (!newId) return;
    onUpdateProperty({
      relationConfig: {
        ...cfg,
        databaseId: newId,
        databaseName: 'Untitled database',
      },
    });
    setQuery('');
  };

  const handleAddRecord = () => {
    if (!targetPage || property.locked) return;
    const titleCol = targetColumns.find((c) => c.type === 'title') || targetColumns[0];
    const newRecord: DatabaseRecord = {
      id: `rec-${Date.now()}`,
      icon: '📄',
      cells: titleCol ? { [titleCol.id]: 'New page' } : {},
    };
    onUpdatePage(targetPage.id, {
      databaseRecords: [...targetRecords, newRecord],
    });
    if (isSingle) {
      onUpdateProperty({ value: [newRecord.id] });
      setOpen(false);
    } else {
      onUpdateProperty({ value: [...selectedIds, newRecord.id] });
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <div
        onClick={() => {
          if (!property.locked) setOpen(!open);
        }}
        className="flex items-center flex-wrap gap-1.5 min-h-[26px] px-1.5 py-0.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
      >
        {selectedRecords.length > 0 ? (
          selectedRecords.map((record) => (
            <span
              key={record.id}
              className="group/relation inline-flex items-center gap-1.5 pl-1.5 pr-1 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-xs text-neutral-700 dark:text-neutral-200"
            >
              <span>{record.icon || '📄'}</span>
              <span>{getRecordTitle(record, targetColumns)}</span>
              {!property.locked && (
                <button
                  type="button"
                  aria-label="Remove relation"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateProperty({
                      value: selectedIds.filter((id) => id !== record.id),
                    });
                  }}
                  className="opacity-0 group-hover/relation:opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))
        ) : (
          <span className="text-xs text-neutral-400 dark:text-neutral-500">
            Empty
          </span>
        )}
      </div>

      {open && (
        <div className="absolute left-0 top-8 z-50 w-[340px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none overflow-hidden">
          <div className="px-2.5 pt-2.5 pb-1.5">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="w-full pl-7 pr-2 py-1.5 text-[13px] rounded-md bg-white dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          {!targetPage ? (
            <div className="max-h-72 overflow-y-auto px-1.5 pb-1.5">
              <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
                Existing data sources
              </div>
              {filteredDatabases.map((db) => (
                <button
                  key={db.id}
                  type="button"
                  onClick={() => handleSelectDatabase(db)}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-sm shrink-0">{db.icon || '📋'}</span>
                    <span className="truncate">
                      {db.title || 'Untitled database'}
                    </span>
                  </span>
                  <span className="text-[10px] text-neutral-400 shrink-0">
                    Database
                  </span>
                </button>
              ))}
              {filteredDatabases.length === 0 && (
                <div className="px-2 py-2 text-xs text-neutral-400">
                  No results
                </div>
              )}
              <button
                type="button"
                onClick={handleCreateDatabase}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer text-neutral-600 dark:text-neutral-300"
              >
                <Plus className="w-4 h-4" />
                <span>New database</span>
              </button>
            </div>
          ) : (
            <>
              <div className="px-3 pb-1.5 text-[11px] text-neutral-400">
                {isSingle
                  ? 'Select one page'
                  : 'Select as many pages as you like'}
              </div>
              <div className="max-h-64 overflow-y-auto px-1.5 pb-1.5">
                {filteredRecords.map((record) => {
                  const isSelected = selectedIds.includes(record.id);
                  return (
                    <button
                      key={record.id}
                      type="button"
                      onClick={() => handleToggleRecord(record.id)}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-sm shrink-0">
                          {record.icon || '📄'}
                        </span>
                        <span className="truncate">
                          {getRecordTitle(record, targetColumns)}
                        </span>
                      </span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
                {filteredRecords.length === 0 && (
                  <div className="px-2 py-2 text-xs text-neutral-400">
                    No results
                  </div>
                )}
              </div>
              <div className="border-t border-neutral-100 dark:border-neutral-800 p-1.5">
                <button
                  type="button"
                  onClick={handleAddRecord}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Plus className="w-4 h-4 text-neutral-500" />
                    <span>New record</span>
                  </span>
                  <span className="text-[10px] text-neutral-400">
                    in {targetPage.title || 'Untitled database'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProperty({
                      relationConfig: { ...cfg, databaseId: undefined, databaseName: undefined },
                      value: [],
                    })
                  }
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer text-neutral-500"
                >
                  <ChevronRight className="w-4 h-4 rotate-180" />
                  <span>Change data source</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

/* ---------------- Rollup value cell ---------------- */

interface RollupValueCellProps {
  property: PageProperty;
  properties: PageProperty[];
  pages: Page[];
}

export const RollupValueCell: React.FC<RollupValueCellProps> = ({
  property,
  properties,
  pages,
}) => {
  const { display } = useMemo(
    () => computeRollupValue(property, properties, pages),
    [property, properties, pages]
  );

  return (
    <span
      className={`text-xs px-1.5 py-0.5 inline-block max-w-full truncate ${
        display
          ? 'text-neutral-700 dark:text-neutral-200'
          : 'text-neutral-400 dark:text-neutral-500'
      }`}
      title={
        property.rollupConfig?.relationPropertyId
          ? undefined
          : 'Select a relation property in Edit property to use this rollup'
      }
    >
      {display || 'Empty'}
    </span>
  );
};
