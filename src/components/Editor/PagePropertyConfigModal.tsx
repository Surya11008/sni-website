import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUpRight,
  Bell,
  Calculator,
  Calendar,
  Check,
  CheckSquare,
  ChevronRight,
  CircleDot,
  Clock,
  Copy,
  Eye,
  GripVertical,
  Hash,
  Info,
  Link2,
  Lock,
  Play,
  Plus,
  Repeat,
  Search,
  Sigma,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  DateFormatType,
  DatePropertyConfig,
  DatePropertyValue,
  DateRemindType,
  DateTimeFormatType,
  NumberFormatType,
  NumberPropertyConfig,
  Page,
  PageProperty,
  PagePropertyType,
  PersonDefaultType,
  PersonLimitType,
  PersonNotificationsType,
  PersonPropertyConfig,
  PropertyAutofillConfig,
  PropertyBarColor,
  RelationLimitType,
  RelationPropertyConfig,
  RollupCalculationType,
  RollupPropertyConfig,
  SelectOptionItem,
  StatusOptionItem,
  UrlPropertyConfig,
} from '../../types/notion';
import {
  OptionConfigMenu,
  STATUS_GROUPS,
  getNormalizedSelectOptions,
  getNormalizedStatusOptions,
  getOptionColorMeta,
  sortSelectOptions,
} from './NotionPropertyOptions';

export const NUMBER_FORMAT_OPTIONS: Array<{
  id: NumberFormatType;
  label: string;
  symbol?: string;
}> = [
  { id: 'number', label: 'Number' },
  { id: 'commas', label: 'Number with separators' },
  { id: 'percent', label: 'Percent' },
  { id: 'USD', label: 'US Dollar (USD)', symbol: '$' },
  { id: 'INR', label: 'Rupee (INR)', symbol: '₹' },
  { id: 'EUR', label: 'Euro (EUR)', symbol: '€' },
  { id: 'GBP', label: 'Pound (GBP)', symbol: '£' },
  { id: 'JPY', label: 'Yen (JPY)', symbol: '¥' },
  { id: 'AUD', label: 'Australian dollar (AUD)', symbol: 'A$' },
  { id: 'CAD', label: 'Canadian dollar (CAD)', symbol: 'C$' },
  { id: 'SGD', label: 'Singapore dollar (SGD)', symbol: 'S$' },
  { id: 'KRW', label: 'Won (KRW)', symbol: '₩' },
  { id: 'CNY', label: 'Yuan (CNY)', symbol: '¥' },
  { id: 'AED', label: 'Dirham (AED)', symbol: 'AED ' },
  { id: 'BTC', label: 'Bitcoin (BTC)', symbol: '₿' },
];

export const BAR_COLOR_STYLES: Record<
  PropertyBarColor,
  { label: string; stroke: string; fillClass: string; swatch: string }
> = {
  green: { label: 'Green', stroke: '#448361', fillClass: 'bg-[#448361]', swatch: '#d3e5db' },
  blue: { label: 'Blue', stroke: '#2383e2', fillClass: 'bg-[#2383e2]', swatch: '#d3e5f8' },
  red: { label: 'Red', stroke: '#d44c47', fillClass: 'bg-[#d44c47]', swatch: '#f9d7d6' },
  orange: { label: 'Orange', stroke: '#d9730d', fillClass: 'bg-[#d9730d]', swatch: '#f9e0c7' },
  yellow: { label: 'Yellow', stroke: '#cb912f', fillClass: 'bg-[#cb912f]', swatch: '#f7eac4' },
  purple: { label: 'Purple', stroke: '#9065b0', fillClass: 'bg-[#9065b0]', swatch: '#e5d8f0' },
  pink: { label: 'Pink', stroke: '#c14c8a', fillClass: 'bg-[#c14c8a]', swatch: '#f5d4e5' },
  gray: { label: 'Gray', stroke: '#787774', fillClass: 'bg-[#787774]', swatch: '#e3e2df' },
};

export const AUTOFILL_LANGUAGES = [
  'English',
  'Telugu',
  'Hindi',
  'Korean',
  'Chinese, Simplified',
  'Chinese, Traditional',
  'Japanese',
  'Spanish',
  'Russian',
  'French',
  'Portuguese',
  'German',
  'Italian',
  'Dutch',
];

export function formatNumberPropertyValue(
  rawValue: any,
  config?: NumberPropertyConfig
): string {
  if (rawValue === '' || rawValue === null || rawValue === undefined) return '';
  const num = Number(rawValue);
  if (Number.isNaN(num)) return String(rawValue);

  const fmt = config?.format || 'number';
  const dec = config?.decimals;
  const decCount = typeof dec === 'number' ? dec : undefined;

  if (fmt === 'percent') {
    const fixed = decCount !== undefined ? num.toFixed(decCount) : String(num);
    return `${fixed}%`;
  }

  const formattedNum =
    fmt === 'number' && decCount === undefined
      ? String(num)
      : num.toLocaleString(undefined, {
          useGrouping: fmt !== 'number',
          minimumFractionDigits: decCount,
          maximumFractionDigits: decCount !== undefined ? decCount : 6,
        });

  const opt = NUMBER_FORMAT_OPTIONS.find((o) => o.id === fmt);
  if (opt?.symbol) {
    return `${opt.symbol}${formattedNum}`;
  }
  return formattedNum;
}

export const DATE_FORMAT_OPTIONS: Array<{ id: DateFormatType; label: string }> = [
  { id: 'full', label: 'Full date' },
  { id: 'short', label: 'Short date' },
  { id: 'mdy', label: 'Month/Day/Year' },
  { id: 'dmy', label: 'Day/Month/Year' },
  { id: 'ymd', label: 'Year/Month/Day' },
  { id: 'relative', label: 'Relative' },
];

export const DATE_TIME_FORMAT_OPTIONS: Array<{
  id: DateTimeFormatType;
  label: string;
}> = [
  { id: 'hidden', label: 'Hidden' },
  { id: '12h', label: '12 hour' },
  { id: '24h', label: '24 hour' },
];

export const DATE_REMIND_OPTIONS: Array<{ id: DateRemindType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'on_day', label: 'On day of event' },
  { id: '1_day_before', label: '1 day before' },
  { id: '2_days_before', label: '2 days before' },
  { id: '1_week_before', label: '1 week before' },
];

export const PERSON_LIMIT_OPTIONS: Array<{ id: PersonLimitType; label: string }> = [
  { id: '1_person', label: '1 person' },
  { id: 'no_limit', label: 'No limit' },
];

