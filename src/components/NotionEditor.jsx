import { useEffect, useState, useRef, useImperativeHandle, forwardRef, useCallback, useId } from 'react';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import { Image as ImageIcon, Link as LinkIcon, Play, Upload, X, Globe, Bookmark } from 'lucide-react';
import { cleanObjectReplacementChars, loadGoogleFont } from '../utils/fontManager';

function compressImageFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (!dataUrl || typeof dataUrl !== 'string' || file.type === 'image/svg+xml' || dataUrl.length < 450000) {
        resolve(dataUrl);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const maxW = 1280;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

// URL detection helpers
function isYouTubeUrl(url) {
  return /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/.test(url);
}
function isVimeoUrl(url) {
  return /vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/.test(url);
}
function isAudioUrl(url) {
  return /\.(mp3|wav|ogg|m4a|aac|flac)([?#].*)?$/i.test(url);
}
function isImageUrl(url) {
  return /^data:image\//.test(url) || /\.(png|jpe?g|gif|webp|svg|bmp|avif)([?#].*)?$/i.test(url);
}
function isVideoUrl(url) {
  return /^data:video\//.test(url) || /\.(mp4|webm|mov|m4v|mkv|avi|ogv)([?#].*)?$/i.test(url);
}
function isSpotifyUrl(url) {
  return /open\.spotify\.com\//.test(url);
}

const NotionEditor = forwardRef(function NotionEditor(
  {
    initialContent = '',
    onChange,
    editable = true,
    fontFamily = 'Inter',
    contentFontFamily = '',
    contentFontSize = '16px',
  },
  ref
) {
  const [ready, setReady] = useState(false);
  const [activePopover, setActivePopover] = useState(null); // 'image' | 'video' | 'link' | null
  const [inputUrl, setInputUrl] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [linkMode, setLinkMode] = useState('bookmark'); // 'bookmark' | 'embed'
  const containerRef = useRef(null);
  const rawEditorId = useId();
  const editorId = `notion-editor-${rawEditorId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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

  const syncHtmlOutput = useCallback(async (ed) => {
    const targetEd = ed || editorRef.current;
    if (!targetEd || !onChange) return;
    try {
      const html = await targetEd.blocksToHTMLLossy(targetEd.topLevelBlocks);
      const cleaned = cleanObjectReplacementChars(html);
      onChange(cleaned);
    } catch (e) {
      console.warn('Error syncing BlockNote HTML:', e);
    }
  }, [onChange]);

  const insertBlockAtCursor = useCallback((blockToInsert) => {
    const ed = editorRef.current;
    if (!ed) return;
    try {
      const currentBlock = ed.getTextCursorPosition()?.block;
      const blocks = ed.topLevelBlocks;
      const anchor = currentBlock || blocks[blocks.length - 1];
      if (anchor) {
        ed.insertBlocks([blockToInsert], anchor, 'after');
      } else {
        ed.replaceBlocks(ed.topLevelBlocks, [blockToInsert]);
      }
      setTimeout(() => {
        syncHtmlOutput(ed);
      }, 40);
    } catch (err) {
      console.warn('Error inserting block:', err);
    }
  }, [syncHtmlOutput]);

  const insertImage = useCallback((url, caption = '') => {
    const trimmed = (url || '').trim();
    if (!trimmed) return;
    insertBlockAtCursor({
      type: 'image',
      props: {
        url: trimmed,
        caption: caption || '',
        showPreview: true,
      },
    });
  }, [insertBlockAtCursor]);

  const insertVideo = useCallback((url) => {
    const trimmed = (url || '').trim();
    if (!trimmed) return;
    if (isVideoUrl(trimmed)) {
      insertBlockAtCursor({
        type: 'video',
        props: { url: trimmed, showPreview: true },
      });
    } else {
      insertBlockAtCursor({
        type: 'paragraph',
        content: [{ type: 'text', text: `[video](${trimmed})`, styles: {} }],
      });
    }
  }, [insertBlockAtCursor]);

  const insertEmbed = useCallback((url, mode = 'embed') => {
    const trimmed = (url || '').trim();
    if (!trimmed) return;
    if (mode === 'image' || isImageUrl(trimmed)) {
      insertImage(trimmed);
      return;
    }
    if (mode === 'video' || isYouTubeUrl(trimmed) || isVimeoUrl(trimmed) || isVideoUrl(trimmed)) {
      insertVideo(trimmed);
      return;
    }
    const tag = mode === 'bookmark' ? 'bookmark' : 'embed';
    insertBlockAtCursor({
      type: 'paragraph',
      content: [{ type: 'text', text: `[${tag}](${trimmed})`, styles: {} }],
    });
  }, [insertBlockAtCursor, insertImage, insertVideo]);

  useImperativeHandle(ref, () => ({
    insertImage,
    insertVideo,
    insertEmbed,
  }), [insertImage, insertVideo, insertEmbed]);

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

          if (isVideoUrl(text)) {
            blockToInsert = {
              type: 'video',
              props: { url: text, showPreview: true },
            };
          } else if (isYouTubeUrl(text) || isVimeoUrl(text)) {
            blockToInsert = {
              type: 'paragraph',
              content: [{ type: 'text', text: `[video](${text})`, styles: {} }],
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
            blockToInsert = {
              type: 'paragraph',
              content: [{ type: 'text', text: `[bookmark](${text})`, styles: {} }],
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
              } catch (syncErr) {
                console.warn('Error syncing pasted block:', syncErr);
              }
            }
          }, 50);
        }
      } catch (pasteErr) {
        console.warn('Error handling paste:', pasteErr);
      }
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

      {/* Inline Media & Embed Insert Bar */}
      {editable && (
        <div className="mb-3">
          <div className="flex flex-wrap items-center gap-2 py-2 px-3 rounded-xl bg-slate-50 border border-slate-200/90">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Insert:
            </span>

            <button
              type="button"
              onClick={() => {
                setInputUrl('');
                setImageCaption('');
                setActivePopover(activePopover === 'image' ? null : 'image');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                activePopover === 'image'
                  ? 'bg-[#0F294A] text-white border-[#0F294A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-950'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Add Image</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInputUrl('');
                setActivePopover(activePopover === 'video' ? null : 'video');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                activePopover === 'video'
                  ? 'bg-[#0F294A] text-white border-[#0F294A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-950'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Video Link</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInputUrl('');
                setLinkMode('bookmark');
                setActivePopover(activePopover === 'link' ? null : 'link');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                activePopover === 'link'
                  ? 'bg-[#0F294A] text-white border-[#0F294A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-950'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Embed Link</span>
            </button>

            <span className="hidden md:inline text-[11px] text-slate-400 ml-auto">
              Type <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-mono text-[10px]">/</kbd> or paste any link
            </span>
          </div>

          {/* Inline Insert Popover Panel */}
          {activePopover && (
            <div className="mt-2 p-3.5 rounded-xl bg-white border border-slate-200 shadow-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  {activePopover === 'image'
                    ? 'Insert Image Inside Content'
                    : activePopover === 'video'
                    ? 'Embed Video Link (YouTube, Vimeo, or MP4)'
                    : 'Embed Web Link Inside Content'}
                </span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {activePopover === 'image' && (
                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer transition shrink-0 border border-slate-200">
                      <Upload className="w-3.5 h-3.5 text-[#0F294A]" />
                      <span>Upload from Device</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const compressed = await compressImageFile(file);
                          if (compressed) {
                            insertImage(compressed, imageCaption);
                            setActivePopover(null);
                            setInputUrl('');
                            setImageCaption('');
                          }
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>

                    <input
                      type="url"
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      placeholder="Or paste image link (https://...)"
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={imageCaption}
                      onChange={(e) => setImageCaption(e.target.value)}
                      placeholder="Optional caption..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!inputUrl.trim()}
                      onClick={() => {
                        insertImage(inputUrl, imageCaption);
                        setActivePopover(null);
                        setInputUrl('');
                        setImageCaption('');
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      Insert Image
                    </button>
                  </div>
                </div>
              )}

              {activePopover === 'video' && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={inputUrl}
                    onChange={(e) => setInputUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... or Vimeo / MP4 link"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
                  />
                  <button
                    type="button"
                    disabled={!inputUrl.trim()}
                    onClick={() => {
                      insertVideo(inputUrl);
                      setActivePopover(null);
                      setInputUrl('');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    Embed Video
                  </button>
                </div>
              )}

              {activePopover === 'link' && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setLinkMode('bookmark')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                        linkMode === 'bookmark'
                          ? 'bg-[#0F294A] text-white border-[#0F294A]'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Bookmark className="w-3 h-3" />
                      <span>Link Card (Bookmark)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkMode('embed')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                        linkMode === 'embed'
                          ? 'bg-[#0F294A] text-white border-[#0F294A]'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Globe className="w-3 h-3" />
                      <span>Live Webpage Embed</span>
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      placeholder="https://example.com/article or Google Drive / Docs link"
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
                    />
                    <button
                      type="button"
                      disabled={!inputUrl.trim()}
                      onClick={() => {
                        insertEmbed(inputUrl, linkMode);
                        setActivePopover(null);
                        setInputUrl('');
                      }}
                      className="px-4 py-2 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      Insert Link
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <BlockNoteView
        editor={editor}
        editable={editable}
        onChange={handleChange}
        theme="light"
      />
    </div>
  );
});

export default NotionEditor;
