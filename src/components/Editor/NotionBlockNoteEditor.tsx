import React, { useMemo } from 'react';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import type { Page, Block } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';

interface NotionBlockNoteEditorProps {
  page: Page;
}

function convertToBlockNote(blocks: Block[]): any[] {
  if (!blocks || blocks.length === 0) {
    return [{ type: 'paragraph', content: '' }];
  }
  return blocks.map((b) => {
    if (b.type === 'h1') return { type: 'heading', props: { level: 1 }, content: b.content };
    if (b.type === 'h2') return { type: 'heading', props: { level: 2 }, content: b.content };
    if (b.type === 'h3') return { type: 'heading', props: { level: 3 }, content: b.content };
    if (b.type === 'todo') return { type: 'checkListItem', props: { checked: !!b.checked }, content: b.content };
    if (b.type === 'bullet') return { type: 'bulletListItem', content: b.content };
    if (b.type === 'number') return { type: 'numberedListItem', content: b.content };
    if (b.type === 'toggle') return { type: 'toggleListItem', content: b.content };
    if (b.type === 'quote') return { type: 'quote', content: b.content };
    if (b.type === 'code') return { type: 'codeBlock', props: { language: b.language || 'typescript' }, content: b.content };
    if (b.type === 'divider') return { type: 'divider' };
    return { type: 'paragraph', content: b.content };
  });
}

export const NotionBlockNoteEditor: React.FC<NotionBlockNoteEditorProps> = ({ page }) => {
  const { updatePage, settings } = useNotion();

  const initialContent = useMemo(() => {
    if (page.contentJson && Array.isArray(page.contentJson) && page.contentJson.length > 0) {
      return page.contentJson;
    }
    return convertToBlockNote(page.blocks);
  }, [page.id]);

  const editor = useCreateBlockNote({
    initialContent,
  });

  const isFullWidth = page.fullWidth !== undefined ? page.fullWidth : settings.fullWidth;
  const isSmallText = page.smallText !== undefined ? page.smallText : settings.smallText;

  return (
    <div
      key={page.id}
      className={`mx-auto px-6 sm:px-16 py-4 pb-48 transition-all ${
        isFullWidth ? 'max-w-full' : 'max-w-4xl'
      } ${isSmallText ? 'text-xs' : 'text-sm'}`}
    >
      <BlockNoteView
        editor={editor}
        theme={settings.darkMode ? 'dark' : 'light'}
        editable={!page.isLocked}
        onChange={() => {
          updatePage(page.id, { contentJson: editor.document });
        }}
      />
    </div>
  );
};
