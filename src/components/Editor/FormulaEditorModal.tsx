import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  AtSign,
  ArrowUpRight,
  Calendar,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Hash,
  Info,
  Link2,
  List,
  MapPin,
  MousePointerClick,
  Paperclip,
  Phone,
  Search,
  Sigma,
  User,
  X,
} from 'lucide-react';
import type { PageProperty, PagePropertyType } from '../../types/notion';
import {
  evaluateFormula,
  formatFormulaResult,
  FORMULA_BUILTINS,
} from '../../utils/formulaEvaluator';
import {
  buildPropertyResolver,
  type PropertyResolutionContext,
} from './AdvancedPropertyEditors';

interface FormulaEditorModalProps {
  property: PageProperty;
  ctx: PropertyResolutionContext;
  onClose: () => void;
  onSave: (expression: string) => void;
}

function getTypeIcon(type: PagePropertyType) {
  switch (type) {
    case 'number':
    case 'id':
      return Hash;
    case 'date':
    case 'created_time':
    case 'last_edited_time':
      return Calendar;
    case 'person':
    case 'created_by':
    case 'last_edited_by':
      return User;
    case 'checkbox':
      return CheckSquare;
    case 'select':
    case 'status':
    case 'priority':
      return CircleDot;
    case 'multi-select':
    case 'tags':
      return List;
    case 'url':
      return Link2;
    case 'email':
      return AtSign;
    case 'phone':
      return Phone;
    case 'formula':
      return Sigma;
    case 'relation':
      return ArrowUpRight;
    case 'rollup':
      return Search;
    case 'files':
      return Paperclip;
    case 'place':
      return MapPin;
    case 'button':
      return MousePointerClick;
    default:
      return AlignLeft;
  }
}

const TYPE_LABELS: Record<string, string> = {
  title: 'Title',
  text: 'Text',
  number: 'Number',
  select: 'Select',
  'multi-select': 'Multi-select',
  status: 'Status',
  date: 'Date',
  person: 'Person',
  files: 'File',
  checkbox: 'Checkbox',
  url: 'URL',
  email: 'Email',
  phone: 'Phone',
  formula: 'Formula',
  relation: 'Relation',
  rollup: 'Rollup',
  created_time: 'Created time',
  created_by: 'Created by',
  last_edited_time: 'Last edited time',
  last_edited_by: 'Last edited by',
  button: 'Button',
  place: 'Place',
  id: 'ID',
  priority: 'Priority',
  tags: 'Tags',
};

