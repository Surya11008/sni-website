import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowUpRight,
  AtSign,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Clock,
  Copy,
  Edit3,
  Eye,
  GripVertical,
  Hash,
  Info,
  Languages,
  Link2,
  List,
  Loader,
  MapPin,
  MessageSquare,
  MousePointerClick,
  Paperclip,
  Phone,
  Plus,
  Search,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import type {
  Page,
  PageProperty,
  PagePropertyType,
  PropertyAutofillConfig,
  PropertyVisibility,
} from '../../types/notion';
import { useNotion } from '../../context/NotionContext';
import {
  DEFAULT_STATUS_OPTIONS,
  SelectValueCell,
  StatusValueCell,
} from './NotionPropertyOptions';
import {
  AUTOFILL_LANGUAGES,
  AutofillConfigModal,
  BAR_COLOR_STYLES,
  DEFAULT_DATE_CONFIG,
  DEFAULT_PERSON_CONFIG,
  PropertyEditPopover,
  formatDatePropertyValue,
  formatNumberPropertyValue,
  generateLocalAutofill,
} from './PagePropertyConfigModal';
import {
  DateValueCell,
  FilesValueCell,
  PersonValueCell,
  getPersonNames,
} from './PropertyValueEditors';
import {
  FormulaValueCell,
  RelationValueCell,
  RollupValueCell,
  getDatabaseColumns,
} from './AdvancedPropertyEditors';
import { FormulaEditorModal } from './FormulaEditorModal';

interface PagePropertiesProps {
  page: Page;
}

interface PropertyTypeDef {
  type: PagePropertyType;
  label: string;
  defaultName: string;
  section: 'Type' | 'Skills' | 'Connections';
  icon: React.FC<{ className?: string }>;
  defaultValue?: any;
}

const PROPERTY_TYPES: PropertyTypeDef[] = [
  { type: 'text', label: 'Text', defaultName: 'Text', section: 'Type', icon: AlignLeft, defaultValue: '' },
  { type: 'number', label: 'Number', defaultName: 'Number', section: 'Type', icon: Hash, defaultValue: '' },
  { type: 'select', label: 'Select', defaultName: 'Select', section: 'Type', icon: CircleDot, defaultValue: '' },
  { type: 'multi-select', label: 'Multi-select', defaultName: 'Multi-select', section: 'Type', icon: List, defaultValue: [] },
  { type: 'status', label: 'Status', defaultName: 'Status', section: 'Type', icon: Loader, defaultValue: 'Not started' },
  { type: 'date', label: 'Date', defaultName: 'Due date', section: 'Type', icon: Calendar, defaultValue: '' },
  { type: 'person', label: 'Person', defaultName: 'Assignee', section: 'Type', icon: Users, defaultValue: [] },
  { type: 'files', label: 'Files & media', defaultName: 'Files & media', section: 'Type', icon: Paperclip, defaultValue: [] },
  { type: 'checkbox', label: 'Checkbox', defaultName: 'Done', section: 'Type', icon: CheckSquare, defaultValue: false },
  { type: 'url', label: 'URL', defaultName: 'URL', section: 'Type', icon: Link2, defaultValue: '' },
  { type: 'email', label: 'Email', defaultName: 'Email', section: 'Type', icon: AtSign, defaultValue: '' },
  { type: 'phone', label: 'Phone', defaultName: 'Phone', section: 'Type', icon: Phone, defaultValue: '' },
  { type: 'formula', label: 'Formula', defaultName: 'Formula', section: 'Type', icon: Sigma, defaultValue: '' },
  { type: 'relation', label: 'Relation', defaultName: 'Relation', section: 'Type', icon: ArrowUpRight, defaultValue: '' },
  { type: 'rollup', label: 'Rollup', defaultName: 'Rollup', section: 'Type', icon: Search, defaultValue: '' },
  { type: 'created_time', label: 'Created time', defaultName: 'Created time', section: 'Type', icon: Clock },
  { type: 'created_by', label: 'Created by', defaultName: 'Created by', section: 'Type', icon: User },
  { type: 'last_edited_time', label: 'Last edited time', defaultName: 'Last edited time', section: 'Type', icon: Clock },
  { type: 'last_edited_by', label: 'Last edited by', defaultName: 'Last edited by', section: 'Type', icon: User },
  { type: 'button', label: 'Button', defaultName: 'Action', section: 'Type', icon: MousePointerClick, defaultValue: 'Run' },
  { type: 'place', label: 'Place', defaultName: 'Place', section: 'Type', icon: MapPin, defaultValue: '' },
  { type: 'id', label: 'ID', defaultName: 'ID', section: 'Type', icon: Hash },
];

const SKILL_ITEMS = [
  { label: 'Description', type: 'text' as PagePropertyType, icon: AlignLeft },
  { label: 'Files', type: 'files' as PagePropertyType, icon: Paperclip },
];

const CONNECTION_ITEMS = [
  { label: 'Google Drive File', badge: 'G', color: '#16a34a', type: 'url' as PagePropertyType },
  { label: 'Figma File', badge: 'F', color: '#a259ff', type: 'url' as PagePropertyType },
  { label: 'Zendesk Ticket', badge: 'Z', color: '#03363d', type: 'url' as PagePropertyType },
];