export const PERSON_DEFAULT_OPTIONS: Array<{
  id: PersonDefaultType;
  label: string;
}> = [
  { id: 'none', label: 'No default' },
  { id: 'created_by', label: 'Created by' },
];

export const PERSON_NOTIFICATION_OPTIONS: Array<{
  id: PersonNotificationsType;
  label: string;
}> = [
  { id: 'individuals_groups', label: 'Individuals & groups' },
  { id: 'individuals_only', label: 'Individuals only' },
  { id: 'none', label: 'None' },
];

export const RELATION_LIMIT_OPTIONS: Array<{
  id: RelationLimitType;
  label: string;
}> = [
  { id: '1_page', label: '1 page' },
  { id: 'no_limit', label: 'No limit' },
];

export const ROLLUP_CALCULATION_OPTIONS: Array<{
  id: RollupCalculationType;
  label: string;
}> = [
  { id: 'show_original', label: 'Show original' },
  { id: 'count_all', label: 'Count all' },
  { id: 'count_values', label: 'Count values' },
  { id: 'count_unique', label: 'Count unique' },
  { id: 'empty', label: 'Empty' },
  { id: 'not_empty', label: 'Not empty' },
  { id: 'percent_empty', label: 'Percent empty' },
  { id: 'percent_not_empty', label: 'Percent not empty' },
  { id: 'sum', label: 'Sum' },
  { id: 'average', label: 'Average' },
  { id: 'min', label: 'Min' },
  { id: 'max', label: 'Max' },
  { id: 'checked', label: 'Checked' },
  { id: 'unchecked', label: 'Unchecked' },
  { id: 'percent_checked', label: 'Percent checked' },
  { id: 'percent_unchecked', label: 'Percent unchecked' },
  { id: 'earliest', label: 'Earliest date' },
  { id: 'latest', label: 'Latest date' },
];

export const DEFAULT_DATE_CONFIG: DatePropertyConfig = {
  format: 'full',
  timeFormat: '12h',
  notifications: 'none',
};

export const DEFAULT_PERSON_CONFIG: PersonPropertyConfig = {
  limit: 'no_limit',
  defaultValue: 'none',
  notifications: 'individuals_only',
};

export function getLocalTimezoneLabel(): string {
  const offset = -new Date().getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `GMT${sign}${hh}:${mm}`;
}

export function parseDateParts(raw: string): { date: string; time?: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { date: '' };
  if (trimmed.includes('T')) {
    const [d, t] = trimmed.split('T');
    return { date: d, time: t?.slice(0, 5) };
  }
  return { date: trimmed };
}

export function normalizeDateValue(value: any): DatePropertyValue {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return {
      start: String(value.start || ''),
      end: value.end ? String(value.end) : undefined,
      includeTime: !!value.includeTime,
      startTime: value.startTime,
      endTime: value.endTime,
      remind: value.remind,
    };
  }
  const str = typeof value === 'string' ? value : '';
  const { date, time } = parseDateParts(str);
  return {
    start: date,
    includeTime: !!time,
    startTime: time,
  };
}

