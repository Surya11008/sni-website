import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter, AlignLeft, AlignRight, ArrowRight, Baseline, Bold, CaseSensitive,
  Highlighter, Italic, Link2, List, ListOrdered, Minus, MoveRight, Plus,
  RemoveFormatting, Strikethrough, Underline, Unlink, Code2, Trash2,
  Eye, EyeOff, Image as ImageIcon, Upload, X, ArrowLeftRight,
} from 'lucide-react';
import { uploadToSniDriveOrFallback } from '../utils/googleDriveUpload';
import { cleanObjectReplacementChars } from '../utils/fontManager';
import NotionEditor from './NotionEditor';

/**
 * Exact replica of worship.sni.org.in's PostEditorModal + RichTextEditor:
 * - Post Title
 * - Photo (paste image/YouTube URL or upload to SNI Google Drive)
 * - Date, Time, Visibility (Show Public / Hidden)
 * - Rich Text Editor with floating toolbar on text selection + auto clickable links
 * - Embed Links Option panel (detected links + custom YouTube/Drive/Web embed input)
 */

const SIZE_STEPS = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48];
const TEXT_COLORS = ['#1f1b16', '#5d554b', '#7a4b25', '#b91c1c', '#ea580c', '#ca8a04', '#15803d', '#0f766e', '#1d4ed8', '#6d28d9', '#be185d', '#ffffff'];
const HIGHLIGHT_COLORS = ['#fef08a', '#fde68a', '#fed7aa', '#fecaca', '#fbcfe8', '#e9d5ff', '#bfdbfe', '#a7f3d0', '#d9f99d', '#e5e7eb'];
const FONT_OPTIONS = [
  { label: 'Default', stack: "'Plus Jakarta Sans', sans-serif" },
  { label: 'Serif', stack: 'Georgia, serif' },
  { label: 'Elegant', stack: 'Fraunces, Georgia, serif' },
  { label: 'Typewriter', stack: "'Courier New', monospace" },
  { label: 'Handwriting', stack: "'Comic Sans MS', cursive" },
];
const ARROW_SYMBOLS = ['\u2192', '\u279C', '\u27A4', '\u21D2', '\u2794', '\u25BA', '\u2194', '\u2713'];

const escapeHtml = (t) => (t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plainTextToHtml = (t) => escapeHtml(t).replace(/\r\n/g, '\n').replace(/\n/g, '<br>');

const ALLOWED = new Set([
  'P', 'DIV', 'BR', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL',
  'MARK', 'SUB', 'SUP', 'SMALL', 'BIG', 'CENTER', 'UL', 'OL', 'LI', 'A',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'CODE', 'HR',
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'IMG', 'FIGURE', 'FIGCAPTION',
]);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'LINK', 'META', 'HEAD', 'TITLE']);

