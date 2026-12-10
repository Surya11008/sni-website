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
  X,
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
  AUTOFILL_LANGUAGES,
  AutofillConfigModal,
  BAR_COLOR_STYLES,
  PropertyEditPopover,
  formatNumberPropertyValue,
  generateLocalAutofill,
} from './PagePropertyConfigModal';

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
  { type: 'multi-select', label: 'Multi-select', defaultName: 'Tags', section: 'Type', icon: List, defaultValue: [] },
  { type: 'status', label: 'Status', defaultName: 'Status', section: 'Type', icon: Loader, defaultValue: 'Not started' },
  { type: 'date', label: 'Date', defaultName: 'Due date', section: 'Type', icon: Calendar, defaultValue: '' },
  { type: 'person', label: 'Person', defaultName: 'Assignee', section: 'Type', icon: Users, defaultValue: '' },
  { type: 'files', label: 'Files & media', defaultName: 'Files & media', section: 'Type', icon: Paperclip, defaultValue: '' },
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

const STATUS_OPTIONS = [
  { label: 'Not started', dot: 'bg-neutral-400', badge: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300' },
  { label: 'In progress', dot: 'bg-blue-500', badge: 'bg-[#e7f3f8] text-[#1f5f8b] dark:bg-[#1f3344] dark:text-[#7ec0ee]' },
  { label: 'Done', dot: 'bg-emerald-500', badge: 'bg-[#edf3ec] text-[#2c6648] dark:bg-[#24382d] dark:text-[#7ac79d]' },
];

const SELECT_PILL_CLASSES = [
  'bg-[#e7f3f8] text-[#28638a] dark:bg-[#1f3344] dark:text-[#7ec0ee]',
  'bg-[#fbf3db] text-[#8f6415] dark:bg-[#403721] dark:text-[#f0c75e]',
  'bg-[#edf3ec] text-[#2c6648] dark:bg-[#24382d] dark:text-[#7ac79d]',
  'bg-[#f6f3f9] text-[#6d4591] dark:bg-[#33293f] dark:text-[#be9ee6]',
  'bg-[#fdebec] text-[#a1302b] dark:bg-[#412627] dark:text-[#f08b85]',
  'bg-[#fbecdd] text-[#a25207] dark:bg-[#422e22] dark:text-[#f0a565]',
];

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
  if (Array.isArray(prop.value)) return prop.value.length === 0;
  return prop.value === undefined || prop.value === null || String(prop.value).trim() === '';
}

