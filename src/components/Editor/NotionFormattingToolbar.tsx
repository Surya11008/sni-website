import React, { useCallback } from 'react';
import {
  useBlockNoteEditor,
  useComponentsContext,
  useEditorState,
  BlockTypeSelect,
  ColorStyleButton,
  BasicTextStyleButton,
  CreateLinkButton,
  NestBlockButton,
  UnnestBlockButton,
  FileCaptionButton,
  FileDeleteButton,
  FileDownloadButton,
  FilePreviewButton,
  FileRenameButton,
  FileReplaceButton,
  TableCellMergeButton,
} from '@blocknote/react';
import { MessageSquare, RemoveFormatting } from 'lucide-react';

const ClearFormatButton: React.FC = () => {
  const Components = useComponentsContext()!;
  const editor = useBlockNoteEditor<any, any, any>();

  const show = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      if (!ed.isEditable || ed.prosemirrorState.selection.empty) return false;
      const blocks = ed.getSelection()?.blocks || [
        ed.getTextCursorPosition().block,
      ];
      return blocks.some((b) => b.content !== undefined);
    },
  });

  const handleClear = useCallback(() => {
    const active = editor.getActiveStyles();
    if (active && Object.keys(active).length > 0) {
      editor.removeStyles(active);
    }
    editor.focus();
  }, [editor]);

  if (!show) return null;

  return (
    <Components.FormattingToolbar.Button
      className="bn-button"
      label="Clear formatting"
      mainTooltip="Clear formatting"
      icon={<RemoveFormatting className="w-3.5 h-3.5" />}
      onClick={handleClear}
    />
  );
};

const CommentToolbarButton: React.FC = () => {
  const Components = useComponentsContext()!;
  const editor = useBlockNoteEditor<any, any, any>();

  const show = useEditorState({
    editor,
    selector: ({ editor: ed }) =>
      ed.isEditable && !ed.prosemirrorState.selection.empty,
  });

  const handleComment = useCallback(() => {
    const quote = editor.getSelectedText();
    window.dispatchEvent(
      new CustomEvent('sni:open-comment', { detail: { quote } })
    );
  }, [editor]);

  if (!show) return null;

  return (
    <Components.FormattingToolbar.Button
      className="bn-button"
      label="Comment"
      mainTooltip="Comment (Ctrl+Shift+M)"
      icon={<MessageSquare className="w-3.5 h-3.5" />}
      onClick={handleComment}
    >
      <span className="text-xs font-medium pr-0.5">Comment</span>
    </Components.FormattingToolbar.Button>
  );
};

export const NotionFormattingToolbar: React.FC = () => {
  const Components = useComponentsContext()!;

  return (
    <Components.FormattingToolbar.Root className="bn-toolbar bn-formatting-toolbar sni-formatting-toolbar">
      <BlockTypeSelect key="blockTypeSelect" />
      <TableCellMergeButton key="tableCellMergeButton" />
      <FileCaptionButton key="fileCaptionButton" />
      <FileReplaceButton key="fileReplaceButton" />
      <FileRenameButton key="fileRenameButton" />
      <FileDeleteButton key="fileDeleteButton" />
      <FileDownloadButton key="fileDownloadButton" />
      <FilePreviewButton key="filePreviewButton" />
      <ColorStyleButton key="colorStyleButton" />
      <BasicTextStyleButton basicTextStyle="bold" key="boldStyleButton" />
      <BasicTextStyleButton basicTextStyle="italic" key="italicStyleButton" />
      <BasicTextStyleButton basicTextStyle="underline" key="underlineStyleButton" />
      <ClearFormatButton key="clearFormatButton" />
      <CreateLinkButton key="createLinkButton" />
      <BasicTextStyleButton basicTextStyle="strike" key="strikeStyleButton" />
      <BasicTextStyleButton basicTextStyle="code" key="codeStyleButton" />
      <NestBlockButton key="nestBlockButton" />
      <UnnestBlockButton key="unnestBlockButton" />
      <CommentToolbarButton key="commentToolbarButton" />
    </Components.FormattingToolbar.Root>
  );
};
