import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Info,
  Link2,
  Paperclip,
  Plus,
  Search,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  DatePropertyValue,
  DateRemindType,
  FilePropertyItem,
  PageProperty,
  PersonAccessType,
  PropertyPerson,
} from '../../types/notion';
import {
  DATE_FORMAT_OPTIONS,
  DATE_REMIND_OPTIONS,
  DATE_TIME_FORMAT_OPTIONS,
  DEFAULT_DATE_CONFIG,
  DEFAULT_PERSON_CONFIG,
  formatDatePart,
  formatDatePropertyValue,
  formatTimeOfDay,
  getLocalTimezoneLabel,
  normalizeDateValue,
  parseTimeInput,
} from './PagePropertyConfigModal';

/* ---------------- Shared toggle switch ---------------- */

const ToggleSwitch: React.FC<{
  enabled: boolean;
  onToggle: () => void;
}> = ({ enabled, onToggle }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
    className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors cursor-pointer shrink-0 ${
      enabled
        ? 'bg-blue-600 justify-end'
        : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
    }`}
  >
    <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
  </button>
);

/* ---------------- Date value cell + calendar picker ---------------- */

interface DateValueCellProps {
  property: PageProperty;
  onUpdateProperty: (updates: Partial<PageProperty>) => void;
}

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const TIMEZONE_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'GMT+05:30', label: 'GMT+05:30 (India)' },
  { id: 'GMT+00:00', label: 'GMT+00:00 (UTC)' },
  { id: 'GMT-05:00', label: 'GMT-05:00 (New York)' },
  { id: 'GMT-08:00', label: 'GMT-08:00 (Los Angeles)' },
  { id: 'GMT-03:00', label: 'GMT-03:00 (São Paulo)' },
  { id: 'GMT+01:00', label: 'GMT+01:00 (Berlin)' },
  { id: 'GMT+04:00', label: 'GMT+04:00 (Dubai)' },
  { id: 'GMT+08:00', label: 'GMT+08:00 (Singapore)' },
  { id: 'GMT+09:00', label: 'GMT+09:00 (Tokyo)' },
  { id: 'GMT+10:00', label: 'GMT+10:00 (Sydney)' },
];

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISODate(s: string): Date | null {
  if (!s) return null;
  const d = new Date(`${s.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const DateValueCell: React.FC<DateValueCellProps> = ({
  property,
  onUpdateProperty,
}) => {
  const [open, setOpen] = useState(false);
  const [subView, setSubView] = useState<
    'none' | 'dateFormat' | 'timeFormat' | 'timezone' | 'remind'
  >('none');
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [picking, setPicking] = useState<'start' | 'end'>('start');
  const [endEnabled, setEndEnabled] = useState(false);
  const [startTimeDraft, setStartTimeDraft] = useState('9:00 AM');
  const [endTimeDraft, setEndTimeDraft] = useState('9:00 AM');
  const wrapRef = useRef<HTMLDivElement>(null);

  const dateCfg = property.dateConfig || DEFAULT_DATE_CONFIG;
  const normalized = useMemo(
    () => normalizeDateValue(property.value),
    [property.value]
  );
  const displayText = formatDatePropertyValue(property.value, dateCfg);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSubView('none');
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setSubView('none');
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const anchor = parseISODate(normalized.start) || new Date();
    setViewYear(anchor.getFullYear());
    setViewMonth(anchor.getMonth());
    setEndEnabled(!!normalized.end);
    setPicking('start');
    setSubView('none');
    const tf = dateCfg.timeFormat || '12h';
    setStartTimeDraft(
      formatTimeOfDay(normalized.startTime || '09:00', tf)
    );
    setEndTimeDraft(
      formatTimeOfDay(normalized.endTime || normalized.startTime || '09:00', tf)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const commitValue = (patch: Partial<DatePropertyValue>) => {
    onUpdateProperty({ value: { ...normalized, ...patch } });
  };

  const commitConfig = (patch: Partial<typeof dateCfg>) => {
    onUpdateProperty({ dateConfig: { ...dateCfg, ...patch } });
  };

  const handleDayClick = (iso: string) => {
    if (property.locked) return;
    if (!endEnabled) {
      commitValue({ start: iso, end: undefined });
      setOpen(false);
      return;
    }
    if (picking === 'start' || !normalized.start) {
      commitValue({
        start: iso,
        end:
          normalized.end && normalized.end >= iso ? normalized.end : undefined,
      });
      setPicking('end');
    } else if (iso < normalized.start) {
      commitValue({ start: iso, end: normalized.start });
      setOpen(false);
    } else {
      commitValue({ end: iso });
      setOpen(false);
    }
  };

  const calendarDays = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = first.getDay();
    const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [viewYear, viewMonth]);

  const todayIso = toISODate(new Date());
  const remindValue: DateRemindType =
    normalized.remind || dateCfg.notifications || 'none';
  const timezoneLabel = dateCfg.timezone || getLocalTimezoneLabel();

  const remindOptionLabel = (opt: { id: DateRemindType; label: string }) => {
    if (
      opt.id !== 'none' &&
      normalized.includeTime &&
      (dateCfg.timeFormat || '12h') !== 'hidden' &&
      normalized.startTime
    ) {
      return `${opt.label} (${formatTimeOfDay(normalized.startTime, dateCfg.timeFormat || '12h')})`;
    }
    return opt.label;
  };

  const commitTimeDraft = (which: 'start' | 'end') => {
    const draft = which === 'start' ? startTimeDraft : endTimeDraft;
    const parsed = parseTimeInput(draft);
    if (parsed) {
      commitValue(
        which === 'start' ? { startTime: parsed } : { endTime: parsed }
      );
    } else if (which === 'start') {
      setStartTimeDraft(
        formatTimeOfDay(normalized.startTime || '09:00', dateCfg.timeFormat || '12h')
      );
    } else {
      setEndTimeDraft(
        formatTimeOfDay(
          normalized.endTime || normalized.startTime || '09:00',
          dateCfg.timeFormat || '12h'
        )
      );
    }
  };

  const editorRowClass =
    'w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer';

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!property.locked) setOpen(!open);
        }}
        className={`text-xs px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer ${
          displayText
            ? 'text-neutral-700 dark:text-neutral-200'
            : 'text-neutral-400 dark:text-neutral-500'
        }`}
      >
        {displayText || 'Empty'}
      </button>

      {open && (
        <div className="absolute left-0 top-8 z-50 flex items-start">
          <div className="w-[300px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none overflow-hidden">
            {/* Selected date/time header */}
            <div className="px-3 pt-2.5 pb-2 border-b border-neutral-100 dark:border-neutral-800">
              {normalized.start ? (
                <>
                  <div className="text-[13px] font-medium truncate">
                    {formatDatePart(normalized.start, 'full')}
                    {normalized.end &&
                      normalized.end !== normalized.start &&
                      ` — ${formatDatePart(normalized.end, 'full')}`}
                  </div>
                  {normalized.includeTime && (
                    <div className="flex items-center gap-1.5 mt-1 text-xs text-neutral-500">
                      <input
                        type="text"
                        value={startTimeDraft}
                        onChange={(e) => setStartTimeDraft(e.target.value)}
                        onBlur={() => commitTimeDraft('start')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitTimeDraft('start');
                        }}
                        className="w-20 px-1.5 py-0.5 rounded bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden text-center"
                      />
                      {normalized.end && <span>—</span>}
                      {normalized.end && (
                        <input
                          type="text"
                          value={endTimeDraft}
                          onChange={(e) => setEndTimeDraft(e.target.value)}
                          onBlur={() => commitTimeDraft('end')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitTimeDraft('end');
                          }}
                          className="w-20 px-1.5 py-0.5 rounded bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden text-center"
                        />
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-[13px] text-neutral-400">Pick a date</div>
              )}
            </div>

            {/* Month navigation */}
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-[13px] font-medium">
                {new Date(viewYear, viewMonth, 1).toLocaleDateString([], {
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setViewYear(now.getFullYear());
                    setViewMonth(now.getMonth());
                  }}
                  className="px-1.5 py-0.5 rounded-md text-xs font-medium text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => {
                    const d = new Date(viewYear, viewMonth - 1, 1);
                    setViewYear(d.getFullYear());
                    setViewMonth(d.getMonth());
                  }}
                  className="p-1 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => {
                    const d = new Date(viewYear, viewMonth + 1, 1);
                    setViewYear(d.getFullYear());
                    setViewMonth(d.getMonth());
                  }}
                  className="p-1 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </span>
            </div>

            {/* Calendar grid */}
            <div className="px-2 pb-2">
              <div className="grid grid-cols-7 mb-1">
                {WEEKDAY_LABELS.map((label) => (
                  <div
                    key={label}
                    className="text-center text-[11px] text-neutral-400 py-0.5"
                  >
                    {label}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {calendarDays.map((day) => {
                  const iso = toISODate(day);
                  const inMonth = day.getMonth() === viewMonth;
                  const isStart = iso === normalized.start;
                  const isEnd = iso === normalized.end;
                  const inRange =
                    !!normalized.start &&
                    !!normalized.end &&
                    iso > normalized.start &&
                    iso < normalized.end;
                  const isToday = iso === todayIso;
                  const isSelected = isStart || isEnd;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => handleDayClick(iso)}
                      className="flex items-center justify-center py-0.5 cursor-pointer"
                    >
                      <span
                        className={`w-7 h-7 flex items-center justify-center rounded-full text-xs transition-colors ${
                          isSelected
                            ? 'bg-[#2383e2] text-white font-medium'
                            : inRange
                              ? 'bg-[#ddebfb] dark:bg-blue-950/50 text-neutral-800 dark:text-neutral-100'
                              : isToday
                                ? 'text-[#2383e2] font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                : inMonth
                                  ? 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                  : 'text-neutral-300 dark:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        {day.getDate()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editor rows */}
            <div className="border-t border-neutral-100 dark:border-neutral-800 p-1.5 space-y-0.5">
              <div className="flex items-center justify-between px-2.5 py-1.5">
                <span>End date</span>
                <ToggleSwitch
                  enabled={endEnabled}
                  onToggle={() => {
                    const next = !endEnabled;
                    setEndEnabled(next);
                    if (!next) {
                      commitValue({ end: undefined });
                      setPicking('start');
                    } else if (normalized.start) {
                      setPicking('end');
                    }
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'dateFormat' ? 'none' : 'dateFormat')
                }
                className={editorRowClass}
              >
                <span>Date format</span>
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

              <div className="flex items-center justify-between px-2.5 py-1.5">
                <span>Include time</span>
                <ToggleSwitch
                  enabled={!!normalized.includeTime}
                  onToggle={() => {
                    const next = !normalized.includeTime;
                    commitValue({
                      includeTime: next,
                      startTime: normalized.startTime || '09:00',
                      endTime: normalized.endTime || '09:00',
                    });
                    if (next) {
                      const tf = dateCfg.timeFormat || '12h';
                      setStartTimeDraft(
                        formatTimeOfDay(normalized.startTime || '09:00', tf)
                      );
                      setEndTimeDraft(
                        formatTimeOfDay(
                          normalized.endTime || normalized.startTime || '09:00',
                          tf
                        )
                      );
                    }
                  }}
                />
              </div>

              {normalized.includeTime && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setSubView(
                        subView === 'timeFormat' ? 'none' : 'timeFormat'
                      )
                    }
                    className={editorRowClass}
                  >
                    <span className="pl-4">Time format</span>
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
                  <button
                    type="button"
                    onClick={() =>
                      setSubView(subView === 'timezone' ? 'none' : 'timezone')
                    }
                    className={editorRowClass}
                  >
                    <span className="pl-4">Timezone</span>
                    <span className="flex items-center gap-1 text-xs text-neutral-400">
                      <span>{timezoneLabel}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() =>
                  setSubView(subView === 'remind' ? 'none' : 'remind')
                }
                className={editorRowClass}
              >
                <span>Remind</span>
                <span className="flex items-center gap-1 text-xs text-neutral-400">
                  <span>
                    {
                      DATE_REMIND_OPTIONS.find((o) => o.id === remindValue)
                        ?.label
                    }
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <div className="flex items-center justify-between px-2.5 pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProperty({ value: '' });
                    setOpen(false);
                  }}
                  className="text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-100 cursor-pointer"
                >
                  Clear
                </button>
                <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400">
                  <Info className="w-3.5 h-3.5" />
                  Learn about reminders
                </span>
              </div>
            </div>
          </div>

          {/* Editor submenus */}
          {subView !== 'none' && (
            <div className="ml-1.5 w-52 max-h-72 overflow-y-auto rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-1.5 text-[13px] text-[#37352f] dark:text-[#ebebeb]">
              {subView === 'dateFormat' &&
                DATE_FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      commitConfig({ format: opt.id });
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
                      commitConfig({ timeFormat: opt.id });
                      setSubView('none');
                      setStartTimeDraft((prev) => {
                        const parsed = parseTimeInput(prev);
                        return parsed
                          ? formatTimeOfDay(parsed, opt.id)
                          : prev;
                      });
                      setEndTimeDraft((prev) => {
                        const parsed = parseTimeInput(prev);
                        return parsed
                          ? formatTimeOfDay(parsed, opt.id)
                          : prev;
                      });
                    }}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                  >
                    <span>{opt.label}</span>
                    {(dateCfg.timeFormat || '12h') === opt.id && (
                      <Check className="w-3.5 h-3.5 text-blue-600" />
                    )}
                  </button>
                ))}

              {subView === 'timezone' &&
                TIMEZONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      commitConfig({ timezone: opt.id });
                      setSubView('none');
                    }}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                  >
                    <span>{opt.label}</span>
                    {timezoneLabel === opt.id && (
                      <Check className="w-3.5 h-3.5 text-blue-600" />
                    )}
                  </button>
                ))}

              {subView === 'remind' &&
                DATE_REMIND_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      commitValue({ remind: opt.id });
                      setSubView('none');
                    }}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                  >
                    <span>{remindOptionLabel(opt)}</span>
                    {remindValue === opt.id && (
                      <Check className="w-3.5 h-3.5 text-blue-600" />
                    )}
                  </button>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ---------------- Person value cell + people picker ---------------- */

interface PersonValueCellProps {
  property: PageProperty;
  currentUserName: string;
  workspaceName: string;
  onUpdateProperty: (updates: Partial<PageProperty>) => void;
}

export function getPersonNames(value: any): string[] {
  if (Array.isArray(value)) {
    return value
      .map((v) =>
        typeof v === 'string' ? v : v && typeof v === 'object' ? String(v.name || '') : ''
      )
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (value && typeof value === 'object') {
    const name = String(value.name || '').trim();
    return name ? [name] : [];
  }
  const str = String(value ?? '').trim();
  return str ? [str] : [];
}

const PERSON_AVATAR_STYLES: Array<{ bg: string; text: string }> = [
  { bg: '#fdebec', text: '#d44c47' },
  { bg: '#faebdd', text: '#d9730d' },
  { bg: '#fbf3db', text: '#cb912f' },
  { bg: '#edf3ec', text: '#448361' },
  { bg: '#e7f3f8', text: '#337ea9' },
  { bg: '#f4f0f7', text: '#9065b0' },
  { bg: '#f9f0f5', text: '#c14c8a' },
  { bg: '#f1f1ef', text: '#787774' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

const PersonAvatar: React.FC<{ name: string; size?: 'sm' | 'md' }> = ({
  name,
  size = 'md',
}) => {
  const hash = [...name].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const style = PERSON_AVATAR_STYLES[hash % PERSON_AVATAR_STYLES.length];
  return (
    <span
      className={`rounded-full flex items-center justify-center font-semibold shrink-0 ${
        size === 'sm'
          ? 'w-5 h-5 text-[9px]'
          : 'w-6 h-6 text-[11px]'
      }`}
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {getInitials(name)}
    </span>
  );
};

const PERSON_ACCESS_OPTIONS: Array<{
  id: PersonAccessType;
  label: string;
  description: string;
  plus?: boolean;
}> = [
  {
    id: 'full_access',
    label: 'Full access',
    description: 'Edit, suggest, comment, and share',
  },
  {
    id: 'can_edit',
    label: 'Can edit',
    description: 'Edit, suggest, and comment',
    plus: true,
  },
  {
    id: 'can_comment',
    label: 'Can comment',
    description: 'Suggest and comment',
  },
  { id: 'can_view', label: 'Can view', description: 'View' },
];

export const PersonValueCell: React.FC<PersonValueCellProps> = ({
  property,
  currentUserName,
  workspaceName,
  onUpdateProperty,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [accessMenuOpen, setAccessMenuOpen] = useState(false);
  const [inviteEmails, setInviteEmails] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteAccess, setInviteAccess] = useState<PersonAccessType>('full_access');
  const [inviteScope, setInviteScope] = useState<'workspace' | 'page'>('workspace');
  const wrapRef = useRef<HTMLDivElement>(null);

  const personCfg = property.personConfig || DEFAULT_PERSON_CONFIG;
  const isSingle = (personCfg.limit || 'no_limit') === '1_person';
  const selectedNames = getPersonNames(property.value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setInviteOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setInviteOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const people = useMemo<PropertyPerson[]>(() => {
    const list: PropertyPerson[] = [
      { name: currentUserName },
      ...(personCfg.people || []),
    ];
    for (const name of selectedNames) {
      if (!list.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
        list.push({ name });
      }
    }
    const seen = new Set<string>();
    return list.filter((p) => {
      const key = p.name.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personCfg.people, currentUserName, property.value]);

  const filteredPeople = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q)
    );
  }, [people, query]);

  const handleTogglePerson = (name: string) => {
    if (property.locked) return;
    if (isSingle) {
      onUpdateProperty({
        value: selectedNames[0] === name ? '' : name,
      });
      setOpen(false);
      return;
    }
    const next = selectedNames.includes(name)
      ? selectedNames.filter((n) => n !== name)
      : [...selectedNames, name];
    onUpdateProperty({ value: next });
  };

  const handleRemovePerson = (name: string) => {
    if (property.locked) return;
    onUpdateProperty({
      value: isSingle
        ? ''
        : selectedNames.filter((n) => n !== name),
    });
  };

  const handleInvite = () => {
    const emails = inviteEmails
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (emails.length === 0 || property.locked) return;
    const invited: PropertyPerson[] = emails.map((email) => {
      const rawName = email.includes('@') ? email.split('@')[0] : email;
      const name =
        rawName
          .split(/[._-]+/)
          .filter(Boolean)
          .map((part) =>
            part ? part.charAt(0).toUpperCase() + part.slice(1) : part
          )
          .join(' ') || email;
      return { name, email, access: inviteAccess };
    });
    const existingPeople = personCfg.people || [];
    const mergedPeople = [...existingPeople];
    for (const person of invited) {
      if (
        !mergedPeople.some(
          (p) => p.name.toLowerCase() === person.name.toLowerCase()
        )
      ) {
        mergedPeople.push(person);
      }
    }
    const invitedNames = invited.map((p) => p.name);
    const nextValue = isSingle
      ? invitedNames[0]
      : Array.from(new Set([...selectedNames, ...invitedNames]));
    onUpdateProperty({
      personConfig: { ...personCfg, people: mergedPeople },
      value: nextValue,
    });
    setInviteEmails('');
    setInviteMessage('');
    setInviteOpen(false);
    setAccessMenuOpen(false);
    if (isSingle) setOpen(false);
  };

  const selectedAccessLabel =
    PERSON_ACCESS_OPTIONS.find((o) => o.id === inviteAccess)?.label ||
    'Full access';

  return (
    <div ref={wrapRef} className="relative">
      <div
        onClick={() => {
          if (!property.locked) setOpen(!open);
        }}
        className="flex items-center flex-wrap gap-1.5 min-h-[26px] px-1.5 py-0.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
      >
        {selectedNames.length > 0 ? (
          selectedNames.map((name) => (
            <span
              key={name}
              className="group/person inline-flex items-center gap-1.5 text-xs text-neutral-700 dark:text-neutral-200"
            >
              <PersonAvatar name={name} size="sm" />
              <span>{name}</span>
              {!property.locked && (
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemovePerson(name);
                  }}
                  className="opacity-0 group-hover/person:opacity-70 hover:opacity-100 cursor-pointer"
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
        <div className="absolute left-0 top-8 z-50 flex items-start">
          <div className="w-[340px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none overflow-hidden">
            {/* Search header */}
            <div className="px-2.5 pt-2.5 pb-1.5">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search people or groups..."
                  className="w-full pl-7 pr-2 py-1.5 text-[13px] rounded-md bg-white dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500"
                />
              </div>
              <div className="px-1 pt-1.5 text-[11px] text-neutral-400">
                {isSingle
                  ? 'Select one person'
                  : 'Select as many as you like'}
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto px-1.5 pb-1.5">
              {filteredPeople.length > 0 ? (
                <>
                  <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
                    People
                  </div>
                  {filteredPeople.map((person) => {
                    const isYou =
                      person.name.toLowerCase() ===
                      currentUserName.toLowerCase();
                    const isSelected = selectedNames.includes(person.name);
                    return (
                      <button
                        key={person.name}
                        type="button"
                        onClick={() => handleTogglePerson(person.name)}
                        className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <PersonAvatar name={person.name} />
                          <span className="truncate">
                            {person.name}
                            {isYou && (
                              <span className="text-neutral-400"> (You)</span>
                            )}
                            {!isYou && person.email && (
                              <span className="text-neutral-400">
                                {' '}
                                · {person.email}
                              </span>
                            )}
                          </span>
                        </span>
                        {isSelected && (
                          <Check className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </>
              ) : (
                <div className="px-2 py-3 space-y-1">
                  <div className="text-[11px] font-medium text-neutral-400">
                    People
                  </div>
                  <div className="text-xs text-neutral-400">
                    No matches in {workspaceName}'s Space
                  </div>
                </div>
              )}
            </div>

            {/* Invite people row */}
            <div className="border-t border-neutral-100 dark:border-neutral-800 p-1.5">
              <button
                type="button"
                onClick={() => setInviteOpen(!inviteOpen)}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <UserPlus className="w-4 h-4 text-neutral-500" />
                  <span>Invite people</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
              </button>
            </div>
          </div>

          {/* Invite panel */}
          {inviteOpen && (
            <div className="ml-1.5 w-[320px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none overflow-hidden">
              <div className="px-3 pt-2.5 pb-1 text-[13px] font-medium">
                Invite and mention
              </div>
              <div className="p-2.5 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={inviteEmails}
                    onChange={(e) => setInviteEmails(e.target.value)}
                    placeholder="Add emails"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[13px] rounded-md bg-white dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500"
                  />
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setAccessMenuOpen(!accessMenuOpen)}
                      className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      <span>{selectedAccessLabel}</span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          accessMenuOpen ? 'rotate-90' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {accessMenuOpen && (
                  <div className="rounded-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden">
                    {PERSON_ACCESS_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setInviteAccess(opt.id);
                          setAccessMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer"
                      >
                        <span>
                          <span className="flex items-center gap-1.5 text-xs font-medium">
                            {opt.label}
                            {opt.plus && (
                              <span className="px-1 py-px rounded bg-neutral-100 dark:bg-neutral-800 text-[9px] font-semibold text-neutral-500">
                                Plus
                              </span>
                            )}
                          </span>
                          <span className="block text-[11px] text-neutral-400">
                            {opt.description}
                          </span>
                        </span>
                        {inviteAccess === opt.id && (
                          <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  rows={3}
                  value={inviteMessage}
                  onChange={(e) => setInviteMessage(e.target.value)}
                  placeholder="Add a message to your invite."
                  className="w-full px-2.5 py-1.5 text-xs rounded-md bg-white dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500 resize-none"
                />

                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800">
                  {(
                    [
                      { id: 'workspace', label: 'Add to Workspace' },
                      { id: 'page', label: 'Add to page only' },
                    ] as const
                  ).map((scope) => (
                    <button
                      key={scope.id}
                      type="button"
                      onClick={() => setInviteScope(scope.id)}
                      className={`flex-1 px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                        inviteScope === scope.id
                          ? 'bg-white dark:bg-[#252525] shadow-xs text-neutral-800 dark:text-neutral-100'
                          : 'text-neutral-500'
                      }`}
                    >
                      {scope.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={handleInvite}
                    disabled={!inviteEmails.trim()}
                    className="px-2.5 py-1.5 rounded-md text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Invite and bill as a Member
                  </button>
                  <button
                    type="button"
                    onClick={handleInvite}
                    disabled={!inviteEmails.trim()}
                    className="px-3 py-1.5 rounded-md bg-[#2383e2] hover:bg-[#1b6fc4] text-white text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Invite as a Guest
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ---------------- Files value cell + upload/link picker ---------------- */

interface FilesValueCellProps {
  property: PageProperty;
  onUpdateProperty: (updates: Partial<PageProperty>) => void;
}

export function getFileItems(value: any): FilePropertyItem[] {
  if (Array.isArray(value)) {
    return value
      .filter((v) => v && typeof v === 'object' && typeof v.url === 'string' && v.url)
      .map((v, idx) => ({
        id: String(v.id || `file-${idx}`),
        name: String(v.name || v.url),
        url: String(v.url),
        kind: (v.kind === 'image' || v.kind === 'link' ? v.kind : 'file') as
          | 'image'
          | 'file'
          | 'link',
        mime: v.mime,
        size: v.size,
      }));
  }
  const str = typeof value === 'string' ? value.trim() : '';
  if (!str) return [];
  return [
    {
      id: 'legacy-link',
      name: prettyNameFromUrl(str),
      url: str,
      kind: 'link',
    },
  ];
}

function prettyNameFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`
    );
    const base = decodeURIComponent(
      parsed.pathname.split('/').filter(Boolean).pop() || ''
    );
    return base || parsed.hostname;
  } catch {
    return rawUrl;
  }
}

function readFileAsDataUrl(file: File): Promise<FilePropertyItem> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name || 'Pasted image',
        url: String(reader.result || ''),
        kind: file.type.startsWith('image/') ? 'image' : 'file',
        mime: file.type || undefined,
        size: file.size,
      });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export const FilesValueCell: React.FC<FilesValueCellProps> = ({
  property,
  onUpdateProperty,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'upload' | 'link'>('upload');
  const [linkDraft, setLinkDraft] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const items = getFileItems(property.value);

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
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || []);
      if (files.length > 0) {
        e.preventDefault();
        void handleFiles(files);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    document.addEventListener('paste', onPaste);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('paste', onPaste);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, property.value]);

  const handleFiles = async (files: File[]) => {
    if (files.length === 0 || property.locked) return;
    try {
      const added = await Promise.all(files.map(readFileAsDataUrl));
      onUpdateProperty({
        value: [...getFileItems(property.value), ...added],
      });
    } catch {
      // Ignore failed reads; other files in the batch still complete above.
    }
  };

  const handleAddLink = () => {
    const trimmed = linkDraft.trim();
    if (!trimmed || property.locked) return;
    const url = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const item: FilePropertyItem = {
      id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: prettyNameFromUrl(url),
      url,
      kind: 'link',
    };
    onUpdateProperty({ value: [...items, item] });
    setLinkDraft('');
  };

  const handleRemoveItem = (id: string) => {
    if (property.locked) return;
    onUpdateProperty({ value: items.filter((i) => i.id !== id) });
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex items-center flex-wrap gap-1.5 min-h-[26px] px-1.5 py-0.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800">
        {items.length > 0 ? (
          <>
            {items.map((item) => (
              <span
                key={item.id}
                className="group/file inline-flex items-center gap-1.5 pl-1 pr-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-xs text-neutral-700 dark:text-neutral-200"
              >
                {item.kind === 'image' && item.url.startsWith('data:image') ? (
                  <img
                    src={item.url}
                    alt={item.name}
                    className="w-5 h-5 rounded object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
                  />
                ) : item.kind === 'link' ? (
                  <Link2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                ) : (
                  <Paperclip className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                )}
                <button
                  type="button"
                  onClick={() => window.open(item.url, '_blank', 'noopener')}
                  className="max-w-[160px] truncate hover:underline underline-offset-2 cursor-pointer"
                  title={item.name}
                >
                  {item.name}
                </button>
                {!property.locked && (
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => handleRemoveItem(item.id)}
                    className="opacity-0 group-hover/file:opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
            {!property.locked && (
              <button
                type="button"
                aria-label="Add a file or image"
                onClick={() => setOpen(!open)}
                className="w-6 h-6 rounded-md border border-dashed border-neutral-300 dark:border-neutral-600 flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (!property.locked) setOpen(!open);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-neutral-400 dark:text-neutral-500 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add a file or image</span>
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 top-8 z-50 w-[360px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none overflow-hidden">
          <div className="px-3 pt-2.5 pb-2 text-[13px] font-medium">
            Add a file or image
          </div>

          <div className="flex items-center gap-4 px-3 border-b border-neutral-100 dark:border-neutral-800">
            {(
              [
                { id: 'upload', label: 'Upload' },
                { id: 'link', label: 'Link' },
              ] as const
            ).map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setTab(tabItem.id)}
                className={`pb-1.5 text-[13px] cursor-pointer border-b-2 -mb-px ${
                  tab === tabItem.id
                    ? 'border-[#2383e2] text-neutral-800 dark:text-neutral-100 font-medium'
                    : 'border-transparent text-neutral-400 hover:text-neutral-600'
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          {tab === 'upload' ? (
            <div className="p-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  void handleFiles(Array.from(e.dataTransfer.files));
                }}
                className={`rounded-lg border border-dashed p-5 flex flex-col items-center gap-2 text-center transition-colors ${
                  dragOver
                    ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20'
                    : 'border-neutral-300 dark:border-neutral-600'
                }`}
              >
                <Upload className="w-6 h-6 text-neutral-400" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-md bg-[#2383e2] hover:bg-[#1b6fc4] text-white text-xs font-semibold cursor-pointer"
                >
                  Upload file
                </button>
                <div className="text-[11px] text-neutral-400">
                  Drag and drop, or Ctrl+V to paste an image
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFiles(Array.from(e.target.files || []));
                  e.target.value = '';
                }}
              />
            </div>
          ) : (
            <form
              className="p-3 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                handleAddLink();
              }}
            >
              <input
                type="text"
                autoFocus
                value={linkDraft}
                onChange={(e) => setLinkDraft(e.target.value)}
                placeholder="Paste a link..."
                className="flex-1 min-w-0 px-2.5 py-1.5 text-[13px] rounded-md bg-white dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={!linkDraft.trim()}
                className="px-3 py-1.5 rounded-md bg-[#2383e2] hover:bg-[#1b6fc4] text-white text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Add
              </button>
            </form>
          )}

          {items.length > 0 && (
            <div className="border-t border-neutral-100 dark:border-neutral-800 px-2 py-2 max-h-44 overflow-y-auto">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="group/fileitem flex items-center justify-between gap-2 px-1.5 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <span className="flex items-center gap-2 min-w-0 text-xs">
                    {item.kind === 'image' && item.url.startsWith('data:image') ? (
                      <img
                        src={item.url}
                        alt={item.name}
                        className="w-6 h-6 rounded object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
                      />
                    ) : item.kind === 'link' ? (
                      <Link2 className="w-4 h-4 text-neutral-400 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
                    )}
                    <span className="truncate">{item.name}</span>
                  </span>
                  {!property.locked && (
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => handleRemoveItem(item.id)}
                      className="p-0.5 rounded text-neutral-400 hover:text-red-500 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