export const PageProperties: React.FC<PagePropertiesProps> = ({ page }) => {
  const { pages, settings, updatePage, setActivePageId } = useNotion();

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
  const [visibilitySubOpen, setVisibilitySubOpen] = useState(false);
  const [renamingPropId, setRenamingPropId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Inline value editing state
  const [editingValPropId, setEditingValPropId] = useState<string | null>(null);
  const [valDraft, setValDraft] = useState('');
  const [tagDraft, setTagDraft] = useState('');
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
        type === 'select' || type === 'priority'
          ? ['High', 'Medium', 'Low']
          : type === 'multi-select' || type === 'tags'
            ? ['General', 'Priority', 'Follow-up']
            : undefined,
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

    if (prop.type === 'created_time') {
      return (
        <span className="text-xs text-neutral-600 dark:text-neutral-300">
          {new Date(page.createdAt).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}
        </span>
      );
    }

    if (prop.type === 'last_edited_time') {
      return (
        <span className="text-xs text-neutral-600 dark:text-neutral-300">
          {new Date(page.updatedAt).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}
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
      const childCount = pages.filter((p) => p.parentId === page.id && !p.isArchived).length;
      return (
        <span className="text-xs text-neutral-600 dark:text-neutral-300">
          {childCount} linked {childCount === 1 ? 'subpage' : 'subpages'}
        </span>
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
      const current = String(prop.value || 'Not started');
      const currentOpt =
        STATUS_OPTIONS.find((s) => s.label === current) || STATUS_OPTIONS[0];
      return (
        <div className="relative inline-flex items-center">
          <button
            type="button"
            onClick={() => {
              const idx = STATUS_OPTIONS.findIndex((s) => s.label === current);
              const next = STATUS_OPTIONS[(idx + 1) % STATUS_OPTIONS.length];
              handleUpdatePropValue(prop.id, next.label);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium cursor-pointer transition-opacity hover:opacity-85 ${currentOpt.badge}`}
            title="Click to cycle status"
          >
            <span className={`w-2 h-2 rounded-full ${currentOpt.dot}`} />
            <span>{currentOpt.label}</span>
          </button>
        </div>
      );
    }

    if (prop.type === 'select' || prop.type === 'priority') {
      const opts = prop.options || ['High', 'Medium', 'Low'];
      return (
        <select
          value={String(prop.value || '')}
          onChange={(e) => handleUpdatePropValue(prop.id, e.target.value)}
          className="text-xs bg-transparent rounded-md px-2 py-0.5 border border-transparent hover:border-neutral-200 dark:hover:border-neutral-700 outline-hidden cursor-pointer text-neutral-700 dark:text-neutral-200"
        >
          <option value="">Empty</option>
          {opts.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    if (prop.type === 'multi-select' || prop.type === 'tags') {
      const list: string[] = Array.isArray(prop.value) ? prop.value : [];
      return (
        <div className="flex items-center flex-wrap gap-1.5">
          {list.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
                SELECT_PILL_CLASSES[idx % SELECT_PILL_CLASSES.length]
              }`}
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() =>
                  handleUpdatePropValue(
                    prop.id,
                    list.filter((_, i) => i !== idx)
                  )
                }
                className="opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {isEditing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = tagDraft.trim();
                if (trimmed && !list.includes(trimmed)) {
                  handleUpdatePropValue(prop.id, [...list, trimmed]);
                }
                setTagDraft('');
                setEditingValPropId(null);
              }}
              className="inline-flex"
            >
              <input
                type="text"
                autoFocus
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onBlur={() => setEditingValPropId(null)}
                placeholder="Add option..."
                className="px-2 py-0.5 rounded border border-blue-500 bg-white dark:bg-[#1e1e1e] text-xs outline-hidden w-28"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setTagDraft('');
                setEditingValPropId(prop.id);
              }}
              className="text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 px-1 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {list.length === 0 ? 'Empty' : '+ Add'}
            </button>
          )}
        </div>
      );
    }

    if (prop.type === 'date') {
      return (
        <input
          type="date"
          value={String(prop.value || '')}
          onChange={(e) => handleUpdatePropValue(prop.id, e.target.value)}
          className="text-xs bg-transparent text-neutral-700 dark:text-neutral-200 rounded px-1.5 py-0.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 outline-hidden cursor-pointer"
        />
      );
    }

    if (prop.type === 'relation') {
      const linked = pages.find((p) => p.id === prop.value && !p.isArchived);
      if (isEditing) {
        return (
          <select
            autoFocus
            value={String(prop.value || '')}
            onBlur={() => setEditingValPropId(null)}
            onChange={(e) => {
              handleUpdatePropValue(prop.id, e.target.value);
              setEditingValPropId(null);
            }}
            className="text-xs bg-white dark:bg-[#1e1e1e] border border-blue-500 rounded px-2 py-0.5 outline-hidden"
          >
            <option value="">Empty</option>
            {pages
              .filter((p) => !p.isArchived && p.id !== page.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.icon || '📄'} {p.title || 'Untitled'}
                </option>
              ))}
          </select>
        );
      }
      return (
        <div className="flex items-center gap-2">
          {linked ? (
            <button
              type="button"
              onClick={() => setActivePageId(linked.id)}
              className="inline-flex items-center gap-1 text-xs underline decoration-neutral-300 dark:decoration-neutral-600 underline-offset-2 text-neutral-800 dark:text-neutral-200 cursor-pointer"
            >
              <span>{linked.icon || '📄'}</span>
              <span>{linked.title || 'Untitled'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setEditingValPropId(prop.id)}
              className="text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
            >
              Empty
            </button>
          )}
          {linked && (
            <button
              type="button"
              onClick={() => setEditingValPropId(prop.id)}
              className="text-[11px] text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              Change
            </button>
          )}
        </div>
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
      const displayVal = String(prop.value || '');
      if (isEditing) {
        return (
          <input
            type="text"
            autoFocus
            value={valDraft}
            onChange={(e) => setValDraft(e.target.value)}
            onBlur={() => {
              handleUpdatePropValue(prop.id, valDraft.trim());
              setEditingValPropId(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleUpdatePropValue(prop.id, valDraft.trim());
                setEditingValPropId(null);
              }
            }}
            placeholder={`e.g. ${authorName}`}
            className="w-full max-w-xs px-2 py-0.5 rounded border border-blue-500 bg-white dark:bg-[#1e1e1e] text-xs outline-hidden"
          />
        );
      }
      return displayVal ? (
        <button
          type="button"
          onClick={() => {
            setValDraft(displayVal);
            setEditingValPropId(prop.id);
          }}
          className="inline-flex items-center gap-1.5 text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 px-1.5 py-0.5 rounded cursor-pointer"
        >
          <span className="w-4.5 h-4.5 rounded-full border border-neutral-300 dark:border-neutral-600 flex items-center justify-center text-[10px] font-semibold">
            {displayVal.charAt(0).toUpperCase()}
          </span>
          <span>{displayVal}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            setValDraft(authorName);
            setEditingValPropId(prop.id);
          }}
          className="text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
        >
          Empty
        </button>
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

    // Default inline editable value (`text`, `number`, `url`, `email`, `phone`, `place`, `files`, `formula`)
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
          {strVal || 'Empty'}
        </button>
        {strVal && (prop.type === 'url' || prop.type === 'files') && (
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
                          commitProperties(
                            properties.map((p) =>
                              p.id === prop.id ? { ...p, ...updates } : p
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
    </div>
  );
};