const FONT_TAG_SIZE_PX = { '1': 10, '2': 13, '3': 16, '4': 18, '5': 24, '6': 32, '7': 48 };
const SAFE_CSS_PROPS = new Set([
  'color', 'background', 'background-color', 'font-size', 'font-family', 'font-weight',
  'font-style', 'font-variant', 'text-decoration', 'text-decoration-line',
  'text-decoration-color', 'text-decoration-style', 'text-align', 'text-indent',
  'text-transform', 'line-height', 'letter-spacing', 'word-spacing',
  'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right',
  'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
  'border', 'border-top', 'border-bottom', 'border-left', 'border-right',
  'border-radius', 'border-collapse', 'vertical-align', 'list-style',
  'list-style-type', 'white-space', 'width', 'max-width',
]);
const UNSAFE_CSS_RE = /(?:expression\s*\(|javascript:|vbscript:|behavior\s*:|@import|url\s*\()/i;

function filterElementStyle(el) {
  const raw = el.getAttribute('style') || '';
  const parts = [];
  // Split style declarations safely without breaking parentheses/quotes
  const decls = raw.split(/;(?=(?:[^()"']|\([^)]*\)|"[^"]*"|'[^']*')*$)/);
  for (const decl of decls) {
    const colon = decl.indexOf(':');
    if (colon <= 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const val = decl.slice(colon + 1).trim();
    if (!SAFE_CSS_PROPS.has(prop) || !val || UNSAFE_CSS_RE.test(val)) continue;
    parts.push(`${prop}: ${val}`);
  }
  el.removeAttribute('style');
  if (parts.length) el.setAttribute('style', parts.join('; '));
}

function cleanPasted(parent, doc) {
  Array.from(parent.childNodes).forEach((child) => {
    if (child.nodeType === 3) return;
    if (child.nodeType !== 1) { parent.removeChild(child); return; }
    const tag = child.tagName.toUpperCase();
    if (DROP.has(tag)) { parent.removeChild(child); return; }
    if (tag === 'FONT') {
      const span = doc.createElement('span');
      const existingStyle = child.getAttribute('style');
      if (existingStyle) span.setAttribute('style', existingStyle);
      const c = child.getAttribute('color');
      const f = child.getAttribute('face');
      const s = child.getAttribute('size');
      if (c && !span.style.color) span.style.color = c;
      if (f && !span.style.fontFamily) span.style.fontFamily = f;
      if (s && FONT_TAG_SIZE_PX[s] && !span.style.fontSize) span.style.fontSize = `${FONT_TAG_SIZE_PX[s]}px`;
      while (child.firstChild) span.appendChild(child.firstChild);
      parent.replaceChild(span, child);
      cleanPasted(span, doc);
      filterElementStyle(span);
      return;
    }
    cleanPasted(child, doc);
    if (!ALLOWED.has(tag)) {
      while (child.firstChild) parent.insertBefore(child.firstChild, child);
      parent.removeChild(child);
      return;
    }
    Array.from(child.attributes).forEach((a) => {
      const name = a.name.toLowerCase();
      if (name === 'style' || name === 'dir') return;
      if (tag === 'A' && name === 'href') return;
      if (tag === 'UL' && name === 'class') return;
      if (tag === 'IMG' && (name === 'src' || name === 'alt' || name === 'width' || name === 'height')) return;
      if ((tag === 'TD' || tag === 'TH') && (name === 'colspan' || name === 'rowspan')) return;
      child.removeAttribute(a.name);
    });
    if (tag === 'A') {
      const href = (child.getAttribute('href') || '').trim();
      if (!/^(https?:\/\/|mailto:|tel:)/i.test(href)) {
        while (child.firstChild) parent.insertBefore(child.firstChild, child);
        parent.removeChild(child);
        return;
      }
      child.setAttribute('target', '_blank');
      child.setAttribute('rel', 'noopener noreferrer');
    }
    if (tag === 'IMG') {
      const src = (child.getAttribute('src') || '').trim();
      if (!/^(https?:\/\/|data:image\/)/i.test(src)) {
        parent.removeChild(child);
        return;
      }
    }
    if (tag === 'UL' && child.getAttribute('class') !== 'wd-arrow-list' && child.getAttribute('class') !== 'arrow-list') {
      child.removeAttribute('class');
    }
    if (child.hasAttribute('style')) filterElementStyle(child);
  });
}

function sanitizePasted(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  cleanPasted(doc.body, doc);
  return doc.body.innerHTML;
}

const isHtml = (s) => /<[a-z][\s\S]*>/i.test(s || '');
const toEditorHtml = (s) => (!s ? '' : isHtml(s) ? s : plainTextToHtml(s));

export function extractUrls(html) {
  const found = new Set();
  if (!html) return [];
  const doc = new DOMParser().parseFromString(isHtml(html) ? html : plainTextToHtml(html), 'text/html');
  doc.querySelectorAll('a[href]').forEach((a) => {
    const h = (a.getAttribute('href') || '').trim();
    if (/^https?:\/\//i.test(h)) found.add(h);
  });
  const text = doc.body.textContent || '';
  (text.match(/https?:\/\/[^\s<>"']+/gi) || []).forEach((u) => found.add(u.replace(/[.,!?;:)]+$/, '')));
  return Array.from(found);
}

function embedLabel(url) {
  if (/youtu\.be|youtube\.com/i.test(url)) return 'YouTube Video';
  if (/vimeo\.com/i.test(url)) return 'Vimeo Video';
  if (/docs\.google\.com\/(?:document|presentation|spreadsheets)/i.test(url)) return 'Google Document';
  if (/drive\.google\.com/i.test(url)) return 'Google Drive Preview';
  return 'Embedded Link';
}

function normalizeImageInput(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const ytMatch = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(trimmed);
  if (ytMatch) return `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
  return trimmed;
}

function getDefaultDateAndTime() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}` };
}

function normalizeDateInput(raw, fallback) {
  const t = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const parsed = Date.parse(t);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  return fallback;
}

function normalizeTimeInput(raw, fallback) {
  const t = (raw || '').trim();
  if (/^\d{2}:\d{2}$/.test(t)) return t;
  const m = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(t);
  if (m) {
    let hh = parseInt(m[1], 10);
    const mm = m[2];
    const ampm = (m[3] || '').toUpperCase();
    if (ampm === 'PM' && hh < 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;
    if (hh >= 0 && hh <= 23) return `${String(hh).padStart(2, '0')}:${mm}`;
  }
  return fallback;
}

async function compressImageDataUrl(file, rawDataUrl) {
  if (!rawDataUrl || !rawDataUrl.startsWith('data:image/') || rawDataUrl.length < 300000) {
    return rawDataUrl;
  }
  if (/svg/i.test(file?.type || '')) return rawDataUrl;
  try {
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1400;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve(rawDataUrl); return; }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(compressed && compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  } catch {
    return rawDataUrl;
  }
}

export function WorshipRichTextArea({ initialHtml = '', onChange, placeholder, domRef }) {
  const editorRef = useRef(null);
  const toolbarRef = useRef(null);
  const savedRangeRef = useRef(null);
  const [pos, setPos] = useState(null);
  const [popover, setPopover] = useState('none');
  const [linkUrl, setLinkUrl] = useState('');

  useEffect(() => {
    if (domRef) domRef.current = editorRef.current;
    if (editorRef.current) editorRef.current.innerHTML = toEditorHtml(initialHtml);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const text = (el.textContent || '').trim();
    const html = el.innerHTML;
    if (!text && !el.querySelector('li, img, hr, iframe')) {
      if (html !== '') el.innerHTML = '';
      onChange?.('');
      return;
    }
    onChange?.(html);
  }, [onChange]);

  const updateToolbar = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (toolbarRef.current?.contains(document.activeElement)) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) { setPos(null); setPopover('none'); return; }
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) { setPos(null); setPopover('none'); return; }
    savedRangeRef.current = range.cloneRange();
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const half = Math.min(205, window.innerWidth / 2 - 8);
    const x = Math.min(Math.max(rect.left + rect.width / 2, half + 8), window.innerWidth - half - 8);
    const above = !isCoarse && rect.top > 150;
    setPos(above ? { x, y: window.innerHeight - rect.top + 8, below: false } : { x, y: rect.bottom + 12, below: true });
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', updateToolbar);
    window.addEventListener('scroll', updateToolbar, true);
    window.addEventListener('resize', updateToolbar);
    return () => {
      document.removeEventListener('selectionchange', updateToolbar);
      window.removeEventListener('scroll', updateToolbar, true);
      window.removeEventListener('resize', updateToolbar);
    };
  }, [updateToolbar]);

  const restoreSelection = () => {
    const editor = editorRef.current;
    const range = savedRangeRef.current;
    if (!editor || !range) return;
    editor.focus({ preventScroll: true });
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  };
  const run = (fn, css = false) => {
    restoreSelection();
    document.execCommand('styleWithCSS', false, css ? 'true' : 'false');
    fn();
    emitChange();
  };
  const cmd = (name, value, css = false) => run(() => document.execCommand(name, false, value), css);

  const findClosest = (selector) => {
    const node = window.getSelection()?.anchorNode;
    if (!node) return null;
    const el = node.nodeType === 1 ? node : node.parentElement;
    const found = el?.closest(selector) ?? null;
    return found && editorRef.current?.contains(found) ? found : null;
  };
  const togglePopover = (kind) => {
    setPopover((p) => (p === kind ? 'none' : kind));
    if (kind === 'link') setLinkUrl(findClosest('a')?.getAttribute('href') || '');
  };

  const changeSize = (dir) => run(() => {
    const sel = window.getSelection();
    const node = sel?.anchorNode;
    const el = node && node.nodeType === 1 ? node : node?.parentElement;
    const current = el ? parseFloat(getComputedStyle(el).fontSize) : 16;
    const next = dir > 0
      ? SIZE_STEPS.find((s) => s > current + 0.5) ?? SIZE_STEPS[SIZE_STEPS.length - 1]
      : [...SIZE_STEPS].reverse().find((s) => s < current - 0.5) ?? SIZE_STEPS[0];
    document.execCommand('fontSize', false, '7');
    const editor = editorRef.current;
    if (!editor) return;
    const created = [];
    editor.querySelectorAll('font[size="7"]').forEach((font) => {
      const span = document.createElement('span');
      span.style.fontSize = `${next}px`;
      while (font.firstChild) span.appendChild(font.firstChild);
      span.querySelectorAll('[style*="font-size"]').forEach((inner) => {
        inner.style.removeProperty('font-size');
      });
      font.replaceWith(span);
      created.push(span);
    });
    if (created.length && sel) {
      const r = document.createRange();
      r.setStartBefore(created[0]);
      r.setEndAfter(created[created.length - 1]);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  });

  const toggleBullets = () => run(() => {
    const ul = findClosest('ul');
    if (ul?.classList.contains('wd-arrow-list')) { ul.removeAttribute('class'); return; }
    document.execCommand('insertUnorderedList');
  });
  const toggleArrowList = () => run(() => {
    const ul = findClosest('ul');
    if (ul) {
      if (ul.classList.contains('wd-arrow-list')) document.execCommand('insertUnorderedList');
      else ul.classList.add('wd-arrow-list');
      return;
    }
    document.execCommand('insertUnorderedList');
    findClosest('ul')?.classList.add('wd-arrow-list');
  });
  const insertArrow = (s) => {
    run(() => {
      const sel = window.getSelection();
      if (sel?.rangeCount) sel.getRangeAt(0).collapse(true);
      document.execCommand('insertText', false, `${s} `);
    });
    setPopover('none');
  };
  const applyLink = () => {
    let url = linkUrl.trim();
    if (!url) return;
    if (!/^(https?:\/\/|mailto:|tel:)/i.test(url)) url = `https://${url}`;
    cmd('createLink', url);
    setPopover('none');
  };
  const handlePaste = (e) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    if (html) document.execCommand('insertHTML', false, sanitizePasted(html));
    else if (text) document.execCommand('insertHTML', false, plainTextToHtml(text));
    emitChange();
  };

  const Btn = ({ title, onClick, active, children }) => (
    <button type="button" className={`wd-rt-btn ${active ? 'wd-rt-btn--active' : ''}`} title={title} onClick={onClick}>{children}</button>
  );

  const toolbar = pos ? (
    <div
      ref={toolbarRef}
      className="wd-rt-toolbar"
      style={{ left: pos.x, ...(pos.below ? { top: pos.y } : { bottom: pos.y }) }}
      onMouseDown={(e) => { if (!e.target.closest('input')) e.preventDefault(); }}
    >
      <div className="wd-rt-row">
        <Btn title="Bold" onClick={() => cmd('bold')}><Bold size={15} /></Btn>
        <Btn title="Italic" onClick={() => cmd('italic')}><Italic size={15} /></Btn>
        <Btn title="Underline" onClick={() => cmd('underline')}><Underline size={15} /></Btn>
        <Btn title="Strikethrough" onClick={() => cmd('strikeThrough')}><Strikethrough size={15} /></Btn>
        <span className="wd-rt-sep" />
        <Btn title="Decrease size" onClick={() => changeSize(-1)}><Minus size={12} />A</Btn>
        <Btn title="Increase size" onClick={() => changeSize(1)}><Plus size={12} />A</Btn>
        <span className="wd-rt-sep" />
        <Btn title="Font style" active={popover === 'font'} onClick={() => togglePopover('font')}><CaseSensitive size={17} /></Btn>
        <Btn title="Font color" active={popover === 'color'} onClick={() => togglePopover('color')}><Baseline size={16} /></Btn>
        <Btn title="Highlight" active={popover === 'highlight'} onClick={() => togglePopover('highlight')}><Highlighter size={15} /></Btn>
        <span className="wd-rt-sep" />
        <Btn title="Bullets" onClick={toggleBullets}><List size={16} /></Btn>
        <Btn title="Numbering" onClick={() => cmd('insertOrderedList')}><ListOrdered size={16} /></Btn>
        <Btn title="Arrow list" onClick={toggleArrowList}><MoveRight size={16} /></Btn>
        <Btn title="Insert arrow" active={popover === 'arrows'} onClick={() => togglePopover('arrows')}><ArrowRight size={16} /></Btn>
        <span className="wd-rt-sep" />
        <Btn title="Align left" onClick={() => cmd('justifyLeft', undefined, true)}><AlignLeft size={15} /></Btn>
        <Btn title="Align center" onClick={() => cmd('justifyCenter', undefined, true)}><AlignCenter size={15} /></Btn>
        <Btn title="Align right" onClick={() => cmd('justifyRight', undefined, true)}><AlignRight size={15} /></Btn>
        <span className="wd-rt-sep" />
        <Btn title="Link" active={popover === 'link'} onClick={() => togglePopover('link')}><Link2 size={15} /></Btn>
        <Btn title="Clear formatting" onClick={() => cmd('removeFormat')}><RemoveFormatting size={15} /></Btn>
      </div>

      {popover === 'font' && (
        <div className="wd-rt-popover">
          {FONT_OPTIONS.map((o) => (
            <button key={o.label} type="button" className="wd-rt-font-option" style={{ fontFamily: o.stack }}
              onClick={() => { cmd('fontName', o.stack, true); setPopover('none'); }}>{o.label}</button>
          ))}
        </div>
      )}
      {popover === 'color' && (
        <div className="wd-rt-popover">
          {TEXT_COLORS.map((c) => (
            <button key={c} type="button" className="wd-rt-swatch" style={{ background: c }} title={c}
              onClick={() => { cmd('foreColor', c, true); setPopover('none'); }} />
          ))}
          <label className="wd-rt-custom">
            <input type="color" defaultValue="#7a4b25" onChange={(e) => cmd('foreColor', e.target.value, true)} /> Custom
          </label>
        </div>
      )}
      {popover === 'highlight' && (
        <div className="wd-rt-popover">
          {HIGHLIGHT_COLORS.map((c) => (
            <button key={c} type="button" className="wd-rt-swatch" style={{ background: c }} title={c}
              onClick={() => { cmd('hiliteColor', c, true); setPopover('none'); }} />
          ))}
          <button type="button" className="wd-rt-font-option" onClick={() => { cmd('hiliteColor', 'transparent', true); setPopover('none'); }}>None</button>
          <label className="wd-rt-custom">
            <input type="color" defaultValue="#fef08a" onChange={(e) => cmd('hiliteColor', e.target.value, true)} /> Custom
          </label>
        </div>
      )}
      {popover === 'arrows' && (
        <div className="wd-rt-popover">
          {ARROW_SYMBOLS.map((s) => (
            <button key={s} type="button" className="wd-rt-arrow" onClick={() => insertArrow(s)}>{s}</button>
          ))}
        </div>
      )}
      {popover === 'link' && (
        <div className="wd-rt-popover">
          <input type="url" className="wd-rt-link-input" placeholder="Paste link (https://...)" value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } }} autoFocus />
          <button type="button" className="wd-btn-apply" onClick={applyLink}>Apply</button>
          <Btn title="Remove link" onClick={() => { cmd('unlink'); setPopover('none'); }}><Unlink size={15} /></Btn>
        </div>
      )}
    </div>
  ) : null;

  return (
    <>
      <div
        ref={editorRef}
        className="wd-rich-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder || 'Write full post content or paste links (https://...)...'}
        onInput={emitChange}
        onBlur={emitChange}
        onPaste={handlePaste}
      />
      {toolbar && createPortal(toolbar, document.body)}
    </>
  );
}

export default function WorshipPostEditorModal({ open = true, initialPost = null, onClose, onSavePost }) {
  const defaults = getDefaultDateAndTime();
  const fileRef = useRef(null);
  const notionEditorRef = useRef(null);

  const initialTitle = cleanObjectReplacementChars(
    initialPost?.title || initialPost?.titleEn || initialPost?.titleTe || ''
  );
  const initialContent = cleanObjectReplacementChars(
    initialPost?.desc || initialPost?.content || initialPost?.descEn || initialPost?.descTe || ''
  );
  const rawInitialDate =
    initialPost?.date ||
    initialPost?.eventDate ||
    (initialPost?.createdAt?.toDate
      ? initialPost.createdAt.toDate().toISOString().slice(0, 10)
      : '');
  const initialDate = normalizeDateInput(rawInitialDate, defaults.date);
  const initialTime = normalizeTimeInput(initialPost?.time || initialPost?.eventTime || '', defaults.time);

  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [imageUrl, setImageUrl] = useState(initialPost?.imageUrl || '');
  const [embedUrls, setEmbedUrls] = useState(Array.isArray(initialPost?.embedUrls) ? initialPost.embedUrls : []);
  const [customEmbedInput, setCustomEmbedInput] = useState('');
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [visible, setVisible] = useState(initialPost ? initialPost.visible !== false : true);
  const [fullWidth, setFullWidth] = useState(Boolean(initialPost?.fullWidth));

  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [showPostDetails, setShowPostDetails] = useState(Boolean(initialPost?.imageUrl));

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const detectedLinks = extractUrls(content);

  const toggleEmbedUrl = (url) => {
    setEmbedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url].slice(0, 10)
    );
  };

  const handleAddCustomEmbed = () => {
    const cleaned = customEmbedInput.trim();
    if (!/^https?:\/\//i.test(cleaned)) {
      setError('Embed URL must start with http:// or https://');
      return;
    }
    setError(null);
    if (!embedUrls.includes(cleaned)) {
      setEmbedUrls((prev) => [...prev, cleaned].slice(0, 10));
    }
    setCustomEmbedInput('');
  };

  const handleImageFile = async (file) => {
    setError(null);
    setUploadingImage(true);
    try {
      const rawDataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target?.result || '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      const fallbackDataUrl = await compressImageDataUrl(file, rawDataUrl);
      const uploaded = await uploadToSniDriveOrFallback(file, {
        fileName: file.name,
        mimeType: file.type,
        subFolder: 'Images',
        fallbackDataUrl,
      });
      if (!uploaded?.url) throw new Error('Photo upload failed.');
      setImageUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a post title.');
      return;
    }
    let liveHtml = content;
    if (notionEditorRef.current?.getHTML) {
      try {
        liveHtml = await notionEditorRef.current.getHTML();
      } catch {
        liveHtml = content;
      }
    }
    const finalContent = cleanObjectReplacementChars((liveHtml || content || '').trim());

    let finalEmbeds = embedUrls.filter((u) => /^https?:\/\//i.test(u));
    const pendingEmbed = customEmbedInput.trim();
    if (/^https?:\/\/\S+$/i.test(pendingEmbed) && !finalEmbeds.includes(pendingEmbed)) {
      finalEmbeds = [...finalEmbeds, pendingEmbed];
    }

    setError(null);
    setSaving(true);
    try {
      await onSavePost({
        title: cleanObjectReplacementChars(title.trim()),
        content: finalContent,
        imageUrl: normalizeImageInput(imageUrl),
        embedUrls: finalEmbeds.slice(0, 10),
        date: date || defaults.date,
        time: time || defaults.time,
        visible,
        fullWidth,
      });
      onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save post.');
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = normalizeImageInput(imageUrl);
  const extraManualEmbeds = embedUrls.filter((u) => !detectedLinks.includes(u));

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wd-post-editor-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 250,
        width: '100vw',
        height: '100vh',
        background: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
      >
        {/* Sticky Full-Screen Minimal Top Bar */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '10px 20px',
            borderBottom: '1px solid #e2e8f0',
            background: '#ffffff',
            flexShrink: 0,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 280px' }}>
            <button
              type="button"
              onClick={onClose}
              className="wd-btn-secondary wd-btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}
              aria-label="Back / Close post editor"
            >
              <X size={15} />
              <span>Close</span>
            </button>
            <input
              id="wd-post-editor-title"
              type="text"
              placeholder="Untitled Page... (Enter Post Title)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              aria-label="Post Title"
              style={{
                flex: 1,
                minWidth: 0,
                border: '1px solid transparent',
                outline: 'none',
                background: '#f8fafc',
                borderRadius: '10px',
                padding: '7px 12px',
                fontSize: '16px',
                fontWeight: 800,
                color: '#071B3B',
                lineHeight: 1.25,
                transition: 'border-color 0.15s, background 0.15s',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = '#C59B27';
                e.currentTarget.style.background = '#ffffff';
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = 'transparent';
                e.currentTarget.style.background = '#f8fafc';
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              role="switch"
              aria-checked={fullWidth}
              onClick={() => setFullWidth((v) => !v)}
              title="Toggle full width page layout"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '5px 8px 5px 10px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                background: fullWidth ? '#f8fafc' : '#f1f5f9',
                color: '#37352f',
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'background 0.15s ease',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <ArrowLeftRight size={14} />
                <span>Full width</span>
              </span>
              <span
                aria-hidden="true"
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  width: '30px',
                  height: '18px',
                  borderRadius: '999px',
                  background: fullWidth ? '#2383e2' : '#c7c5c1',
                  transition: 'background 0.18s ease',
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    background: '#ffffff',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
                    transform: fullWidth ? 'translateX(14px)' : 'translateX(2px)',
                    transition: 'transform 0.18s ease',
                  }}
                />
              </span>
            </button>
            <button
              type="button"
              className="wd-btn-secondary wd-btn-sm"
              onClick={() => setShowPostDetails((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                borderColor: showPostDetails ? '#C59B27' : undefined,
                background: showPostDetails ? '#fffbeb' : undefined,
              }}
            >
              {showPostDetails ? 'Hide Photo & Details' : 'Photo & Details'}
            </button>
            <button
              type="button"
              className="wd-visibility-toggle"
              onClick={() => setVisible((v) => !v)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                borderRadius: '10px',
              }}
              title="Toggle Public / Hidden visibility"
            >
              {visible ? (
                <>
                  <Eye size={14} /> Public
                </>
              ) : (
                <>
                  <EyeOff size={14} /> Hidden
                </>
              )}
            </button>
            <button
              type="submit"
              className="wd-btn-primary"
              disabled={saving || uploadingImage}
              style={{ padding: '7px 18px', fontSize: '13px' }}
            >
              {saving ? 'Publishing...' : initialPost ? 'Update Post' : 'Publish Post'}
            </button>
          </div>
        </header>

        {error && (
          <div style={{ padding: '8px 20px 0', flexShrink: 0 }}>
            <div className="wd-status-banner wd-status-banner--error">{error}</div>
          </div>
        )}

        {/* Full-Width Scrollable Free-Note Writing Surface */}
        <div
          style={{
            flex: 1,
            width: '100%',
            overflowY: 'auto',
            overflowX: 'hidden',
            background: '#ffffff',
          }}
        >
            <div
              style={{
                width: '100%',
                maxWidth: '100%',
                padding: '10px clamp(12px, 3vw, 36px) 96px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >

            {/* Collapsible Cover Photo / Date / Time / Embeds Panel */}
            {showPostDetails && (
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '14px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >

          <div className="wd-field-block">
            <span className="wd-field-label">
              Photo (Upload Image or Paste Image / YouTube Link)
            </span>
            <div className="wd-inline-add-row">
              <input
                type="text"
                className="wd-field-input"
                placeholder="Paste image URL or YouTube link..."
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImageFile(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="wd-btn-secondary wd-btn-sm"
                disabled={uploadingImage}
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={15} /> {uploadingImage ? 'Uploading...' : 'Upload'}
              </button>
            </div>
            {previewUrl && (
              <div className="wd-post-preview-thumb">
                <img src={previewUrl} alt="Post preview" />
                <button
                  type="button"
                  className="wd-icon-btn wd-post-preview-clear"
                  title="Remove photo"
                  onClick={() => setImageUrl('')}
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          <div className="wd-grid-3">
            <label className="wd-field-block">
              <span className="wd-field-label">Date</span>
              <input
                type="date"
                className="wd-field-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </label>

            <label className="wd-field-block">
              <span className="wd-field-label">Time</span>
              <input
                type="time"
                className="wd-field-input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </label>

            <div className="wd-field-block">
              <span className="wd-field-label">Visibility</span>
              <button
                type="button"
                className={`wd-visibility-toggle ${
                  visible ? 'wd-visibility-toggle--show' : 'wd-visibility-toggle--hide'
                }`}
                onClick={() => setVisible((v) => !v)}
              >
                {visible ? (
                  <>
                    <Eye size={15} /> Show (Public)
                  </>
                ) : (
                  <>
                    <EyeOff size={15} /> Hidden
                  </>
                )}
              </button>
            </div>
          </div>

            </div>
            )}

            {/* Full-Width Free-Note Block Page Editor */}
            <div
              style={{
                width: '100%',
                maxWidth: fullWidth ? '100%' : '900px',
                margin: '0 auto',
                minHeight: '68vh',
                transition: 'max-width 0.2s ease',
              }}
            >
              <NotionEditor
                key={initialPost?.id || 'new-post'}
                ref={notionEditorRef}
                initialContent={initialContent}
                onChange={setContent}
                editable={true}
              />
            </div>

            {detectedLinks.length > 0 || extraManualEmbeds.length > 0 ? (
              <div className="wd-embed-panel" style={{ marginTop: '16px' }}>
            <div className="wd-embed-head">
              <span className="wd-field-label wd-icon-label">
                <Code2 size={14} /> Embed Links Option
              </span>
              <span className="wd-embed-sub">
                Choose which links embed inline on the post page
              </span>
            </div>

            {detectedLinks.length > 0 && (
              <div className="wd-links-list">
                {detectedLinks.map((url) => {
                  const isEmbedded = embedUrls.includes(url);
                  return (
                    <div key={url} className="wd-link-row">
                      <div className="wd-link-meta">
                        <Link2 size={13} />
                        <span className="wd-link-url" title={url}>{url}</span>
                        <span className="wd-pill">{embedLabel(url)}</span>
                      </div>
                      <button
                        type="button"
                        className={`wd-btn-xs ${isEmbedded ? 'wd-btn-xs--on' : ''}`}
                        onClick={() => toggleEmbedUrl(url)}
                      >
                        <Code2 size={12} />
                        {isEmbedded ? 'Embedded' : 'Embed'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="wd-add-row">
              <input
                type="text"
                className="wd-input"
                placeholder="Or paste a link to embed (YouTube, Drive, or webpage URL)..."
                value={customEmbedInput}
                onChange={(e) => setCustomEmbedInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomEmbed();
                  }
                }}
              />
              <button type="button" className="wd-btn-sm" onClick={handleAddCustomEmbed}>
                <Plus size={14} /> Embed
              </button>
            </div>

            {extraManualEmbeds.length > 0 && (
              <div className="wd-links-list">
                {extraManualEmbeds.map((url) => (
                  <div key={url} className="wd-link-row">
                    <div className="wd-link-meta">
                      <Code2 size={13} />
                      <span className="wd-link-url" title={url}>{url}</span>
                    </div>
                    <button
                      type="button"
                      className="wd-icon-del"
                      title="Remove embed"
                      onClick={() => toggleEmbedUrl(url)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            </div>
            ) : null}

            {error && <div className="wd-status-banner wd-status-banner--error">{error}</div>}
          </div>
        </div>
      </form>
    </div>
  );

  return createPortal(modal, document.body);
}
