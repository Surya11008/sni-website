import React, { useEffect, useMemo, useRef } from 'react';
import { SuggestionMenu } from '@blocknote/core/extensions';
import {
  useExtension,
  type DefaultReactSuggestionItem,
  type SuggestionMenuProps,
} from '@blocknote/react';

export type NotionSlashMenuItem = Omit<DefaultReactSuggestionItem, 'badge'> & {
  shortcut?: string;
  badge?: 'New' | 'Beta' | string;
  checked?: boolean;
  hasChevron?: boolean;
};

export const NotionSlashMenu: React.FC<
  SuggestionMenuProps<NotionSlashMenuItem>
> = ({ items, selectedIndex, onItemClick }) => {
  const suggestionMenu = useExtension(SuggestionMenu);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (selectedIndex === undefined) return;
    const el = itemRefs.current[selectedIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  // Precompute contiguous sections for clean Notion group headers & dividers
  const groupedSections = useMemo(() => {
    const sections: Array<{
      group: string;
      entries: Array<{ item: NotionSlashMenuItem; index: number }>;
    }> = [];
    items.forEach((item, index) => {
      const groupName = item.group || 'Other';
      const last = sections[sections.length - 1];
      if (!last || last.group !== groupName) {
        sections.push({ group: groupName, entries: [{ item, index }] });
      } else {
        last.entries.push({ item, index });
      }
    });
    return sections;
  }, [items]);

  if (items.length === 0) {
    return (
      <div
        id="bn-suggestion-menu"
        className="w-[310px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden text-[13.5px] text-[#37352f] dark:text-[#ebebeb] select-none"
      >
        <div className="px-3.5 py-6 text-center text-xs text-neutral-400">
          No results
        </div>
        <div className="flex items-center justify-between px-3 py-2 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-[#252525]">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => suggestionMenu.closeMenu()}
            className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
          >
            Close menu
          </button>
          <span className="text-[11px] text-neutral-400">esc</span>
        </div>
      </div>
    );
  }

  return (
    <div
      id="bn-suggestion-menu"
      role="listbox"
      className="w-[312px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden text-[13.5px] text-[#37352f] dark:text-[#ebebeb] select-none"
    >
      <div className="max-h-[340px] overflow-y-auto py-1.5 px-1.5">
        {groupedSections.map((section, sectionIdx) => (
          <div key={`${section.group}-${sectionIdx}`}>
            {sectionIdx > 0 && (
              <div className="my-1.5 mx-1.5 border-t border-neutral-100 dark:border-neutral-800" />
            )}
            <div className="px-2.5 pt-1 pb-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {section.group}
            </div>
            <div className="space-y-0.5">
              {section.entries.map(({ item, index }) => {
                const isSelected = selectedIndex === index;
                return (
                  <button
                    key={`${item.title}-${index}`}
                    ref={(el) => {
                      itemRefs.current[index] = el;
                    }}
                    id={`bn-suggestion-menu-item-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (onItemClick) {
                        onItemClick(item);
                      } else {
                        item.onItemClick();
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : 'hover:bg-neutral-100/80 dark:hover:bg-neutral-800/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 flex items-center justify-center shrink-0 text-neutral-600 dark:text-neutral-300">
                        {item.icon}
                      </span>
                      <span className="truncate font-normal text-[13.5px] text-[#37352f] dark:text-[#ebebeb]">
                        {item.title}
                      </span>
                      {item.badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none shrink-0 ${
                            item.badge === 'New'
                              ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
                              : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </span>
                    {item.checked ? (
                      <span className="text-xs text-neutral-600 dark:text-neutral-300 shrink-0 pl-2">
                        ✓
                      </span>
                    ) : item.hasChevron ? (
                      <span className="text-xs text-neutral-400 shrink-0 pl-2">
                        ›
                      </span>
                    ) : item.shortcut ? (
                      <span className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500 shrink-0 pl-2">
                        {item.shortcut}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Sticky Footer matching Notion Slash Menu */}
      <div className="flex items-center justify-between px-3 py-2 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-[#252525]">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => suggestionMenu.closeMenu()}
          className="text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
        >
          Close menu
        </button>
        <span className="text-[11px] text-neutral-400">esc</span>
      </div>
    </div>
  );
};
