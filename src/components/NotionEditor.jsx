import { useEffect, useState, useRef } from 'react';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import { cleanObjectReplacementChars, loadGoogleFont } from '../utils/fontManager';

// URL detection helpers
function isYouTubeUrl(url) {
  return /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/.test(url);
}
function isVimeoUrl(url) {
  return /vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/.test(url);
}
function isAudioUrl(url) {
  return /\.(mp3|wav|ogg|m4a|aac|flac)([\?#].*)?$/i.test(url);
}
function isImageUrl(url) {
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)([\?#].*)?$/i.test(url);
}
function isVideoUrl(url) {
  return /\.(mp4|webm|mov|m4v|mkv|avi|ogv)([\?#].*)?$/i.test(url);
}
function isSpotifyUrl(url) {
  return /open\.spotify\.com\//.test(url);
}
function isPdfUrl(url) {
  return /\.pdf([\?#].*)?$/i.test(url);
}

export default function NotionEditor({
  initialContent = '',
  onChange,
  editable = true,
  placeholder = "Type '/' for commands or start typing...",
  fontFamily = 'Inter',
  contentFontFamily = '',
  contentFontSize = '16px',
}) {
  const [ready, setReady] = useState(false);
  const containerRef = useRef(null);
  const editorIdRef = useRef(`notion-editor-${Math.random().toString(36).substr(2, 9)}`);
  const editorId = editorIdRef.current;
  const editorRef = useRef(null);

  const activeFont = contentFontFamily || fontFamily || 'Inter';
  const activeFontSize = contentFontSize || '16px';

  // Initialize editor
  const editor = useCreateBlockNote({
    domAttributes: {
      editor: {
        class: 'notion-blocknote-editor',
      },
    },
  });

  // Keep editorRef in sync
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // Load selected Google Font dynamically
  useEffect(() => {
    if (activeFont) {
      loadGoogleFont(activeFont);
    }
  }, [activeFont]);

  // Auto-embed URLs on paste + clean [OBJ] characters
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handlePaste = async (e) => {
      try {
        const text = (e.clipboardData?.getData('text/plain') || '').trim();
        if (!text) return;

        // 1. Clean [OBJ] replacement characters
        if (/[\uFFFC\uFFFD\uFFF0-\uFFFF]/.test(text)) {
          e.preventDefault();
          const cleaned = cleanObjectReplacementChars(text);
          document.execCommand('insertText', false, cleaned);
          return;
        }

        // 2. Auto-embed if pasted text is a valid URL
        if (/^https?:\/\//i.test(text) && !text.includes('\n') && !text.includes(' ')) {
          e.preventDefault();
          const ed = editorRef.current;
          if (!ed) return;

          // Pick block type
          let blockToInsert = null;

          if (isYouTubeUrl(text) || isVimeoUrl(text) || isVideoUrl(text)) {
            blockToInsert = {
              type: 'video',
              props: { url: text, showPreview: true },
            };
          } else if (isAudioUrl(text) || isSpotifyUrl(text)) {
            blockToInsert = {
              type: 'audio',
              props: { url: text, showPreview: true },
            };
          } else if (isImageUrl(text)) {
            blockToInsert = {
              type: 'image',
              props: { url: text, showPreview: true },
            };
          } else {
            // Generic link: insert as a paragraph with clickable link text
            // so user sees a live hyperlink; also append embed token to HTML output
            blockToInsert = {
              type: 'paragraph',
              content: [{ type: 'text', text: text, styles: {} }],
            };
          }

          // Find current focused block to insert after
          try {
            const currentBlock = ed.getTextCursorPosition()?.block;
            if (currentBlock) {
              ed.insertBlocks([blockToInsert], currentBlock, 'after');
            } else {
              ed.insertBlocks([blockToInsert], ed.topLevelBlocks[ed.topLevelBlocks.length - 1], 'after');
            }
          } catch {
            // Fallback: append at end
            const blocks = ed.topLevelBlocks;
            ed.insertBlocks([blockToInsert], blocks[blocks.length - 1], 'after');
          }

          // Trigger save
          setTimeout(async () => {
            if (onChange && ed) {
              try {
                const html = await ed.blocksToHTMLLossy(ed.topLevelBlocks);
                const cleaned = cleanObjectReplacementChars(html);
                onChange(cleaned);
              } catch {}
            }
          }, 50);
        }
      } catch {}
    };

    el.addEventListener('paste', handlePaste, true);
    return () => {
      el.removeEventListener('paste', handlePaste, true);
    };
  }, [onChange]);

  // Load initial content (HTML or plain text or JSON) into editor, strictly cleaning [OBJ] chars
  useEffect(() => {
    if (!editor || ready) return;

    async function loadContent() {
      const sanitized = cleanObjectReplacementChars(initialContent || '');
      if (!sanitized) {
        setReady(true);
        return;
      }

      try {
        if (sanitized.startsWith('[') && sanitized.endsWith(']')) {
          const blocks = JSON.parse(sanitized);
          editor.replaceBlocks(editor.topLevelBlocks, blocks);
        } else if (/<[a-z][\s\S]*>/i.test(sanitized)) {
          const blocks = await editor.tryParseHTMLToBlocks(sanitized);
          if (blocks && blocks.length > 0) {
            editor.replaceBlocks(editor.topLevelBlocks, blocks);
          }
        } else {
          const blocks = await editor.tryParseMarkdownToBlocks(sanitized);
          if (blocks && blocks.length > 0) {
            editor.replaceBlocks(editor.topLevelBlocks, blocks);
          }
        }
      } catch (e) {
        console.warn('Error parsing initial content into BlockNote:', e);
      } finally {
        setReady(true);
      }
    }

    loadContent();
  }, [editor, initialContent, ready]);

  // Handle onChange: export to HTML and clean [OBJ] characters
  const handleChange = async () => {
    if (!editor || !onChange) return;
    try {
      const html = await editor.blocksToHTMLLossy(editor.topLevelBlocks);
      const cleaned = cleanObjectReplacementChars(html);
      onChange(cleaned);
    } catch (e) {
      console.warn('Error converting blocks to HTML:', e);
    }
  };

  return (
    <div
      ref={containerRef}
      id={editorId}
      className="notion-editor-wrapper py-2 min-h-[300px]"
      style={{ fontFamily: `'${activeFont}', sans-serif` }}
    >
      <style>{`
        #${editorId},
        #${editorId} .bn-container,
        #${editorId} .bn-default-styles,
        #${editorId} .bn-editor,
        #${editorId} .ProseMirror,
        #${editorId} .bn-block,
        #${editorId} .bn-block-content,
        #${editorId} .bn-inline-content,
        #${editorId} [data-content-type],
        #${editorId} p,
        #${editorId} span,
        #${editorId} div,
        #${editorId} h1,
        #${editorId} h2,
        #${editorId} h3,
        #${editorId} h4,
        #${editorId} h5,
        #${editorId} h6,
        #${editorId} li,
        #${editorId} blockquote {
          font-family: '${activeFont}', sans-serif !important;
        }

        #${editorId} .bn-editor,
        #${editorId} .ProseMirror,
        #${editorId} .bn-block-content,
        #${editorId} .bn-inline-content,
        #${editorId} p {
          color: #050b14 !important;
          font-weight: 550;
          font-size: ${activeFontSize} !important;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
        }

        #${editorId} h1 { font-size: calc(${activeFontSize} * 2) !important; }
        #${editorId} h2 { font-size: calc(${activeFontSize} * 1.5) !important; }
        #${editorId} h3 { font-size: calc(${activeFontSize} * 1.25) !important; }
        #${editorId} li { font-size: ${activeFontSize} !important; }
      `}</style>
      <BlockNoteView
        editor={editor}
        editable={editable}
        onChange={handleChange}
        theme="light"
      />
    </div>
  );
}