export function formatTimeOfDay(
  hhmm: string | undefined,
  timeFormat: DateTimeFormatType = '12h'
): string {
  if (!hhmm) return '';
  const [hRaw, mRaw] = hhmm.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw || 0);
  if (Number.isNaN(h)) return hhmm;
  if (timeFormat === '24h') {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, '0')} ${suffix}` : `${h12}:00 ${suffix}`;
}

export function parseTimeInput(text: string): string | undefined {
  const trimmed = text.trim().toUpperCase().replace(/\s+/g, ' ');
  const match12 = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (match12) {
    let h = Number(match12[1]) % 12;
    if (match12[3] === 'PM') h += 12;
    const m = Number(match12[2] || 0);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = Number(match24[1]);
    const m = Number(match24[2]);
    if (h <= 23 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }
  return undefined;
}

function getRelativeDateLabel(dateStr: string): string {
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return dateStr;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) return `in ${diffDays} days`;
  if (diffDays < -1 && diffDays > -7) return `${Math.abs(diffDays)} days ago`;
  if (diffDays >= 7 && diffDays < 30) {
    const weeks = Math.round(diffDays / 7);
    return weeks === 1 ? 'in 1 week' : `in ${weeks} weeks`;
  }
  if (diffDays <= -7 && diffDays > -30) {
    const weeks = Math.round(Math.abs(diffDays) / 7);
    return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
  }
  return target.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDatePart(
  dateStr: string,
  format: DateFormatType = 'full'
): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  switch (format) {
    case 'short':
      return d.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    case 'mdy':
      return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
    case 'dmy':
      return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    case 'ymd':
      return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
    case 'relative':
      return getRelativeDateLabel(dateStr);
    case 'full':
    default:
      return d.toLocaleDateString([], {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
  }
}

export function formatDatePropertyValue(
  value: any,
  config?: DatePropertyConfig
): string {
  const normalized = normalizeDateValue(value);
  if (!normalized.start) return '';
  const format = config?.format || 'full';
  const timeFormat = config?.timeFormat || '12h';
  const showTime = normalized.includeTime && timeFormat !== 'hidden';
  let text = formatDatePart(normalized.start, format);
  if (normalized.end && normalized.end !== normalized.start) {
    text += ` — ${formatDatePart(normalized.end, format)}`;
  }
  if (showTime) {
    const startTime = formatTimeOfDay(normalized.startTime || '09:00', timeFormat);
    if (normalized.end && normalized.end !== normalized.start) {
      const endTime = formatTimeOfDay(normalized.endTime || '09:00', timeFormat);
      text += ` ${startTime} — ${endTime}`;
    } else {
      text += ` ${startTime}`;
    }
  }
  return text;
}

export function extractPagePlainText(page: Page): string {
  const lines: string[] = [];
  if (page.title && page.title !== 'Untitled') {
    lines.push(page.title);
  }
  const walkBlocks = (list: any[]) => {
    for (const b of list) {
      if (Array.isArray(b?.content)) {
        const text = b.content
          .map((item: any) => item?.text || item?.props?.url || '')
          .join('')
          .trim();
        if (text) lines.push(text);
      }
      if (Array.isArray(b?.children) && b.children.length > 0) {
        walkBlocks(b.children);
      }
    }
  };
  if (Array.isArray(page.contentJson) && page.contentJson.length > 0) {
    walkBlocks(page.contentJson);
  } else if (Array.isArray(page.blocks)) {
    for (const b of page.blocks) {
      if (b.content?.trim()) lines.push(b.content.trim());
    }
  }
  return lines.join('\n');
}

export function generateLocalAutofill(
  page: Page,
  config: PropertyAutofillConfig
): string {
  const source = extractPagePlainText(page);
  const rawLines = source
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0) {
    return `${page.title || 'Untitled page'} (no body content yet)`;
  }

  if (config.mode === 'translate') {
    const lang = config.language || 'English';
    const snippet = rawLines.slice(0, 3).join(' · ');
    return `[${lang}] ${snippet.slice(0, 220)}${snippet.length > 220 ? '...' : ''}`;
  }

  const style = config.style || 'paragraph';
  if (style === 'one_liner') {
    const first = rawLines[0];
    return first.length > 120 ? `${first.slice(0, 117)}...` : first;
  }
  if (style === 'bullets') {
    return rawLines
      .slice(0, 5)
      .map((l) => `• ${l.length > 90 ? `${l.slice(0, 87)}...` : l}`)
      .join(' ');
  }
  const joined = rawLines.slice(0, 4).join(' ');
  return joined.length > 240 ? `${joined.slice(0, 237)}...` : joined;
}

interface PropertyEditPopoverProps {
  property: PageProperty;
  typeItems: Array<{ type: PagePropertyType; label: string; icon: React.FC<{ className?: string }> }>;
  onUpdate: (updates: Partial<PageProperty>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onOpenAutofill: () => void;
  onClose: () => void;
  onEditFormula?: () => void;
  relationDatabases?: Array<{
    id: string;
    name: string;
    icon?: string;
    isCurrent?: boolean;
  }>;
  rollupRelationOptions?: PageProperty[];
  rollupTargetOptions?: Array<{ id: string; name: string; type: string }>;
}

export const PropertyEditPopover: React.FC<PropertyEditPopoverProps> = ({
  property,
  typeItems,
  onUpdate,
  onDuplicate,
  onDelete,
  onOpenAutofill,
  onClose,
  onEditFormula,
  relationDatabases,
  rollupRelationOptions,
  rollupTargetOptions,
}) => {
  const [nameDraft, setNameDraft] = useState(property.name);
  const [subView, setSubView] = useState<
    | 'none'
    | 'type'
    | 'format'
    | 'decimals'
    | 'color'
    | 'sort'
    | 'displayAs'
    | 'optionEdit'
    | 'statusEdit'
    | 'dateFormat'
    | 'timeFormat'
    | 'dateRemind'
    | 'personLimit'
    | 'personDefault'
    | 'personNotifications'
    | 'relatedTo'
    | 'relationLimit'
    | 'rollupRelation'
    | 'rollupTarget'
    | 'rollupCalc'
  >('none');
  const [relatedToSearch, setRelatedToSearch] = useState('');
  const [formatSearch, setFormatSearch] = useState('');
  const [addingSelectOption, setAddingSelectOption] = useState(false);
  const [newOptionInput, setNewOptionInput] = useState('');
  const [addingStatusGroup, setAddingStatusGroup] = useState<
    'todo' | 'in_progress' | 'complete' | null
  >(null);
  const [newStatusInput, setNewStatusInput] = useState('');
  const [editingOptId, setEditingOptId] = useState<string | null>(null);

  const numCfg = property.numberConfig || {
    format: 'number',
    decimals: 'default',
    showAs: 'number',
    color: 'green',
    divideBy: 100,
    showNumber: true,
  };

  const activeTypeDef =
    typeItems.find((t) => t.type === property.type) || typeItems[0];
  const ActiveIcon = activeTypeDef.icon;

  const filteredFormats = useMemo(() => {
    const q = formatSearch.trim().toLowerCase();
    if (!q) return NUMBER_FORMAT_OPTIONS;
    return NUMBER_FORMAT_OPTIONS.filter(
      (f) => f.label.toLowerCase().includes(q) || f.id.toLowerCase().includes(q)
    );
  }, [formatSearch]);

  const updateNumCfg = (patch: Partial<NumberPropertyConfig>) => {
    onUpdate({
      numberConfig: {
        ...numCfg,
        ...patch,
      },
    });
  };

  const dateCfg: DatePropertyConfig = property.dateConfig || DEFAULT_DATE_CONFIG;
  const personCfg: PersonPropertyConfig =
    property.personConfig || DEFAULT_PERSON_CONFIG;

  const updateDateCfg = (patch: Partial<DatePropertyConfig>) => {
    onUpdate({ dateConfig: { ...dateCfg, ...patch } });
  };

  const updatePersonCfg = (patch: Partial<PersonPropertyConfig>) => {
    onUpdate({ personConfig: { ...personCfg, ...patch } });
  };

  const urlCfg: UrlPropertyConfig = property.urlConfig || {};
  const relationCfg: RelationPropertyConfig = property.relationConfig || {};
  const rollupCfg: RollupPropertyConfig = property.rollupConfig || {};

  const updateRelationCfg = (patch: Partial<RelationPropertyConfig>) => {
    onUpdate({ relationConfig: { ...relationCfg, ...patch } });
  };

  const updateRollupCfg = (patch: Partial<RollupPropertyConfig>) => {
    onUpdate({ rollupConfig: { ...rollupCfg, ...patch } });
  };

  const currentFormatLabel =
    NUMBER_FORMAT_OPTIONS.find((f) => f.id === (numCfg.format || 'number'))
      ?.label || 'Number';
  const currentBarColor = BAR_COLOR_STYLES[numCfg.color || 'green'];

  return (
    <div className="relative flex items-start">
      <div className="w-[272px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-2 text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none">
        {/* Top Icon + Rename Input */}
        <div className="flex items-center gap-1.5 mb-2">
          <span className="w-7 h-7 rounded-md border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-500 shrink-0">
            <ActiveIcon className="w-3.5 h-3.5" />
          </span>
          <div className="relative flex-1 flex items-center">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => {
                setNameDraft(e.target.value);
                if (e.target.value.trim()) {
                  onUpdate({ name: e.target.value.trim() });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') onClose();
              }}
              className="w-full pl-2.5 pr-7 py-1 text-[13px] rounded-md bg-white dark:bg-[#1e1e1e] border border-blue-500 ring-2 ring-blue-500/20 outline-hidden"
            />
            <Info className="w-3.5 h-3.5 text-neutral-400 absolute right-2 pointer-events-none" />
          </div>
        </div>

        {/* Core Menu Rows */}
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => setSubView(subView === 'type' ? 'none' : 'type')}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <span className="flex items-center gap-2.5">
              <Repeat className="w-4 h-4 text-neutral-500" />
              <span>Type</span>
            </span>
            <span className="flex items-center gap-1 text-xs text-neutral-400">
              <span>{activeTypeDef.label}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onUpdate({ locked: !property.locked })}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <span className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-neutral-500" />
              <span>Property access</span>
            </span>
            <span className="text-[11px] text-neutral-400">
              {property.locked ? 'Locked' : 'Editable'}
            </span>
          </button>

          {/* Date-specific settings matching Notion Date property menu */}
          {(property.type === 'date' ||
            property.type === 'created_time' ||
            property.type === 'last_edited_time') && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'dateFormat' ? 'none' : 'dateFormat')
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-neutral-500" />
                  <span>Date format</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {
                      DATE_FORMAT_OPTIONS.find(
                        (o) => o.id === (dateCfg.format || 'full')
                      )?.label
                    }
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'timeFormat' ? 'none' : 'timeFormat')
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-neutral-500" />
                  <span>Time format</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {
                      DATE_TIME_FORMAT_OPTIONS.find(
                        (o) => o.id === (dateCfg.timeFormat || '12h')
                      )?.label
                    }
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              {property.type === 'date' && (
                <button
                  type="button"
                  onClick={() =>
                    setSubView(subView === 'dateRemind' ? 'none' : 'dateRemind')
                  }
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-neutral-500" />
                    <span>Notifications</span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-neutral-400">
                    <span>
                      {
                        DATE_REMIND_OPTIONS.find(
                          (o) => o.id === (dateCfg.notifications || 'none')
                        )?.label
                      }
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              )}
            </>
          )}

          {/* Person-specific settings matching Notion Person property menu */}
          {property.type === 'person' && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'personLimit' ? 'none' : 'personLimit')
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <Hash className="w-4 h-4 text-neutral-500" />
                  <span>Limit</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {
                      PERSON_LIMIT_OPTIONS.find(
                        (o) => o.id === (personCfg.limit || 'no_limit')
                      )?.label
                    }
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSubView(
                    subView === 'personDefault' ? 'none' : 'personDefault'
                  )
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <User className="w-4 h-4 text-neutral-500" />
                  <span>Default</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {
                      PERSON_DEFAULT_OPTIONS.find(
                        (o) => o.id === (personCfg.defaultValue || 'none')
                      )?.label
                    }
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSubView(
                    subView === 'personNotifications'
                      ? 'none'
                      : 'personNotifications'
                  )
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-neutral-500" />
                  <span>Notifications</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {
                      PERSON_NOTIFICATION_OPTIONS.find(
                        (o) =>
                          o.id === (personCfg.notifications || 'individuals_only')
                      )?.label
                    }
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </>
          )}

          {/* URL-specific setting matching Notion URL property menu */}
          {property.type === 'url' && (
            <div className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <span className="flex items-center gap-2.5">
                <Link2 className="w-4 h-4 text-neutral-500" />
                <span>Show full URL</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdate({
                    urlConfig: {
                      ...urlCfg,
                      showFullUrl: !(urlCfg.showFullUrl ?? true),
                    },
                  })
                }
                className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                  (urlCfg.showFullUrl ?? true)
                    ? 'bg-blue-600 justify-end'
                    : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
              </button>
            </div>
          )}

          {/* Formula-specific setting matching Notion Formula property menu */}
          {property.type === 'formula' && (
            <button
              type="button"
              onClick={() => onEditFormula?.()}
              className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <span className="flex items-center gap-2.5">
                <Sigma className="w-4 h-4 text-neutral-500" />
                <span>Edit formula</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
            </button>
          )}

          {/* Relation-specific settings matching Notion Relation menu */}
          {property.type === 'relation' && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'relatedTo' ? 'none' : 'relatedTo')
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <ArrowUpRight className="w-4 h-4 text-neutral-500" />
                  <span>Related to</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span className="max-w-[110px] truncate">
                    {relationCfg.databaseName || 'Select'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSubView(
                    subView === 'relationLimit' ? 'none' : 'relationLimit'
                  )
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <Hash className="w-4 h-4 text-neutral-500" />
                  <span>Limit</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {
                      RELATION_LIMIT_OPTIONS.find(
                        (o) => o.id === (relationCfg.limit || 'no_limit')
                      )?.label
                    }
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <div className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800">
                <span className="flex items-center gap-2.5">
                  <Plus className="w-4 h-4 text-neutral-500" />
                  <span>Add related property</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateRelationCfg({
                      addRelatedProperty: !relationCfg.addRelatedProperty,
                    })
                  }
                  className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                    relationCfg.addRelatedProperty
                      ? 'bg-blue-600 justify-end'
                      : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                </button>
              </div>
            </>
          )}

          {/* Rollup-specific settings matching Notion Rollup menu */}
          {property.type === 'rollup' && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSubView(
                    subView === 'rollupRelation' ? 'none' : 'rollupRelation'
                  )
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <ArrowUpRight className="w-4 h-4 text-neutral-500" />
                  <span>Relation</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span className="max-w-[110px] truncate">
                    {(rollupRelationOptions || []).find(
                      (p) => p.id === rollupCfg.relationPropertyId
                    )?.name || 'Select'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'rollupTarget' ? 'none' : 'rollupTarget')
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <Search className="w-4 h-4 text-neutral-500" />
                  <span>Show property</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span className="max-w-[110px] truncate">
                    {(rollupTargetOptions || []).find(
                      (c) => c.id === rollupCfg.targetColumnId
                    )?.name || 'Select'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'rollupCalc' ? 'none' : 'rollupCalc')
                }
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <span className="flex items-center gap-2.5">
                  <Calculator className="w-4 h-4 text-neutral-500" />
                  <span>Calculate</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {
                      ROLLUP_CALCULATION_OPTIONS.find(
                        (o) => o.id === (rollupCfg.calculation || 'show_original')
                      )?.label
                    }
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </>
          )}

          {(property.type === 'text' ||
            property.type === 'select' ||
            property.type === 'multi-select' ||
            property.autofill) && (
            <button
              type="button"
              onClick={onOpenAutofill}
              className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <span className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-neutral-500" />
                <span>AI Autofill</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
            </button>
          )}

          {(property.type === 'select' ||
            property.type === 'multi-select' ||
            property.type === 'priority' ||
            property.type === 'tags') && (
            <button
              type="button"
              onClick={() => setSubView(subView === 'sort' ? 'none' : 'sort')}
              className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <span className="flex items-center gap-2.5">
                <ArrowUpDown className="w-4 h-4 text-neutral-500" />
                <span>Sort</span>
              </span>
              <span className="flex items-center gap-1 text-xs text-neutral-400">
                <span>
                  {property.sortOrder === 'alpha'
                    ? 'Alphabetical'
                    : property.sortOrder === 'reverse_alpha'
                      ? 'Reverse alphabetical'
                      : 'Manual'}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>
          )}
        </div>

        {/* Number-specific configuration matching screenshots 10-15 */}
        {property.type === 'number' && (
          <div className="mt-1.5 pt-1.5 border-t border-neutral-100 dark:border-neutral-800 space-y-1">
            <button
              type="button"
              onClick={() => setSubView(subView === 'format' ? 'none' : 'format')}
              className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <span>Number format</span>
              <span className="flex items-center gap-1 text-xs text-neutral-400 truncate max-w-[110px]">
                <span className="truncate">{currentFormatLabel}</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubView(subView === 'decimals' ? 'none' : 'decimals')}
              className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <span>Decimal places</span>
              <span className="flex items-center gap-1 text-xs text-neutral-400">
                <span>
                  {numCfg.decimals === undefined || numCfg.decimals === 'default'
                    ? 'Default'
                    : numCfg.decimals}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <div className="pt-1.5 border-t border-neutral-100 dark:border-neutral-800 px-1">
              <div className="text-[11px] font-medium text-neutral-400 mb-1.5 px-1">
                Show as
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['number', 'bar', 'ring'] as const).map((mode) => {
                  const selected = (numCfg.showAs || 'number') === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateNumCfg({ showAs: mode })}
                      className={`py-2 px-1 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        selected
                          ? 'border-blue-500 ring-1 ring-blue-500/30 text-blue-600 dark:text-blue-400 bg-blue-50/40 dark:bg-blue-950/20'
                          : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-500'
                      }`}
                    >
                      {mode === 'number' ? (
                        <span className="text-sm font-bold leading-none">42</span>
                      ) : mode === 'bar' ? (
                        <span className="w-8 h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                          <span
                            className={`block h-full w-1/2 rounded-full ${
                              selected ? 'bg-blue-500' : 'bg-neutral-500'
                            }`}
                          />
                        </span>
                      ) : (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 -rotate-90">
                          <circle
                            cx="12"
                            cy="12"
                            r="8"
                            fill="none"
                            stroke="currentColor"
                            strokeOpacity="0.22"
                            strokeWidth="3"
                          />
                          <circle
                            cx="12"
                            cy="12"
                            r="8"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeDasharray="50.26"
                            strokeDashoffset="24"
                            strokeLinecap="round"
                          />
                        </svg>
                      )}
                      <span className="text-[11px] capitalize font-medium">
                        {mode}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bar / Ring Color, Divide by, Show number */}
              {(numCfg.showAs === 'bar' || numCfg.showAs === 'ring') && (
                <div className="mt-2 p-2.5 rounded-lg bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-100 dark:border-neutral-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span>Color</span>
                    <button
                      type="button"
                      onClick={() => setSubView(subView === 'color' ? 'none' : 'color')}
                      className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 cursor-pointer"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-[4px] border border-neutral-300 dark:border-neutral-600"
                        style={{ backgroundColor: currentBarColor.swatch }}
                      />
                      <span>{currentBarColor.label}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Divide by</span>
                    <input
                      type="number"
                      min={1}
                      value={numCfg.divideBy ?? 100}
                      onChange={(e) =>
                        updateNumCfg({
                          divideBy: Math.max(1, Number(e.target.value) || 100),
                        })
                      }
                      className="w-20 px-2 py-0.5 text-right rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#252525] outline-hidden"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Show number</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateNumCfg({ showNumber: numCfg.showNumber === false })
                      }
                      className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                        numCfg.showNumber !== false
                          ? 'bg-blue-600 justify-end'
                          : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-neutral-400 leading-snug mt-2 px-1">
                Changes apply to all views showing this property.
              </p>
            </div>
          </div>
        )}

        {/* Status groups & Display as matching Screenshots 2-6 */}
        {property.type === 'status' && (
          <div className="mt-1.5 pt-1.5 border-t border-neutral-100 dark:border-neutral-800 space-y-2.5 px-1">
            {STATUS_GROUPS.map((grp) => {
              const items = getNormalizedStatusOptions(property).filter(
                (o) => o.group === grp.id
              );
              return (
                <div key={grp.id} className="space-y-1">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-medium text-neutral-400">
                      {grp.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingStatusGroup(
                          addingStatusGroup === grp.id ? null : grp.id
                        );
                        setNewStatusInput('');
                      }}
                      className="p-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                      title={`Add ${grp.label} option`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {addingStatusGroup === grp.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = newStatusInput.trim();
                        if (!trimmed) return;
                        const existing = getNormalizedStatusOptions(property);
                        const created: StatusOptionItem = {
                          id: `status-${Date.now()}`,
                          name: trimmed,
                          color:
                            grp.id === 'complete'
                              ? 'green'
                              : grp.id === 'in_progress'
                                ? 'blue'
                                : 'gray',
                          group: grp.id,
                        };
                        onUpdate({ statusOptions: [...existing, created] });
                        setAddingStatusGroup(null);
                        setNewStatusInput('');
                      }}
                      className="px-1 pb-1"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={newStatusInput}
                        onChange={(e) => setNewStatusInput(e.target.value)}
                        placeholder="Type a new option..."
                        className="w-full px-2.5 py-1 text-xs rounded-md border border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-[#1e1e1e] outline-hidden"
                      />
                    </form>
                  )}

                  {items.map((opt) => {
                    const meta = getOptionColorMeta(opt.color);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setEditingOptId(opt.id);
                          setSubView('statusEdit');
                        }}
                        className="w-full flex items-center justify-between px-1.5 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <GripVertical className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium truncate ${meta.pillClass}`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: meta.dotColor }}
                            />
                            <span className="truncate">{opt.name}</span>
                          </span>
                        </span>
                        <span className="flex items-center gap-1 text-[10px] font-medium text-neutral-400 shrink-0">
                          {opt.isDefault && <span>DEFAULT</span>}
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}

            <div className="pt-1 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'displayAs' ? 'none' : 'displayAs')
                }
                className="w-full flex items-center justify-between px-1.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-neutral-500" />
                  <span>Display as</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {property.statusDisplayAs === 'checkbox'
                      ? 'Checkbox'
                      : 'Select'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Select / Multi-select options manager matching Screenshots 1, 8, 9 */}
        {(property.type === 'select' ||
          property.type === 'multi-select' ||
          property.type === 'priority' ||
          property.type === 'tags') && (
          <div className="mt-1.5 pt-1.5 border-t border-neutral-100 dark:border-neutral-800 px-1 space-y-1.5">
            <div className="text-[11px] font-medium text-neutral-400 px-1">
              Options
            </div>

            {addingSelectOption ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = newOptionInput.trim();
                  if (!trimmed) {
                    setAddingSelectOption(false);
                    return;
                  }
                  const existingItems = getNormalizedSelectOptions(property);
                  if (
                    !existingItems.some(
                      (o) => o.name.toLowerCase() === trimmed.toLowerCase()
                    )
                  ) {
                    const nextItems: SelectOptionItem[] = [
                      ...existingItems,
                      {
                        id: `opt-${Date.now()}`,
                        name: trimmed,
                        color: 'orange',
                      },
                    ];
                    onUpdate({
                      optionItems: nextItems,
                      options: nextItems.map((o) => o.name),
                    });
                  }
                  setNewOptionInput('');
                  setAddingSelectOption(false);
                }}
                className="px-1"
              >
                <input
                  type="text"
                  autoFocus
                  value={newOptionInput}
                  onChange={(e) => setNewOptionInput(e.target.value)}
                  onBlur={() => setAddingSelectOption(false)}
                  placeholder="Type a new option..."
                  className="w-full px-2.5 py-1 text-xs rounded-md border border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-[#1e1e1e] outline-hidden"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNewOptionInput('');
                  setAddingSelectOption(true);
                }}
                className="w-full flex items-center gap-2 px-1.5 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <Plus className="w-4 h-4 text-neutral-500" />
                <span>Add an option</span>
              </button>
            )}

            <div className="max-h-40 overflow-y-auto space-y-0.5">
              {sortSelectOptions(
                getNormalizedSelectOptions(property),
                property.sortOrder
              ).map((opt) => {
                const meta = getOptionColorMeta(opt.color);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setEditingOptId(opt.id);
                      setSubView('optionEdit');
                    }}
                    className="w-full flex items-center justify-between px-1.5 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      <span
                        className={`px-2 py-0.5 rounded-[5px] text-xs font-medium truncate ${meta.pillClass}`}
                      >
                        {opt.name}
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="my-1.5 border-t border-neutral-100 dark:border-neutral-800" />

        <button
          type="button"
          onClick={onDuplicate}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
        >
          <Copy className="w-4 h-4 text-neutral-500" />
          <span>Duplicate property</span>
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 text-left"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete property</span>
        </button>

        {(property.type === 'formula' ||
          property.type === 'relation' ||
          property.type === 'rollup') && (
          <div className="flex items-center gap-2 px-2 pt-2 pb-1 text-[11px] text-neutral-400">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              Learn about{' '}
              {property.type === 'formula'
                ? 'formulas'
                : property.type === 'relation'
                  ? 'relations'
                  : 'rollups'}
            </span>
          </div>
        )}
      </div>

      {/* Sub-menus anchored neatly to the right */}
      {subView !== 'none' && (
        <div className="ml-1.5 w-[236px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-1.5 text-[13px] text-[#37352f] dark:text-[#ebebeb] max-h-[340px] overflow-y-auto">
          {subView === 'type' &&
            typeItems.map((def) => {
              const Icon = def.icon;
              return (
                <button
                  key={def.type}
                  type="button"
                  onClick={() => {
                    onUpdate({ type: def.type });
                    setSubView('none');
                  }}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-neutral-500" />
                    <span>{def.label}</span>
                  </span>
                  {property.type === def.type && (
                    <Check className="w-3.5 h-3.5 text-blue-600" />
                  )}
                </button>
              );
            })}

          {subView === 'format' && (
            <div className="space-y-1">
              <div className="p-1">
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2" />
                  <input
                    type="text"
                    autoFocus
                    value={formatSearch}
                    onChange={(e) => setFormatSearch(e.target.value)}
                    placeholder="Filter formats..."
                    className="w-full pl-7 pr-2 py-1 text-xs rounded-md bg-white dark:bg-[#1e1e1e] border border-blue-500 outline-hidden"
                  />
                </div>
              </div>
              {filteredFormats.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => {
                    updateNumCfg({ format: fmt.id });
                    setSubView('none');
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                >
                  <span>{fmt.label}</span>
                  {(numCfg.format || 'number') === fmt.id && (
                    <Check className="w-3.5 h-3.5 text-blue-600" />
                  )}
                </button>
              ))}
            </div>
          )}

          {subView === 'decimals' &&
            (['default', 0, 1, 2, 3, 4, 5] as const).map((d) => (
              <button
                key={String(d)}
                type="button"
                onClick={() => {
                  updateNumCfg({ decimals: d });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
              >
                <span>{d === 'default' ? 'Default' : d}</span>
                {(numCfg.decimals ?? 'default') === d && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'color' &&
            (Object.keys(BAR_COLOR_STYLES) as PropertyBarColor[]).map((cKey) => {
              const info = BAR_COLOR_STYLES[cKey];
              return (
                <button
                  key={cKey}
                  type="button"
                  onClick={() => {
                    updateNumCfg({ color: cKey });
                    setSubView('none');
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-[4px] border border-neutral-300 dark:border-neutral-600"
                      style={{ backgroundColor: info.swatch }}
                    />
                    <span>{info.label}</span>
                  </span>
                  {(numCfg.color || 'green') === cKey && (
                    <Check className="w-3.5 h-3.5 text-blue-600" />
                  )}
                </button>
              );
            })}

          {subView === 'sort' &&
            (
              [
                { id: 'manual', label: 'Manual' },
                { id: 'alpha', label: 'Alphabetical' },
                { id: 'reverse_alpha', label: 'Reverse alphabetical' },
              ] as const
            ).map((srt) => (
              <button
                key={srt.id}
                type="button"
                onClick={() => {
                  onUpdate({ sortOrder: srt.id });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{srt.label}</span>
                {(property.sortOrder || 'manual') === srt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'displayAs' &&
            (
              [
                { id: 'checkbox', label: 'Checkbox', icon: CheckSquare },
                { id: 'select', label: 'Select', icon: CircleDot },
              ] as const
            ).map((disp) => {
              const Icon = disp.icon;
              return (
                <button
                  key={disp.id}
                  type="button"
                  onClick={() => {
                    onUpdate({ statusDisplayAs: disp.id });
                    setSubView('none');
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-neutral-500" />
                    <span>{disp.label}</span>
                  </span>
                  {(property.statusDisplayAs || 'select') === disp.id && (
                    <Check className="w-3.5 h-3.5 text-blue-600" />
                  )}
                </button>
              );
            })}

          {subView === 'dateFormat' &&
            DATE_FORMAT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updateDateCfg({ format: opt.id });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{opt.label}</span>
                {(dateCfg.format || 'full') === opt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'timeFormat' &&
            DATE_TIME_FORMAT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updateDateCfg({ timeFormat: opt.id });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{opt.label}</span>
                {(dateCfg.timeFormat || '12h') === opt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'dateRemind' &&
            DATE_REMIND_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updateDateCfg({ notifications: opt.id });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{opt.label}</span>
                {(dateCfg.notifications || 'none') === opt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'personLimit' &&
            PERSON_LIMIT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  const shouldTruncate =
                    opt.id === '1_person' &&
                    Array.isArray(property.value) &&
                    property.value.length > 1;
                  onUpdate({
                    personConfig: { ...personCfg, limit: opt.id },
                    ...(shouldTruncate
                      ? { value: (property.value as any[])[0] }
                      : {}),
                  });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{opt.label}</span>
                {(personCfg.limit || 'no_limit') === opt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'personDefault' &&
            PERSON_DEFAULT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updatePersonCfg({ defaultValue: opt.id });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{opt.label}</span>
                {(personCfg.defaultValue || 'none') === opt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'personNotifications' &&
            PERSON_NOTIFICATION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updatePersonCfg({ notifications: opt.id });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{opt.label}</span>
                {(personCfg.notifications || 'individuals_only') === opt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'relatedTo' && (
            <>
              <div className="relative flex items-center mb-1">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={relatedToSearch}
                  onChange={(e) => setRelatedToSearch(e.target.value)}
                  placeholder="Search data sources"
                  className="w-full pl-7 pr-2 py-1.5 text-xs rounded-md bg-white dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500"
                />
              </div>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">
                Existing data sources
              </div>
              {(relationDatabases || [])
                .filter((db) =>
                  db.name
                    .toLowerCase()
                    .includes(relatedToSearch.trim().toLowerCase())
                )
                .map((db) => (
                  <button
                    key={db.id}
                    type="button"
                    onClick={() => {
                      updateRelationCfg({
                        databaseId: db.id,
                        databaseName: db.name,
                      });
                      setSubView('none');
                      setRelatedToSearch('');
                    }}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-sm shrink-0">{db.icon || '📋'}</span>
                      <span className="truncate">{db.name}</span>
                      {db.isCurrent && (
                        <span className="text-[10px] text-neutral-400 shrink-0">
                          This database
                        </span>
                      )}
                    </span>
                    {relationCfg.databaseId === db.id && (
                      <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    )}
                  </button>
                ))}
              {(relationDatabases || []).filter((db) =>
                db.name
                  .toLowerCase()
                  .includes(relatedToSearch.trim().toLowerCase())
              ).length === 0 && (
                <div className="px-2 py-1.5 text-xs text-neutral-400">
                  No results
                </div>
              )}
            </>
          )}

          {subView === 'relationLimit' &&
            RELATION_LIMIT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updateRelationCfg({ limit: opt.id });
                  if (
                    opt.id === '1_page' &&
                    Array.isArray(property.value) &&
                    property.value.length > 1
                  ) {
                    onUpdate({
                      relationConfig: { ...relationCfg, limit: opt.id },
                      value: [property.value[0]],
                    });
                  }
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{opt.label}</span>
                {(relationCfg.limit || 'no_limit') === opt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}

          {subView === 'rollupRelation' &&
            ((rollupRelationOptions || []).length > 0 ? (
              (rollupRelationOptions || []).map((relProp) => (
                <button
                  key={relProp.id}
                  type="button"
                  onClick={() => {
                    updateRollupCfg({
                      relationPropertyId: relProp.id,
                      targetColumnId: undefined,
                    });
                    setSubView('none');
                  }}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                >
                  <span className="truncate">{relProp.name}</span>
                  {rollupCfg.relationPropertyId === relProp.id && (
                    <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  )}
                </button>
              ))
            ) : (
              <div className="px-2 py-1.5 text-xs text-neutral-400">
                No results
              </div>
            ))}

          {subView === 'rollupTarget' &&
            ((rollupTargetOptions || []).length > 0 ? (
              (rollupTargetOptions || []).map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    updateRollupCfg({ targetColumnId: col.id });
                    setSubView('none');
                  }}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                >
                  <span className="truncate">{col.name}</span>
                  {rollupCfg.targetColumnId === col.id && (
                    <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  )}
                </button>
              ))
            ) : (
              <div className="px-2 py-1.5 text-xs text-neutral-400">
                {rollupCfg.relationPropertyId
                  ? 'No results'
                  : 'Select a relation first'}
              </div>
            ))}

          {subView === 'rollupCalc' &&
            ROLLUP_CALCULATION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updateRollupCfg({ calculation: opt.id });
                  setSubView('none');
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span>{opt.label}</span>
                {(rollupCfg.calculation || 'show_original') === opt.id && (
                  <Check className="w-3.5 h-3.5 text-blue-600" />
                )}
              </button>
            ))}
        </div>
      )}

      {subView === 'optionEdit' &&
        editingOptId &&
        (() => {
          const items = getNormalizedSelectOptions(property);
          const opt = items.find((o) => o.id === editingOptId);
          if (!opt) return null;
          return (
            <div className="ml-1.5">
              <OptionConfigMenu
                name={opt.name}
                color={opt.color}
                onRename={(nextName) => {
                  const next = items.map((o) =>
                    o.id === opt.id ? { ...o, name: nextName } : o
                  );
                  onUpdate({
                    optionItems: next,
                    options: next.map((o) => o.name),
                  });
                }}
                onChangeColor={(nextColor) => {
                  const next = items.map((o) =>
                    o.id === opt.id ? { ...o, color: nextColor } : o
                  );
                  onUpdate({
                    optionItems: next,
                    options: next.map((o) => o.name),
                  });
                }}
                onDelete={() => {
                  const next = items.filter((o) => o.id !== opt.id);
                  onUpdate({
                    optionItems: next,
                    options: next.map((o) => o.name),
                  });
                  setSubView('none');
                }}
              />
            </div>
          );
        })()}

      {subView === 'statusEdit' &&
        editingOptId &&
        (() => {
          const items = getNormalizedStatusOptions(property);
          const opt = items.find((o) => o.id === editingOptId);
          if (!opt) return null;
          return (
            <div className="ml-1.5">
              <OptionConfigMenu
                name={opt.name}
                color={opt.color}
                statusGroup={opt.group}
                isDefaultStatus={!!opt.isDefault}
                onRename={(nextName) => {
                  onUpdate({
                    statusOptions: items.map((o) =>
                      o.id === opt.id ? { ...o, name: nextName } : o
                    ),
                    ...(property.value === opt.name ? { value: nextName } : {}),
                  });
                }}
                onChangeColor={(nextColor) => {
                  onUpdate({
                    statusOptions: items.map((o) =>
                      o.id === opt.id ? { ...o, color: nextColor } : o
                    ),
                  });
                }}
                onSetDefaultStatus={() => {
                  onUpdate({
                    statusOptions: items.map((o) => ({
                      ...o,
                      isDefault: o.id === opt.id,
                    })),
                  });
                }}
                onChangeStatusGroup={(nextGrp) => {
                  onUpdate({
                    statusOptions: items.map((o) =>
                      o.id === opt.id ? { ...o, group: nextGrp } : o
                    ),
                  });
                }}
                onDelete={() => {
                  onUpdate({
                    statusOptions: items.filter((o) => o.id !== opt.id),
                  });
                  setSubView('none');
                }}
              />
            </div>
          );
        })()}
    </div>
  );
};

interface AutofillModalProps {
  page: Page;
  property: PageProperty;
  onSaveAndRun: (config: PropertyAutofillConfig, generatedValue: string) => void;
  onClose: () => void;
}

export const AutofillConfigModal: React.FC<AutofillModalProps> = ({
  page,
  property,
  onSaveAndRun,
  onClose,
}) => {
  const initialCfg: PropertyAutofillConfig = property.autofill || {
    mode: 'summarize',
    style: 'paragraph',
    language: 'English',
    instructions:
      'Read the page content and summarize it into this property.\n\nGuidelines:\n• Focus on the main takeaways and contribution.\n• Use simple, clear, concise language.',
    triggerCreation: 'none',
    triggerUpdate: 'none',
  };

  const [config, setConfig] = useState<PropertyAutofillConfig>(initialCfg);
  const [previewText, setPreviewText] = useState<string>('');
  const [sumDropdown, setSumDropdown] = useState(false);

  const handleGeneratePreview = () => {
    setPreviewText(generateLocalAutofill(page, config));
  };

  return (
    <div className="fixed inset-0 z-10000 bg-black/45 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#222222] border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-[#37352f] dark:text-[#ebebeb]">
        <div className="grid grid-cols-1 md:grid-cols-2 flex-1 min-h-0">
          {/* Left Panel */}
          <div className="p-5 border-b md:border-b-0 md:border-r border-neutral-100 dark:border-neutral-800 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Sparkles className="w-4 h-4 text-neutral-500" />
                <span>
                  {config.mode === 'translate'
                    ? `Autofill Translate (${config.language || 'English'})`
                    : 'Autofill Summary'}
                </span>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-neutral-400 mb-1.5">
                Suggested
              </div>
              <div className="flex items-center gap-2 relative">
                <select
                  value={config.language || 'English'}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      mode: 'translate',
                      language: e.target.value,
                    })
                  }
                  className="px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-xs font-medium outline-hidden cursor-pointer"
                >
                  {AUTOFILL_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      Translate: {lang}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSumDropdown(!sumDropdown)}
                    className="px-3 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-xs font-medium cursor-pointer"
                  >
                    Summarize ▾
                  </button>
                  {sumDropdown && (
                    <div className="absolute left-0 top-8 z-20 w-36 rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-xl p-1 text-xs">
                      {(
                        [
                          { id: 'paragraph', label: 'Paragraph' },
                          { id: 'bullets', label: 'Bullets' },
                          { id: 'one_liner', label: 'One-liner' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setConfig({
                              ...config,
                              mode: 'summarize',
                              style: opt.id,
                            });
                            setSumDropdown(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-neutral-400 mb-1.5">
                Instructions
              </div>
              <textarea
                rows={5}
                value={config.instructions || ''}
                onChange={(e) =>
                  setConfig({ ...config, instructions: e.target.value })
                }
                className="w-full p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/70 dark:bg-[#191919] text-xs leading-relaxed outline-hidden focus:border-blue-500"
              />
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-[11px] font-medium text-neutral-400">
                Triggers
              </div>
              <div className="flex items-center justify-between py-1">
                <span>On page creation</span>
                <select
                  value={config.triggerCreation || 'none'}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      triggerCreation: e.target.value as 'none' | 'any',
                    })
                  }
                  className="bg-transparent text-neutral-500 outline-hidden cursor-pointer"
                >
                  <option value="none">None</option>
                  <option value="any">Any page creation</option>
                </select>
              </div>
              <div className="flex items-center justify-between py-1">
                <span>On page update</span>
                <select
                  value={config.triggerUpdate || 'none'}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      triggerUpdate: e.target.value as 'none' | 'content' | 'any_prop',
                    })
                  }
                  className="bg-transparent text-neutral-500 outline-hidden cursor-pointer"
                >
                  <option value="none">None</option>
                  <option value="content">When page content is edited</option>
                  <option value="any_prop">Any properties</option>
                </select>
              </div>
            </div>
          </div>

          {/* Right Preview Panel */}
          <div className="p-5 flex flex-col justify-between bg-neutral-50/40 dark:bg-[#1c1c1c]">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>Preview with 📄 {page.title || 'Untitled'}</span>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-full hover:bg-neutral-200 dark:hover:bg-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
              {previewText ? (
                <div className="w-full p-3.5 rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 text-left text-xs leading-relaxed">
                  {previewText}
                </div>
              ) : (
                <div className="space-y-3 flex flex-col items-center">
                  <Eye className="w-6 h-6 text-neutral-400" />
                  <div className="text-xs text-neutral-400">
                    Preview with real data
                  </div>
                  <button
                    type="button"
                    onClick={handleGeneratePreview}
                    className="px-3.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#252525] hover:bg-neutral-100 text-xs font-medium cursor-pointer"
                  >
                    Generate
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2 bg-white dark:bg-[#222222]">
          <button
            type="button"
            onClick={() => {
              const generated = previewText || generateLocalAutofill(page, config);
              onSaveAndRun(config, generated);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[#8ec2f3] hover:bg-[#2383e2] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Publish changes
          </button>
          <button
            type="button"
            onClick={() => {
              const generated = generateLocalAutofill(page, config);
              onSaveAndRun(config, generated);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-blue-600 fill-blue-600" />
            <span>Run Autofill now</span>
          </button>
        </div>
      </div>
    </div>
  );
};
