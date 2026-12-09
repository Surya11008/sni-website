import React, { useState } from 'react';
import type { Page, BlockType } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';
import { BlockItem } from './BlockItem';
import { SlashMenu } from './SlashMenu';
import { FormatToolbar } from './FormatToolbar';

interface BlockEditorProps {
  page: Page;
}

export const BlockEditor: React.FC<BlockEditorProps> = ({ page }) => {
  const { addBlock, updateBlock, settings } = useNotion();

  const [slashMenu, setSlashMenu] = useState<{
    isOpen: boolean;
    position: { top: number; left: number };
    query: string;
    targetBlockId: string | null;
  }>({
    isOpen: false,
    position: { top: 0, left: 0 },
    query: '',
    targetBlockId: null,
  });

  const handleOpenSlashMenu = (rect: DOMRect, query: string, blockId: string) => {
    setSlashMenu({
      isOpen: true,
      position: { top: rect.bottom + 6, left: rect.left },
      query,
      targetBlockId: blockId,
    });
  };

  const handleCloseSlashMenu = () => {
    setSlashMenu((prev) => ({ ...prev, isOpen: false }));
  };

  const handleSelectBlockType = (type: BlockType) => {
    if (slashMenu.targetBlockId) {
      updateBlock(page.id, slashMenu.targetBlockId, {
        type,
        content: '',
      });
      setTimeout(() => {
        const elem = document.getElementById(`block-content-${slashMenu.targetBlockId}`);
        elem?.focus();
      }, 30);
    }
    handleCloseSlashMenu();
  };

  const handleFocusNext = (currentId: string) => {
    const idx = page.blocks.findIndex((b) => b.id === currentId);
    if (idx !== -1 && idx < page.blocks.length - 1) {
      const nextId = page.blocks[idx + 1].id;
      const elem = document.getElementById(`block-content-${nextId}`);
      elem?.focus();
    }
  };

  const handleFocusPrev = (currentId: string) => {
    const idx = page.blocks.findIndex((b) => b.id === currentId);
    if (idx > 0) {
      const prevId = page.blocks[idx - 1].id;
      const elem = document.getElementById(`block-content-${prevId}`);
      elem?.focus();
    }
  };

  const isFullWidth = page.fullWidth !== undefined ? page.fullWidth : settings.fullWidth;
  const isSmallText = page.smallText !== undefined ? page.smallText : settings.smallText;

  return (
    <div
      className={`mx-auto px-6 sm:px-16 py-4 pb-48 transition-all ${
        isFullWidth ? 'max-w-full' : 'max-w-4xl'
      } ${isSmallText ? 'text-xs leading-normal' : 'text-sm leading-relaxed'}`}
    >
      <div className="space-y-0.5">
        {page.blocks.map((block, idx) => (
          <BlockItem
            key={block.id}
            block={block}
            pageId={page.id}
            index={idx}
            onOpenSlashMenu={handleOpenSlashMenu}
            onCloseSlashMenu={handleCloseSlashMenu}
            onFocusNext={handleFocusNext}
            onFocusPrev={handleFocusPrev}
          />
        ))}
      </div>

      {/* Click below to append new block */}
      <div
        onClick={() => {
          const lastBlock = page.blocks[page.blocks.length - 1];
          const newId = addBlock(page.id, lastBlock ? lastBlock.id : null, 'paragraph', '');
          setTimeout(() => {
            document.getElementById(`block-content-${newId}`)?.focus();
          }, 30);
        }}
        className="h-40 cursor-text pt-3 text-neutral-300 dark:text-neutral-700 text-xs italic hover:text-neutral-400 dark:hover:text-neutral-500 transition-colors select-none"
      >
        Click to add a block, or press Enter / type "/" for commands...
      </div>

      {/* Floating Selection Toolbar (Bubble Menu) */}
      <FormatToolbar />

      {/* Floating Slash Command Menu */}
      {slashMenu.isOpen && (
        <SlashMenu
          position={slashMenu.position}
          query={slashMenu.query}
          onSelect={handleSelectBlockType}
          onClose={handleCloseSlashMenu}
        />
      )}
    </div>
  );
};