function prettyUrlText(raw: string): string {
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const path = decodeURIComponent(parsed.pathname);
    return path && path !== '/' ? `${parsed.hostname}${path}` : parsed.hostname;
  } catch {
    return raw;
  }
}

function getPropertyIcon(type: PagePropertyType) {
  if (type === 'priority') return CircleDot;
  if (type === 'tags') return List;
  return PROPERTY_TYPES.find((t) => t.type === type)?.icon || AlignLeft;
}

function isPropertyEmpty(prop: PageProperty): boolean {
  if (
    prop.type === 'created_time' ||
    prop.type === 'created_by' ||
    prop.type === 'last_edited_time' ||
    prop.type === 'last_edited_by' ||
    prop.type === 'id' ||
    prop.type === 'rollup' ||
    prop.type === 'button' ||
    prop.type === 'checkbox'
  ) {
    return false;
  }
  if (prop.type === 'date') {
    const v = prop.value as any;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return !String(v.start || '').trim();
    }
    return v === undefined || v === null || String(v).trim() === '';
  }
  if (Array.isArray(prop.value)) return prop.value.length === 0;
  return prop.value === undefined || prop.value === null || String(prop.value).trim() === '';
}

export const PageProperties: React.FC<PagePropertiesProps> = ({ page }) => {
  const { pages, settings, updatePage, createPage } = useNotion();

  const properties: PageProperty[] = page.properties || [];
  const [showHidden, setShowHidden] = useState(false);

  // Add / Edit property creator popover state
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingPropertyId, setEditingPropertyId] = useState<string | null>(null);
  const [newPropName, setNewPropName] = useState('');
  const [typeSearch, setTypeSearch] = useState('');
  const [showTypeSearch, setShowTypeSearch] = useState(false);
  const [creatorAutofillSub, setCreatorAutofillSub] = useState<'summarize' | 'translate' | null>(null);

  // Active row label action menu state
  const [activeMenuPropId, setActiveMenuPropId] = useState<string | null>(null);
  const [configEditPropId, setConfigEditPropId] = useState<string | null>(null);
  const [autofillModalPropId, setAutofillModalPropId] = useState<string | null>(null);
  const [formulaEditingPropId, setFormulaEditingPropId] = useState<string | null>(null);
  const [visibilitySubOpen, setVisibilitySubOpen] = useState(false);
  const [renamingPropId, setRenamingPropId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Inline value editing state
  const [editingValPropId, setEditingValPropId] = useState<string | null>(null);
  const [valDraft, setValDraft] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const creatorRef = useRef<HTMLDivElement>(null);
  const propMenuRef = useRef<HTMLDivElement>(null);
  const configEditRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!creatorOpen && !activeMenuPropId && !configEditPropId) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (creatorOpen && creatorRef.current && !creatorRef.current.contains(target)) {
        setCreatorOpen(false);
        setCreatorAutofillSub(null);
        setEditingPropertyId(null);
      }
      if (activeMenuPropId && propMenuRef.current && !propMenuRef.current.contains(target)) {
        setActiveMenuPropId(null);
        setVisibilitySubOpen(false);
      }
      if (configEditPropId && configEditRef.current && !configEditRef.current.contains(target)) {
        setConfigEditPropId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCreatorOpen(false);
        setCreatorAutofillSub(null);
        setEditingPropertyId(null);
        setActiveMenuPropId(null);
        setConfigEditPropId(null);
        setVisibilitySubOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [creatorOpen, activeMenuPropId, configEditPropId]);

  const handleAddAutofillProperty = (
    mode: 'summarize' | 'translate',
    styleOrLang: string
  ) => {
    const autofill: PropertyAutofillConfig =
      mode === 'summarize'
        ? {
            mode: 'summarize',
            style: styleOrLang as 'paragraph' | 'bullets' | 'one_liner',
          }
        : {
            mode: 'translate',
            language: styleOrLang,
          };
    const propName =
      newPropName.trim() ||
      (mode === 'summarize' ? 'AI Summary' : `Translate (${styleOrLang})`);
    const generated = generateLocalAutofill(page, autofill);
    const created: PageProperty = {
      id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: propName,
      type: 'text',
      value: generated,
      visibility: 'always_show',
      autofill,
    };
    commitProperties([...properties, created]);
    setCreatorOpen(false);
    setCreatorAutofillSub(null);
    setNewPropName('');
    setAutofillModalPropId(created.id);
  };

  const commitProperties = (next: PageProperty[]) => {
    updatePage(page.id, { properties: next });
  };

  const handleAddOrUpdateType = (
    type: PagePropertyType,
    presetName?: string,
    defaultVal?: any
  ) => {
    if (editingPropertyId) {
      const next = properties.map((p) =>
        p.id === editingPropertyId
          ? {
              ...p,
              name: newPropName.trim() || p.name,
              type,
              dateConfig:
                (type === 'date' ||
                  type === 'created_time' ||
                  type === 'last_edited_time') &&
                !p.dateConfig
                  ? { ...DEFAULT_DATE_CONFIG }
                  : p.dateConfig,
              personConfig:
                type === 'person' && !p.personConfig
                  ? { ...DEFAULT_PERSON_CONFIG }
                  : p.personConfig,
              urlConfig:
                type === 'url' && !p.urlConfig
                  ? { showFullUrl: true }
                  : p.urlConfig,
              formulaConfig:
                type === 'formula' && !p.formulaConfig
                  ? { expression: '' }
                  : p.formulaConfig,
              relationConfig:
                type === 'relation' && !p.relationConfig
                  ? { limit: 'no_limit' as const }
                  : p.relationConfig,
              rollupConfig:
                type === 'rollup' && !p.rollupConfig
                  ? { calculation: 'show_original' as const }
                  : p.rollupConfig,
            }
          : p
      );
      commitProperties(next);
      setCreatorOpen(false);
      setEditingPropertyId(null);
      return;
    }

    const typeDef = PROPERTY_TYPES.find((t) => t.type === type);
    const resolvedName =
      newPropName.trim() || presetName || typeDef?.defaultName || 'Property';
    const created: PageProperty = {
      id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: resolvedName,
      type,
      value: defaultVal !== undefined ? defaultVal : (typeDef?.defaultValue ?? ''),
      visibility: 'always_show',
      options:
        type === 'priority'
          ? ['High', 'Medium', 'Low']
          : type === 'tags'
            ? ['General', 'Priority', 'Follow-up']
            : undefined,
      optionItems:
        type === 'select' || type === 'multi-select' ? [] : undefined,
      statusOptions:
        type === 'status' ? DEFAULT_STATUS_OPTIONS : undefined,
      statusDisplayAs: type === 'status' ? 'select' : undefined,
      dateConfig:
        type === 'date' || type === 'created_time' || type === 'last_edited_time'
          ? { ...DEFAULT_DATE_CONFIG }
          : undefined,
      personConfig:
        type === 'person' ? { ...DEFAULT_PERSON_CONFIG } : undefined,
      urlConfig: type === 'url' ? { showFullUrl: true } : undefined,
      formulaConfig:
        type === 'formula' ? { expression: '' } : undefined,
      relationConfig:
        type === 'relation' ? { limit: 'no_limit' as const } : undefined,
      rollupConfig:
        type === 'rollup' ? { calculation: 'show_original' as const } : undefined,
    };
    commitProperties([...properties, created]);
    setCreatorOpen(false);
    setNewPropName('');
    setTypeSearch('');
    setShowTypeSearch(false);
  };

  const handleUpdatePropValue = (propId: string, value: any) => {
    commitProperties(
      properties.map((p) => (p.id === propId ? { ...p, value } : p))
    );
  };

  const handleDuplicateProp = (prop: PageProperty) => {
    const idx = properties.findIndex((p) => p.id === prop.id);
    const copy: PageProperty = {
      ...prop,
      id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${prop.name} (Copy)`,
    };
    const next = [...properties];
    next.splice(idx + 1, 0, copy);
    commitProperties(next);
    setActiveMenuPropId(null);
  };

  const handleDeleteProp = (propId: string) => {
    commitProperties(properties.filter((p) => p.id !== propId));
    setActiveMenuPropId(null);
  };

  const handleSetVisibility = (propId: string, vis: PropertyVisibility) => {
    commitProperties(
      properties.map((p) => (p.id === propId ? { ...p, visibility: vis } : p))
    );
    setVisibilitySubOpen(false);
    setActiveMenuPropId(null);
  };

  const filteredTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    if (!q) return PROPERTY_TYPES;
    return PROPERTY_TYPES.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q)
    );
  }, [typeSearch]);

  const hiddenCount = properties.filter(
    (p) =>
      p.visibility === 'always_hide' ||
      (p.visibility === 'hide_when_empty' && isPropertyEmpty(p))
  ).length;

  const visibleProperties = showHidden
    ? properties
    : properties.filter(
        (p) =>
          p.visibility !== 'always_hide' &&
          !(p.visibility === 'hide_when_empty' && isPropertyEmpty(p))
      );

  const isFullWidth =
    page.fullWidth !== undefined ? page.fullWidth : settings.fullWidth;

  const renderValueCell = (prop: PageProperty) => {
    const authorName = settings.name || 'Surya';
    const isEditing = editingValPropId === prop.id;

    const formatTimestampValue = (ts: number) => {
      const d = new Date(ts);
      if (!ts || Number.isNaN(d.getTime())) return '';
      const pad = (n: number) => String(n).padStart(2, '0');
      const start = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      return formatDatePropertyValue(
        {
          start,
          includeTime: true,
          startTime: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        },
        prop.dateConfig || DEFAULT_DATE_CONFIG
      );
    };

    if (prop.type === 'created_time') {
      return (
        <span className="text-xs text-neutral-600 dark:text-neutral-300">
          {formatTimestampValue(page.createdAt)}
        </span>
      );
    }

    if (prop.type === 'last_edited_time') {
      return (
        <span className="text-xs text-neutral-600 dark:text-neutral-300">
          {formatTimestampValue(page.updatedAt)}
        </span>
      );
    }

    if (prop.type === 'created_by' || prop.type === 'last_edited_by') {
      return (
        <div className="inline-flex items-center gap-1.5 text-xs text-neutral-700 dark:text-neutral-200">
          <span className="w-4.5 h-4.5 rounded-full border border-neutral-300 dark:border-neutral-600 flex items-center justify-center text-[10px] font-semibold">
            {authorName.charAt(0).toUpperCase()}
          </span>
          <span>{authorName}</span>
        </div>
      );
    }

    if (prop.type === 'id') {
      return (
        <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 font-mono text-[11px] text-neutral-600 dark:text-neutral-300">
          SNI-{page.id.slice(-4).toUpperCase()}
        </span>
      );
    }

    if (prop.type === 'rollup') {
      return (
        <RollupValueCell property={prop} properties={properties} pages={pages} />
      );
    }

    if (prop.type === 'formula') {
      return (
        <FormulaValueCell
          property={prop}
          ctx={{ properties, page, pages, settingsName: authorName }}
          onOpenEditor={() => setFormulaEditingPropId(prop.id)}
        />
      );
    }

    if (prop.type === 'relation') {
      return (
        <RelationValueCell
          property={prop}
          pages={pages}
          onUpdateProperty={(updates) => {
            commitProperties(
              properties.map((p) =>
                p.id === prop.id ? { ...p, ...updates } : p
              )
            );
          }}
          onCreateDatabase={() =>
            createPage(null, 'Untitled database', 'board')
          }
          onUpdatePage={updatePage}
        />
      );
    }

    if (prop.type === 'checkbox') {
      return (
        <button
          type="button"
          onClick={() => handleUpdatePropValue(prop.id, !prop.value)}
          className={`w-4 h-4 rounded border flex items-center justify-center transition-colors cursor-pointer ${
            prop.value
              ? 'bg-[#2383e2] border-[#2383e2] text-white'
              : 'border-neutral-300 dark:border-neutral-600 hover:border-neutral-500'
          }`}
        >
          {prop.value && <Check className="w-3 h-3" />}
        </button>
      );
    }

    if (prop.type === 'status') {
      return (
        <StatusValueCell
          property={prop}
          onUpdateProperty={(updates) => {
            commitProperties(
              properties.map((p) =>
                p.id === prop.id ? { ...p, ...updates } : p
              )
            );
          }}
        />
      );
    }

    if (
      prop.type === 'select' ||
      prop.type === 'priority' ||
      prop.type === 'multi-select' ||
      prop.type === 'tags'
    ) {
      return (
        <SelectValueCell
          property={prop}
          isMulti={prop.type === 'multi-select' || prop.type === 'tags'}
          onUpdateProperty={(updates) => {
            commitProperties(
              properties.map((p) =>
                p.id === prop.id ? { ...p, ...updates } : p
              )
            );
          }}
        />
      );
    }

    if (prop.type === 'date') {
      return (
        <DateValueCell
          property={prop}
          onUpdateProperty={(updates) => {
            commitProperties(
              properties.map((p) =>
                p.id === prop.id ? { ...p, ...updates } : p
              )
            );
          }}
        />
      );
    }

    if (prop.type === 'button') {
      return (
        <button
          type="button"
          onClick={() => {
            const label = prop.value || 'Action triggered';
            window.dispatchEvent(
              new CustomEvent('sni:open-comment', {
                detail: { quote: `[${prop.name}: ${label}]` },
              })
            );
          }}
          className="px-2.5 py-0.5 rounded-md bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-medium text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 cursor-pointer"
        >
          {String(prop.value || 'Run')}
        </button>
      );
    }

    if (prop.type === 'person') {
      return (
        <PersonValueCell
          property={prop}
          currentUserName={authorName}
          workspaceName={settings.name || 'SNI'}
          onUpdateProperty={(updates) => {
            commitProperties(
              properties.map((p) =>
                p.id === prop.id ? { ...p, ...updates } : p
              )
            );
          }}
        />
      );
    }

    if (prop.type === 'files') {
      return (
        <FilesValueCell
          property={prop}
          onUpdateProperty={(updates) => {
            commitProperties(
              properties.map((p) =>
                p.id === prop.id ? { ...p, ...updates } : p
              )
            );
          }}
        />
      );
    }

    if (prop.type === 'number' && !isEditing) {
      const cfg = prop.numberConfig;
      const strVal = String(prop.value ?? '');
      const formatted = formatNumberPropertyValue(prop.value, cfg);
      const showAs = cfg?.showAs || 'number';
      const numVal = Number(prop.value);
      const divideBy = Math.max(1, cfg?.divideBy || 100);
      const pct = Number.isNaN(numVal)
        ? 0
        : Math.max(0, Math.min(100, (numVal / divideBy) * 100));
      const colorStyle = BAR_COLOR_STYLES[cfg?.color || 'green'];
      const showNumber = cfg?.showNumber !== false;

      if (!strVal) {
        return (
          <button
            type="button"
            onClick={() => {
              setValDraft('');
              setEditingValPropId(prop.id);
            }}
            className="text-xs px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400 dark:text-neutral-500 cursor-pointer"
          >
            Empty
          </button>
        );
      }

      return (
        <button
          type="button"
          onClick={() => {
            setValDraft(strVal);
            setEditingValPropId(prop.id);
          }}
          className="inline-flex items-center gap-2.5 text-xs px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 cursor-pointer"
        >
          {showAs === 'bar' && (
            <>
              {showNumber && <span className="font-medium tabular-nums">{formatted}</span>}
              <span className="w-24 h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                <span
                  className={`block h-full rounded-full transition-all ${colorStyle.fillClass}`}
                  style={{ width: `${pct}%` }}
                />
              </span>
            </>
          )}
          {showAs === 'ring' && (
            <>
              {showNumber && <span className="font-medium tabular-nums">{formatted}</span>}
              <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 -rotate-90 shrink-0">
                <circle
                  cx="12"
                  cy="12"
                  r="8"
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth="3"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="8"
                  fill="none"
                  stroke={colorStyle.stroke}
                  strokeWidth="3"
                  strokeDasharray="50.26"
                  strokeDashoffset={50.26 - (pct / 100) * 50.26}
                  strokeLinecap="round"
                />
              </svg>
            </>
          )}
          {showAs === 'number' && <span className="tabular-nums">{formatted}</span>}
        </button>
      );
    }

    // Default inline editable value (`text`, `number`, `url`, `email`, `phone`, `place`)
    if (isEditing) {
      return (
        <input
          type={prop.type === 'number' ? 'number' : 'text'}
          autoFocus
          value={valDraft}
          onChange={(e) => setValDraft(e.target.value)}
          onBlur={() => {
            handleUpdatePropValue(prop.id, valDraft);
            setEditingValPropId(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              handleUpdatePropValue(prop.id, valDraft);
              setEditingValPropId(null);
            } else if (e.key === 'Escape') {
              setEditingValPropId(null);
            }
          }}
          placeholder={`Enter ${prop.name.toLowerCase()}...`}
          className="w-full max-w-sm px-2 py-0.5 rounded border border-blue-500 bg-white dark:bg-[#1e1e1e] text-xs outline-hidden text-neutral-800 dark:text-neutral-100"
        />
      );
    }

    const strVal = String(prop.value ?? '');
    const displayText =
      prop.type === 'url' &&
      strVal &&
      !(prop.urlConfig?.showFullUrl ?? true)
        ? prettyUrlText(strVal)
        : strVal;
    return (
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => {
            setValDraft(strVal);
            setEditingValPropId(prop.id);
          }}
          className={`text-xs truncate px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left cursor-pointer ${
            strVal
              ? 'text-neutral-700 dark:text-neutral-200'
              : 'text-neutral-400 dark:text-neutral-500'
          }`}
        >
          {displayText || 'Empty'}
        </button>
        {strVal && prop.type === 'url' && (
          <a
            href={strVal.startsWith('http') ? strVal : `https://${strVal}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-neutral-400 hover:text-blue-600 shrink-0"
            title="Open link"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        )}
        {strVal && prop.type === 'email' && (
          <a
            href={`mailto:${strVal}`}
            className="text-neutral-400 hover:text-blue-600 shrink-0"
            title="Send email"
            onClick={(e) => e.stopPropagation()}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        )}
        {strVal && prop.type === 'phone' && (
          <a
            href={`tel:${strVal}`}
            className="text-neutral-400 hover:text-blue-600 shrink-0"
            title="Call"
            onClick={(e) => e.stopPropagation()}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    );
  };

  return (
    <div
      className={`mx-auto px-6 sm:px-16 transition-all mb-3 ${
        isFullWidth ? 'max-w-full' : 'max-w-4xl'
      }`}
    >
      {/* Existing Properties Table */}
      {visibleProperties.length > 0 && (
        <div className="space-y-0.5 mb-1.5">
          {visibleProperties.map((prop, rowIdx) => {
            const IconComp = getPropertyIcon(prop.type);
            const isMenuOpen = activeMenuPropId === prop.id;
            const isRenaming = renamingPropId === prop.id;

            return (
              <div
                key={prop.id}
                draggable={!page.isLocked}
                onDragStart={() => setDragIndex(rowIdx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex === null || dragIndex === rowIdx) return;
                  const next = [...properties];
                  const fromReal = next.findIndex(
                    (p) => p.id === visibleProperties[dragIndex]?.id
                  );
                  const toReal = next.findIndex((p) => p.id === prop.id);
                  if (fromReal !== -1 && toReal !== -1) {
                    const [moved] = next.splice(fromReal, 1);
                    next.splice(toReal, 0, moved);
                    commitProperties(next);
                  }
                  setDragIndex(null);
                }}
                className="group relative grid grid-cols-[160px_1fr] sm:grid-cols-[180px_1fr] items-center gap-2 py-0.5 rounded-md"
              >
                {/* Left Property Label */}
                <div className="relative">
                  {isRenaming ? (
                    <input
                      type="text"
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => {
                        if (renameDraft.trim()) {
                          commitProperties(
                            properties.map((p) =>
                              p.id === prop.id
                                ? { ...p, name: renameDraft.trim() }
                                : p
                            )
                          );
                        }
                        setRenamingPropId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (renameDraft.trim()) {
                            commitProperties(
                              properties.map((p) =>
                                p.id === prop.id
                                  ? { ...p, name: renameDraft.trim() }
                                  : p
                              )
                            );
                          }
                          setRenamingPropId(null);
                        } else if (e.key === 'Escape') {
                          setRenamingPropId(null);
                        }
                      }}
                      className="w-full px-2 py-1 text-xs rounded-md border border-blue-500 bg-white dark:bg-[#1e1e1e] outline-hidden"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMenuPropId(isMenuOpen ? null : prop.id);
                        setVisibilitySubOpen(false);
                      }}
                      className={`w-full flex items-center gap-1.5 px-2 py-1 rounded-md text-xs text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors text-left cursor-pointer ${
                        isMenuOpen ? 'bg-neutral-100 dark:bg-neutral-800' : ''
                      }`}
                    >
                      <GripVertical className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 -ml-1 shrink-0" />
                      <IconComp className="w-3.5 h-3.5 shrink-0 text-neutral-400" />
                      <span className="truncate">{prop.name}</span>
                    </button>
                  )}

                  {/* Property Action Popover (Rename, Edit property, Comment, Visibility, Duplicate, Delete) */}
                  {isMenuOpen && (
                    <div
                      ref={propMenuRef}
                      className="absolute left-0 top-8 z-50 w-56 rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-1.5 text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setRenameDraft(prop.name);
                          setRenamingPropId(prop.id);
                          setActiveMenuPropId(null);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Rename</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveMenuPropId(null);
                          setConfigEditPropId(prop.id);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Edit property</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveMenuPropId(null);
                          window.dispatchEvent(
                            new CustomEvent('sni:open-comment', {
                              detail: {
                                quote: `${prop.name}: ${String(prop.value || 'Empty')}`,
                              },
                            })
                          );
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Comment</span>
                      </button>

                      <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                      {/* Property visibility submenu */}
                      <div className="relative">
                        <button
                          type="button"
                          onMouseEnter={() => setVisibilitySubOpen(true)}
                          onClick={() =>
                            setVisibilitySubOpen(!visibilitySubOpen)
                          }
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            <Eye className="w-3.5 h-3.5 text-neutral-500" />
                            <span>Property visibility</span>
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                        </button>

                        {visibilitySubOpen && (
                          <div className="absolute left-full top-0 ml-1.5 w-44 rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-1.5 text-[13px] z-60">
                            {(
                              [
                                { id: 'always_show', label: 'Always show' },
                                {
                                  id: 'hide_when_empty',
                                  label: 'Hide when empty',
                                },
                                { id: 'always_hide', label: 'Always hide' },
                              ] as const
                            ).map((vis) => {
                              const currentVis =
                                prop.visibility || 'always_show';
                              return (
                                <button
                                  key={vis.id}
                                  type="button"
                                  onClick={() =>
                                    handleSetVisibility(prop.id, vis.id)
                                  }
                                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                                >
                                  <span>{vis.label}</span>
                                  {currentVis === vis.id && (
                                    <Check className="w-3.5 h-3.5 text-blue-600" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDuplicateProp(prop)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                      >
                        <Copy className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Duplicate property</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteProp(prop.id)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 text-left"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete property</span>
                      </button>
                    </div>
                  )}

                  {/* Rich Property Configuration Editor Popover (Edit property) */}
                  {configEditPropId === prop.id && (
                    <div ref={configEditRef} className="absolute left-0 top-8 z-50">
                      <PropertyEditPopover
                        property={prop}
                        typeItems={PROPERTY_TYPES}
                        onUpdate={(updates) => {
                          const nextUpdates: Partial<PageProperty> = {
                            ...updates,
                          };
                          if (
                            prop.type === 'person' &&
                            updates.personConfig?.defaultValue ===
                              'created_by' &&
                            getPersonNames(prop.value).length === 0
                          ) {
                            const creatorName = settings.name || 'Surya';
                            nextUpdates.value =
                              (updates.personConfig.limit || 'no_limit') ===
                              '1_person'
                                ? creatorName
                                : [creatorName];
                          }
                          if (
                            nextUpdates.type === 'date' &&
                            !prop.dateConfig
                          ) {
                            nextUpdates.dateConfig = {
                              ...DEFAULT_DATE_CONFIG,
                            };
                          }
                          if (
                            (nextUpdates.type === 'created_time' ||
                              nextUpdates.type === 'last_edited_time') &&
                            !prop.dateConfig
                          ) {
                            nextUpdates.dateConfig = {
                              ...DEFAULT_DATE_CONFIG,
                            };
                          }
                          if (
                            nextUpdates.type === 'person' &&
                            !prop.personConfig
                          ) {
                            nextUpdates.personConfig = {
                              ...DEFAULT_PERSON_CONFIG,
                            };
                          }
                          if (
                            nextUpdates.type === 'url' &&
                            !prop.urlConfig
                          ) {
                            nextUpdates.urlConfig = { showFullUrl: true };
                          }
                          if (
                            nextUpdates.type === 'formula' &&
                            !prop.formulaConfig
                          ) {
                            nextUpdates.formulaConfig = { expression: '' };
                          }
                          if (
                            nextUpdates.type === 'relation' &&
                            !prop.relationConfig
                          ) {
                            nextUpdates.relationConfig = { limit: 'no_limit' };
                          }
                          if (
                            nextUpdates.type === 'rollup' &&
                            !prop.rollupConfig
                          ) {
                            nextUpdates.rollupConfig = {
                              calculation: 'show_original',
                            };
                          }
                          commitProperties(
                            properties.map((p) =>
                              p.id === prop.id ? { ...p, ...nextUpdates } : p
                            )
                          );
                        }}
                        onDuplicate={() => {
                          handleDuplicateProp(prop);
                          setConfigEditPropId(null);
                        }}
                        onDelete={() => {
                          handleDeleteProp(prop.id);
                          setConfigEditPropId(null);
                        }}
                        onOpenAutofill={() => {
                          setConfigEditPropId(null);
                          setAutofillModalPropId(prop.id);
                        }}
                        onClose={() => setConfigEditPropId(null)}
                        onEditFormula={() => {
                          setConfigEditPropId(null);
                          setFormulaEditingPropId(prop.id);
                        }}
                        relationDatabases={pages
                          .filter((p) => p.viewMode === 'board' && !p.isArchived)
                          .map((p) => ({
                            id: p.id,
                            name: p.title || 'Untitled database',
                            icon: p.icon,
                            isCurrent: p.id === page.id,
                          }))}
                        rollupRelationOptions={properties.filter(
                          (p) => p.type === 'relation'
                        )}
                        rollupTargetOptions={(() => {
                          const relProp = properties.find(
                            (p) =>
                              p.id === prop.rollupConfig?.relationPropertyId
                          );
                          const dbId = relProp?.relationConfig?.databaseId;
                          const dbPage = dbId
                            ? pages.find((p) => p.id === dbId)
                            : undefined;
                          return getDatabaseColumns(dbPage).map((c) => ({
                            id: c.id,
                            name: c.name,
                            type: c.type,
                          }));
                        })()}
                      />
                    </div>
                  )}
                </div>

                {/* Right Value Cell */}
                <div className="min-w-0 py-0.5">{renderValueCell(prop)}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Hidden properties toggle + Add a property button */}
      <div className="relative flex items-center gap-3 pb-2 border-b border-neutral-100 dark:border-neutral-800/80">
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setShowHidden(!showHidden)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                showHidden ? 'rotate-180' : ''
              }`}
            />
            <span>
              {showHidden
                ? 'Hide properties'
                : `${hiddenCount} more ${hiddenCount === 1 ? 'property' : 'properties'}`}
            </span>
          </button>
        )}

        {!page.isLocked && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setEditingPropertyId(null);
                setNewPropName('');
                setTypeSearch('');
                setShowTypeSearch(false);
                setCreatorOpen(!creatorOpen);
              }}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer select-none"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add a property</span>
            </button>

            {/* Notion Add / Edit Property Popover */}
            {creatorOpen && (
              <div
                ref={creatorRef}
                className="absolute left-0 top-8 z-50 flex items-start"
              >
                <div className="w-[268px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none">
                  {/* Property name bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddOrUpdateType('text');
                    }}
                    className="p-2 pb-1.5 flex items-center gap-1.5"
                  >
                    <span className="w-7 h-7 rounded-md border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-500 shrink-0">
                      <AlignLeft className="w-3.5 h-3.5" />
                    </span>
                    <input
                      type="text"
                      autoFocus
                      value={newPropName}
                      onChange={(e) => setNewPropName(e.target.value)}
                      placeholder="Property name"
                      className="flex-1 px-2.5 py-1 text-[13px] rounded-md bg-white dark:bg-[#1e1e1e] border border-blue-500/80 ring-2 ring-blue-500/20 outline-hidden"
                    />
                  </form>

                  {/* Scrollable Autofill / Type / Skills / Connections list */}
                  <div className="max-h-[360px] overflow-y-auto px-1.5 pb-2">
                    {!typeSearch.trim() && (
                      <>
                        <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
                          AI Autofill
                        </div>
                        <button
                          type="button"
                          onMouseEnter={() => setCreatorAutofillSub('summarize')}
                          onClick={() =>
                            setCreatorAutofillSub(
                              creatorAutofillSub === 'summarize' ? null : 'summarize'
                            )
                          }
                          className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md transition-colors cursor-pointer ${
                            creatorAutofillSub === 'summarize'
                              ? 'bg-neutral-100 dark:bg-neutral-800'
                              : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Sparkles className="w-4 h-4 text-neutral-500" />
                            <span>Summarize</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                              Basic
                            </span>
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                        </button>

                        <button
                          type="button"
                          onMouseEnter={() => setCreatorAutofillSub('translate')}
                          onClick={() =>
                            setCreatorAutofillSub(
                              creatorAutofillSub === 'translate' ? null : 'translate'
                            )
                          }
                          className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md transition-colors cursor-pointer ${
                            creatorAutofillSub === 'translate'
                              ? 'bg-neutral-100 dark:bg-neutral-800'
                              : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Languages className="w-4 h-4 text-neutral-500" />
                            <span>Translate</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                              Basic
                            </span>
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                        </button>

                        <div className="my-1.5 border-t border-neutral-100 dark:border-neutral-800" />
                      </>
                    )}

                    <div className="px-2 py-1 flex items-center justify-between text-[11px] font-medium text-neutral-400">
                    <span className="flex items-center gap-1.5">
                      <span>Type</span>
                      <button
                        type="button"
                        onClick={() => setShowTypeSearch(!showTypeSearch)}
                        className="p-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        title="Search property types"
                      >
                        <Search className="w-3 h-3" />
                      </button>
                    </span>
                  </div>

                  {showTypeSearch && (
                    <div className="px-1.5 pb-1.5">
                      <input
                        type="text"
                        value={typeSearch}
                        onChange={(e) => setTypeSearch(e.target.value)}
                        placeholder="Search type..."
                        className="w-full px-2 py-1 text-xs rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#1e1e1e] outline-hidden"
                      />
                    </div>
                  )}

                  <div className="space-y-0.5">
                    {filteredTypes.map((def) => {
                      const Icon = def.icon;
                      return (
                        <button
                          key={def.type}
                          type="button"
                          onClick={() => handleAddOrUpdateType(def.type)}
                          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors cursor-pointer"
                        >
                          <Icon className="w-4 h-4 text-neutral-500 shrink-0" />
                          <span>{def.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {!typeSearch.trim() && (
                    <>
                      <div className="my-1.5 border-t border-neutral-100 dark:border-neutral-800" />
                      <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
                        Skills
                      </div>
                      {SKILL_ITEMS.map((sk) => {
                        const Icon = sk.icon;
                        return (
                          <button
                            key={sk.label}
                            type="button"
                            onClick={() =>
                              handleAddOrUpdateType(sk.type, sk.label, '')
                            }
                            className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors cursor-pointer"
                          >
                            <Icon className="w-4 h-4 text-neutral-500 shrink-0" />
                            <span>{sk.label}</span>
                          </button>
                        );
                      })}

                      <div className="my-1.5 border-t border-neutral-100 dark:border-neutral-800" />
                      <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
                        Connections
                      </div>
                      {CONNECTION_ITEMS.map((conn) => (
                        <button
                          key={conn.label}
                          type="button"
                          onClick={() =>
                            handleAddOrUpdateType(conn.type, conn.label, '')
                          }
                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className="w-4 h-4 rounded-[4px] text-white text-[9px] font-bold flex items-center justify-center shrink-0"
                              style={{ backgroundColor: conn.color }}
                            >
                              {conn.badge}
                            </span>
                            <span>{conn.label}</span>
                          </span>
                          <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                        </button>
                      ))}
                    </>
                  )}
                  </div>
                </div>

                {/* Autofill Creator Submenu (Paragraph/Bullets/One-liner or Languages) */}
                {creatorAutofillSub && (
                  <div className="ml-1.5 mt-8 w-48 max-h-72 overflow-y-auto rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-1 text-[13px] text-[#37352f] dark:text-[#ebebeb]">
                    {creatorAutofillSub === 'summarize'
                      ? (
                          [
                            { id: 'paragraph', label: 'Paragraph' },
                            { id: 'bullets', label: 'Bullets' },
                            { id: 'one_liner', label: 'One-liner' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              handleAddAutofillProperty('summarize', opt.id)
                            }
                            className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
                          >
                            {opt.label}
                          </button>
                        ))
                      : AUTOFILL_LANGUAGES.map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            onClick={() =>
                              handleAddAutofillProperty('translate', lang)
                            }
                            className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
                          >
                            {lang}
                          </button>
                        ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Autofill Configuration Split Modal */}
      {autofillModalPropId &&
        (() => {
          const targetProp = properties.find((p) => p.id === autofillModalPropId);
          if (!targetProp) return null;
          return (
            <AutofillConfigModal
              page={page}
              property={targetProp}
              onSaveAndRun={(cfg, val) => {
                commitProperties(
                  properties.map((p) =>
                    p.id === targetProp.id
                      ? { ...p, autofill: cfg, value: val }
                      : p
                  )
                );
                setAutofillModalPropId(null);
              }}
              onClose={() => setAutofillModalPropId(null)}
            />
          );
        })()}

      {/* Edit Formula Modal */}
      {formulaEditingPropId &&
        (() => {
          const targetProp = properties.find(
            (p) => p.id === formulaEditingPropId
          );
          if (!targetProp) return null;
          return (
            <FormulaEditorModal
              property={targetProp}
              ctx={{
                properties,
                page,
                pages,
                settingsName: settings.name || 'Surya',
              }}
              onSave={(expression) => {
                commitProperties(
                  properties.map((p) =>
                    p.id === targetProp.id
                      ? { ...p, formulaConfig: { expression } }
                      : p
                  )
                );
                setFormulaEditingPropId(null);
              }}
              onClose={() => setFormulaEditingPropId(null)}
            />
          );
        })()}
    </div>
  );
};