export const FormulaEditorModal: React.FC<FormulaEditorModalProps> = ({
  property,
  ctx,
  onClose,
  onSave,
}) => {
  const [expression, setExpression] = useState(
    property.formulaConfig?.expression || ''
  );
  const [debugMode, setDebugMode] = useState(false);
  const [previewMode, setPreviewMode] = useState<'current' | 'new'>('current');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const selectionRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const previewCtx = useMemo<PropertyResolutionContext>(() => {
    if (previewMode === 'current') return ctx;
    return {
      ...ctx,
      properties: ctx.properties.map((p) => ({
        ...p,
        value:
          p.type === 'checkbox'
            ? false
            : p.type === 'multi-select' || p.type === 'tags'
              ? []
              : '',
      })),
    };
  }, [ctx, previewMode]);

  const result = useMemo(() => {
    const resolver = buildPropertyResolver(
      previewCtx,
      new Set([property.id])
    );
    return evaluateFormula(expression, resolver);
  }, [expression, previewCtx, property.id]);

  const resultText = formatFormulaResult(result);

  const rememberSelection = () => {
    const el = textareaRef.current;
    if (el) {
      selectionRef.current = {
        start: el.selectionStart ?? el.value.length,
        end: el.selectionEnd ?? el.value.length,
      };
    }
  };

  const insertAtCursor = (text: string) => {
    const el = textareaRef.current;
    const { start, end } = selectionRef.current;
    const next =
      expression.slice(0, start) + text + expression.slice(end);
    setExpression(next);
    const cursor = start + text.length;
    selectionRef.current = { start: cursor, end: cursor };
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(cursor, cursor);
      }
    });
  };

  const insertProperty = (prop: PageProperty) => {
    const token = /^\w+$/.test(prop.name) ? prop.name : `prop("${prop.name}")`;
    insertAtCursor(token);
  };

  const insertBuiltin = (name: string) => {
    insertAtCursor(`${name}(`);
  };

  const listedProperties = ctx.properties.filter((p) => p.id !== property.id);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl text-[13px] text-[#37352f] dark:text-[#ebebeb] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium">
            <Sigma className="w-4 h-4 text-neutral-400" />
            <span>Edit formula</span>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-3 space-y-4">
          {/* Formula input */}
          <div>
            <div className="text-[11px] font-medium text-neutral-400 mb-1.5">
              Your formula
            </div>
            <textarea
              ref={textareaRef}
              autoFocus
              rows={3}
              value={expression}
              onChange={(e) => {
                setExpression(e.target.value);
                selectionRef.current = {
                  start: e.target.selectionStart ?? e.target.value.length,
                  end: e.target.selectionEnd ?? e.target.value.length,
                };
              }}
              onSelect={rememberSelection}
              onClick={rememberSelection}
              onKeyUp={rememberSelection}
              placeholder="Write, fix, or explain a formula"
              className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500 font-mono text-[13px] resize-y"
            />
          </div>

          {/* Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2 text-[11px] text-neutral-400">
                <span>Preview with</span>
                <select
                  value={previewMode}
                  onChange={(e) =>
                    setPreviewMode(e.target.value as 'current' | 'new')
                  }
                  className="px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 outline-hidden cursor-pointer"
                >
                  <option value="current">Current page</option>
                  <option value="new">New page</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-[11px] text-neutral-500 cursor-pointer">
                <span>Debug mode</span>
                <button
                  type="button"
                  onClick={() => setDebugMode(!debugMode)}
                  className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                    debugMode
                      ? 'bg-blue-600 justify-end'
                      : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                </button>
              </label>
            </div>

            <div className="rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50/60 dark:bg-[#1e1e1e]/60 px-3 py-3">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  {resultText ? (
                    <div className="text-[15px] font-medium truncate">
                      {resultText}
                    </div>
                  ) : (
                    <div className="text-[13px] text-neutral-400">
                      No output
                    </div>
                  )}
                  {debugMode && (
                    <div className="mt-1.5 space-y-0.5 text-[11px] font-mono text-neutral-500 break-all">
                      <div>
                        value:{' '}
                        {result.value instanceof Date
                          ? result.value.toISOString()
                          : JSON.stringify(result.value)}
                      </div>
                      {result.error && (
                        <div className="text-red-500">
                          error: {result.error}
                        </div>
                      )}
                    </div>
                  )}
                  {!debugMode && result.error && (
                    <div className="mt-1 text-[11px] text-red-500">
                      {result.error}
                    </div>
                  )}
                </div>
                <div className="text-[11px] text-neutral-400 shrink-0">
                  Type: {result.type}
                </div>
              </div>
            </div>
          </div>

          {/* Properties */}
          <div>
            <div className="text-[11px] font-medium text-neutral-400 mb-1">
              Properties
            </div>
            <div className="rounded-lg border border-neutral-100 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden">
              {listedProperties.map((prop) => {
                const Icon = getTypeIcon(prop.type);
                const label = TYPE_LABELS[prop.type] || prop.type;
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => insertProperty(prop)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5 text-neutral-500" />
                      </span>
                      <span className="truncate font-medium">{prop.name}</span>
                    </span>
                    <span className="text-[11px] text-neutral-400 shrink-0">
                      {label} property.
                    </span>
                  </button>
                );
              })}
              {listedProperties.length === 0 && (
                <div className="px-3 py-2 text-xs text-neutral-400">
                  No properties
                </div>
              )}
            </div>
          </div>

          {/* Builtins */}
          <div>
            <div className="text-[11px] font-medium text-neutral-400 mb-1">
              Builtins
            </div>
            <div className="rounded-lg border border-neutral-100 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden">
              {FORMULA_BUILTINS.map((builtin) => (
                <button
                  key={builtin.name}
                  type="button"
                  onClick={() => insertBuiltin(builtin.name)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 text-left cursor-pointer"
                >
                  <span className="font-mono text-xs font-medium">
                    {builtin.name}
                  </span>
                  <span className="text-[11px] text-neutral-400 font-mono truncate">
                    {builtin.signature}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-100 dark:border-neutral-800 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400">
            <Info className="w-3.5 h-3.5" />
            Learn about formulas
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(expression)}
              className="px-3.5 py-1.5 rounded-md bg-[#2383e2] hover:bg-[#1b6fc4] text-white text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
