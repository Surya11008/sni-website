import { useEffect, useId } from 'react';
import { ExternalLink, Download } from 'lucide-react';
import { NotionLinkPreview, NotionEmbed, getEmbedInfo } from './notion';
import { cleanObjectReplacementChars, loadGoogleFont } from '../utils/fontManager';
import { TELUGU_FONTS_CATALOG, loadTeluguGoogleFont } from '../utils/teluguFonts';
import { classifyFile } from '../utils/editorFileUpload';
import { sanitizeHtml } from '../utils/security';
import { openPrintDownloadModal } from './GlobalPrintDownloadModal';

/**
 * RichContentRenderer
 * Renders structured markdown-like rich text into responsive Tailwind styled HTML.
 * Supports:
 * - Headings (#, ##, ###)
 * - Blockquotes / Scripture passages (> text)
 * - Lists (- item, 1. item)
 * - Bold (**text**), Italic (*text*), Highlights (==text==)
 * - Links ([text](url))
 * - Images (![alt](url))
 * - Embedded Videos (YouTube / Vimeo / Video links)
 * - Notion Web Bookmarks & Live Embeds
 * - Raw HTML from Google Docs & BlockNote Rich Text Editor
 */
export default function RichContentRenderer({
  content = '',
  isTelugu = false,
  className = '',
  fontFamily = '',
  contentFontFamily = '',
}) {
  const activeFont = contentFontFamily || fontFamily || '';
  const rawId = useId();
  const rendererId = `rich-renderer-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useEffect(() => {
    if (activeFont) {
      loadGoogleFont(activeFont);
    }
  }, [activeFont]);

  // Auto-load any inline Google Fonts ([data-sni-font] or style="font-family:...") used inside the post
  useEffect(() => {
    if (!content || typeof document === 'undefined') return;
    const foundFonts = new Set();
    const attrRe = /data-sni-font=["']([^"']+)["']/gi;
    let m;
    while ((m = attrRe.exec(content)) !== null) {
      if (m[1]) foundFonts.add(m[1].trim());
    }
    const styleRe = /font-family\s*:\s*([^;}"']+)/gi;
    while ((m = styleRe.exec(content)) !== null) {
      const first = (m[1] || '')
        .replace(/&quot;|&#34;|&#x22;|&apos;|&#39;/gi, '')
        .split(',')[0]
        .replace(/['"]/g, '')
        .trim();
      if (first && /^[a-zA-Z0-9\s-]+$/.test(first)) foundFonts.add(first);
    }
    foundFonts.forEach((fontName) => {
      const key = fontName.toLowerCase();
      const teluguMatch = TELUGU_FONTS_CATALOG.find(
        (f) => f.cssFamily.toLowerCase() === key || f.name.toLowerCase() === key
      );
      if (teluguMatch && teluguMatch.google) {
        loadTeluguGoogleFont(teluguMatch);
      } else {
        loadGoogleFont(fontName);
      }
    });
  }, [content]);

  if (!content) return null;

  // Clean [OBJ] (U+FFFC / U+FFFD) replacement characters completely
  let sanitizedContent = cleanObjectReplacementChars(content);
  if (!sanitizedContent) return null;

  const fontStyle = activeFont ? { fontFamily: `'${activeFont}', sans-serif` } : undefined;

  // Check if content is HTML (from BlockNote or Google Docs)
  const isHtml = /<[a-z][\s\S]*>/i.test(sanitizedContent);
  if (isHtml) {
    // Parse HTML into clean segments so inline images, videos, embeds, and bookmarks render richly
    const segments = [];
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(sanitizedContent, 'text/html');
      // Turn plain URLs pasted/typed inside HTML text into clickable links automatically
      const textNodes = [];
      const collectText = (n) => {
        n.childNodes.forEach((c) => {
          if (c.nodeType === 3) textNodes.push(c);
          else if (c.nodeType === 1 && !['A', 'SCRIPT', 'STYLE', 'CODE', 'PRE'].includes(c.tagName)) collectText(c);
        });
      };
      collectText(doc.body);
      textNodes.forEach((tn) => {
        const val = tn.data || '';
        const urlRe = /(https?:\/\/[^\s<>"']+)/gi;
        if (!urlRe.test(val)) return;
        urlRe.lastIndex = 0;
        const frag = doc.createDocumentFragment();
        let last = 0;
        let m;
        while ((m = urlRe.exec(val)) !== null) {
          if (m.index > last) frag.appendChild(doc.createTextNode(val.slice(last, m.index)));
          const clean = m[0].replace(/[.,!?;:)]+$/, '');
          const trail = m[0].slice(clean.length);
          const a = doc.createElement('a');
          a.setAttribute('href', clean);
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
          a.textContent = clean;
          frag.appendChild(a);
          if (trail) frag.appendChild(doc.createTextNode(trail));
          last = m.index + m[0].length;
        }
        if (last < val.length) frag.appendChild(doc.createTextNode(val.slice(last)));
        tn.parentNode?.replaceChild(frag, tn);
      });
      const parseContainerNodes = (nodeList, keyPrefix = 'n') => {
        const out = [];
        let htmlBuffer = '';

        const flush = (key) => {
          if (htmlBuffer.trim()) {
            out.push({ type: 'html', html: htmlBuffer, key });
            htmlBuffer = '';
          }
        };

        Array.from(nodeList).forEach((node, idx) => {
          const itemKey = `${keyPrefix}-${idx}`;
          if (node.nodeType === 1) {
            const el = node;
            const tag = el.tagName?.toLowerCase();
            const trimmedText = (el.textContent || '').trim();

            // 0-col. Multi-column layout container (.bn-block-column-list)
            // Must be checked BEFORE querySelector('[data-sni-embed]') so ALL sibling columns & videos render!
            const isColumnList =
              el.classList?.contains('bn-block-column-list') ||
              el.getAttribute('data-content-type') === 'columnList';
            if (isColumnList) {
              const colNodes = Array.from(el.children).filter(
                (child) =>
                  child.classList?.contains('bn-block-column') ||
                  child.getAttribute('data-content-type') === 'column'
              );
              const effectiveCols = colNodes.length > 0 ? colNodes : Array.from(el.children);
              if (effectiveCols.length > 0) {
                flush(`html-${itemKey}`);
                out.push({
                  type: 'columns',
                  key: `cols-${itemKey}`,
                  columns: effectiveCols.map((colEl, cIdx) => {
                    const flexGrowVal = parseFloat(colEl.style?.flexGrow || '');
                    const dataWidthVal = parseFloat(colEl.getAttribute('data-width') || '');
                    const weight =
                      Number.isFinite(flexGrowVal) && flexGrowVal > 0
                        ? flexGrowVal
                        : Number.isFinite(dataWidthVal) && dataWidthVal > 0
                          ? dataWidthVal
                          : 1;
                    return {
                      key: `col-${itemKey}-${cIdx}`,
                      weight,
                      segments: parseContainerNodes(colEl.childNodes, `${itemKey}-c${cIdx}`),
                    };
                  }),
                });
                return;
              }
            }

            // If a wrapper div contains a columnList inside (e.g. BlockNote outer wrapper), recurse into it
            const nestedColumnList = el.querySelector?.(':scope > .bn-block-column-list');
            if (nestedColumnList) {
              flush(`html-${itemKey}`);
              out.push(...parseContainerNodes([nestedColumnList], `${itemKey}-wrap`));
              return;
            }

            // 0. Custom SNI Resizable Embed / Bookmark blocks saved from NotionEditor
            const sniEmbedType =
              el.getAttribute('data-sni-embed') ||
              el.querySelector?.('[data-sni-embed]')?.getAttribute('data-sni-embed');
            if (sniEmbedType) {
              const allEmbeds = el.hasAttribute('data-sni-embed')
                ? [el]
                : Array.from(el.querySelectorAll('[data-sni-embed]'));
              if (allEmbeds.length === 1) {
                const targetNode = allEmbeds[0];
                const rawUrl =
                  targetNode?.getAttribute('data-url') ||
                  targetNode?.querySelector('a')?.getAttribute('href') ||
                  '';
                const customWidth = targetNode?.getAttribute('data-width') || '';
                const align = targetNode?.getAttribute('data-align') || 'center';
                if (rawUrl) {
                  flush(`html-${itemKey}`);
                  out.push({
                    type: sniEmbedType === 'bookmark' ? 'bookmark' : 'embed',
                    url: rawUrl,
                    customWidth,
                    align,
                    key: `sni-${itemKey}`,
                  });
                  return;
                }
              } else if (allEmbeds.length > 1) {
                flush(`html-${itemKey}`);
                allEmbeds.forEach((targetNode, eIdx) => {
                  const embKind = targetNode.getAttribute('data-sni-embed') || 'embed';
                  const rawUrl =
                    targetNode.getAttribute('data-url') ||
                    targetNode.querySelector('a')?.getAttribute('href') ||
                    '';
                  if (rawUrl) {
                    out.push({
                      type: embKind === 'bookmark' ? 'bookmark' : 'embed',
                      url: rawUrl,
                      customWidth: targetNode.getAttribute('data-width') || '',
                      align: targetNode.getAttribute('data-align') || 'center',
                      key: `sni-${itemKey}-${eIdx}`,
                    });
                  }
                });
                return;
              }
            }

            // 0b. Notion Callout block
            if (el.hasAttribute('data-sni-callout')) {
              const icon = el.getAttribute('data-icon') || '💡';
              const tone = el.getAttribute('data-tone') || 'slate';
              const innerHtml = el.innerHTML || '';
              flush(`html-${itemKey}`);
              out.push({
                type: 'callout',
                icon,
                tone,
                html: innerHtml,
                key: `callout-${itemKey}`,
              });
              return;
            }

            // 0c. Custom Uploaded File Attachment block (sniFile)
            const fileNode = el.hasAttribute('data-sni-file')
              ? el
              : el.querySelector?.('[data-sni-file]');
            if (fileNode) {
              const rawUrl = fileNode.getAttribute('data-url') || '';
              if (rawUrl) {
                flush(`html-${itemKey}`);
                out.push({
                  type: 'file',
                  url: rawUrl,
                  downloadUrl: fileNode.getAttribute('data-download-url') || rawUrl,
                  name: fileNode.getAttribute('data-name') || 'Attached File',
                  sizeLabel: fileNode.getAttribute('data-size') || '',
                  typeLabel: fileNode.getAttribute('data-type') || 'FILE',
                  mimeType: fileNode.getAttribute('data-mime') || '',
                  key: `file-${itemKey}`,
                });
                return;
              }
            }

            // 1. Direct <video> or BlockNote video block container
            const videoEl = tag === 'video' ? el : el.querySelector?.('video');
            if (videoEl) {
              const vSrc = videoEl.getAttribute('src') || videoEl.querySelector?.('source')?.getAttribute('src') || '';
              if (vSrc) {
                flush(`html-${itemKey}`);
                out.push({ type: 'embed', url: vSrc, key: `vid-${itemKey}` });
                return;
              }
            }

            // 1b. Direct <iframe> or container wrapping an <iframe>
            const iframeEl = tag === 'iframe' ? el : el.querySelector?.('iframe');
            if (iframeEl) {
              const iSrc = iframeEl.getAttribute('src') || '';
              if (iSrc) {
                const rawW = parseFloat(iframeEl.getAttribute('width') || '');
                const rawH = parseFloat(iframeEl.getAttribute('height') || '');
                const ratio = rawW > 0 && rawH > 0 ? `${rawW} / ${rawH}` : '';
                flush(`html-${itemKey}`);
                out.push({ type: 'embed', url: iSrc, aspectRatio: ratio, key: `ifr-${itemKey}` });
                return;
              }
            }

            // 2. Explicit inline [embed](url), [video](url), or [bookmark](url) paragraph
            const embedTokenMatch = trimmedText.match(/^\[(?:embed|video)\]\((https?:\/\/[^\s)]+)\)$/i);
            if (embedTokenMatch) {
              flush(`html-${itemKey}`);
              out.push({ type: 'embed', url: embedTokenMatch[1], key: `emb-${itemKey}` });
              return;
            }

            const bookmarkTokenMatch = trimmedText.match(/^\[(?:bookmark|link)\]\((https?:\/\/[^\s)]+)\)$/i);
            if (bookmarkTokenMatch) {
              flush(`html-${itemKey}`);
              out.push({ type: 'bookmark', url: bookmarkTokenMatch[1], key: `bmk-${itemKey}` });
              return;
            }

            // 3. Standalone YouTube / Vimeo URL inside its own <p>
            if (
              tag === 'p' &&
              /^https?:\/\/[^\s]+$/i.test(trimmedText) &&
              (/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=))/i.test(trimmedText) ||
                /vimeo\.com\/\d+/i.test(trimmedText))
            ) {
              flush(`html-${itemKey}`);
              out.push({ type: 'embed', url: trimmedText, key: `yt-${itemKey}` });
              return;
            }

            htmlBuffer += el.outerHTML;
          } else if (node.nodeType === 3 && (node.textContent || '').trim()) {
            htmlBuffer += `<p>${node.textContent}</p>`;
          }
        });
        flush(`html-${keyPrefix}-end`);
        return out;
      };

      segments.push(...parseContainerNodes(doc.body.childNodes, 'root'));
    } catch {
      segments.push({ type: 'html', html: sanitizedContent, key: 'fallback' });
    }

    return (
      <div
        id={rendererId}
        className={`rich-html-content text-[#1f1b16] ${className}`}
        style={fontStyle}
      >
        <style>{`
          #${rendererId} .rich-html-chunk {
            color: #1f1b16;
            font-size: 0.95rem;
            line-height: 1.65;
            font-weight: 400;
            word-break: break-word;
            overflow-wrap: anywhere;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
            text-rendering: optimizeLegibility;
          }
          #${rendererId} .rich-html-chunk div,
          #${rendererId} .rich-html-chunk p {
            margin: 0;
          }
          #${rendererId} .rich-html-chunk p:empty,
          #${rendererId} .rich-html-chunk .bn-inline-content:empty {
            min-height: 1.45em;
          }
          #${rendererId} .rich-html-chunk .bn-block-outer {
            margin: 0.15em 0;
          }
          #${rendererId} .rich-html-chunk .bn-block-content {
            padding: 2px 0;
          }
          /* Preserve exact BlockNote text alignments */
          #${rendererId} .rich-html-chunk [data-text-alignment="left"] { text-align: left; }
          #${rendererId} .rich-html-chunk [data-text-alignment="center"] { text-align: center; }
          #${rendererId} .rich-html-chunk [data-text-alignment="right"] { text-align: right; }
          #${rendererId} .rich-html-chunk [data-text-alignment="justify"] { text-align: justify; }
          /* Preserve exact BlockNote background highlight colors (full-width bars) */
          #${rendererId} .rich-html-chunk [data-background-color] {
            border-radius: 4px;
            padding: 3px 8px;
          }
          #${rendererId} .rich-html-chunk [data-background-color="gray"] { background-color: #ebeced; }
          #${rendererId} .rich-html-chunk [data-background-color="brown"] { background-color: #e9e5e3; }
          #${rendererId} .rich-html-chunk [data-background-color="red"] { background-color: #fbe4e4; }
          #${rendererId} .rich-html-chunk [data-background-color="orange"] { background-color: #faebdd; }
          #${rendererId} .rich-html-chunk [data-background-color="yellow"] { background-color: #fbf3db; }
          #${rendererId} .rich-html-chunk [data-background-color="green"] { background-color: #ddedea; }
          #${rendererId} .rich-html-chunk [data-background-color="blue"] { background-color: #ddebf1; }
          #${rendererId} .rich-html-chunk [data-background-color="purple"] { background-color: #eae4f2; }
          #${rendererId} .rich-html-chunk [data-background-color="pink"] { background-color: #f4dfeb; }
          /* Preserve exact BlockNote text colors */
          #${rendererId} .rich-html-chunk [data-text-color="gray"] { color: #787774; }
          #${rendererId} .rich-html-chunk [data-text-color="brown"] { color: #9f6b53; }
          #${rendererId} .rich-html-chunk [data-text-color="red"] { color: #d44c47; }
          #${rendererId} .rich-html-chunk [data-text-color="orange"] { color: #d9730d; }
          #${rendererId} .rich-html-chunk [data-text-color="yellow"] { color: #cb912f; }
          #${rendererId} .rich-html-chunk [data-text-color="green"] { color: #448361; }
          #${rendererId} .rich-html-chunk [data-text-color="blue"] { color: #337ea9; }
          #${rendererId} .rich-html-chunk [data-text-color="purple"] { color: #9065b0; }
          #${rendererId} .rich-html-chunk [data-text-color="pink"] { color: #c14c8a; }
          /* Ensure inline fonts & colors from editor always win via their inline style attributes */
          /* Checkbox / To-do list items saved from BlockNote */
          #${rendererId} .rich-html-chunk [data-content-type="checkListItem"] {
            display: flex;
            align-items: flex-start;
            gap: 0.5rem;
          }
          #${rendererId} .rich-html-chunk [data-content-type="checkListItem"] input[type="checkbox"] {
            margin-top: 0.3rem;
            accent-color: #0F294A;
          }
          /* Preserve BlockNote horizontal rules */
          #${rendererId} .rich-html-chunk hr {
            border: 0;
            border-top: 1px solid #cbd5e1;
            margin: 1rem 0;
          }
          /* Preserve multi-column layout spacing when nested */
          #${rendererId} .rich-html-chunk .bn-block-group {
            margin: 0;
          }
          #${rendererId} .rich-html-chunk .bn-block-group .bn-block-group {
            padding-left: 1.5rem;
          }
          #${rendererId} .rich-html-chunk u {
            text-decoration: underline;
          }
          #${rendererId} .rich-html-chunk s,
          #${rendererId} .rich-html-chunk strike,
          #${rendererId} .rich-html-chunk del {
            text-decoration: line-through;
          }
          #${rendererId} .rich-html-chunk em,
          #${rendererId} .rich-html-chunk i {
            font-style: italic;
          }
          #${rendererId} .rich-html-chunk ul {
            list-style: disc;
            padding-left: 1.6em;
            margin: 0.35em 0;
          }
          #${rendererId} .rich-html-chunk ol {
            list-style: decimal;
            padding-left: 1.6em;
            margin: 0.35em 0;
          }
          #${rendererId} .rich-html-chunk li {
            margin: 0.2em 0;
          }
          #${rendererId} .rich-html-chunk h1,
          #${rendererId} .rich-html-chunk h2,
          #${rendererId} .rich-html-chunk h3 {
            color: #1f1b16;
            font-weight: 700;
            margin: 0.65em 0 0.3em;
            line-height: 1.3;
          }
          #${rendererId} .rich-html-chunk h1 { font-size: 1.65rem; }
          #${rendererId} .rich-html-chunk h2 { font-size: 1.3rem; }
          #${rendererId} .rich-html-chunk h3 { font-size: 1.12rem; }
          #${rendererId} .rich-html-chunk blockquote {
            border-left: 3px solid #7a4b25;
            padding-left: 12px;
            margin: 0.5em 0;
            color: #5d554b;
          }
          #${rendererId} .rich-html-chunk img {
            border-radius: 0.75rem;
            max-width: 100%;
            height: auto;
            margin: 1.25rem auto;
            display: block;
          }
          #${rendererId} .rich-html-chunk img:not([width]):not([style*="width"]) {
            width: auto;
          }
          #${rendererId} .rich-html-chunk video {
            border-radius: 0.75rem;
            width: auto;
            max-width: 100%;
            max-height: 85vh;
            height: auto;
            margin: 1.25rem auto;
            display: block;
          }
          #${rendererId} .rich-html-chunk a[data-sni-mention="true"] {
            display: inline-flex;
            align-items: center;
            gap: 0.3rem;
            padding: 0.1rem 0.5rem;
            border-radius: 0.45rem;
            background: #f1f5f9 !important;
            border: 1px solid #e2e8f0;
            color: #0f172a;
            text-decoration: none;
            font-size: 0.92em;
            font-weight: 600;
            vertical-align: baseline;
          }
          #${rendererId} .rich-html-chunk a[data-sni-mention="true"]:hover {
            background: #e2e8f0 !important;
          }
          #${rendererId} .rich-html-chunk a:not([data-sni-mention="true"]) {
            color: #7a4b25;
            text-decoration: underline;
            font-weight: 600;
          }
          #${rendererId} .rich-html-chunk strong,
          #${rendererId} .rich-html-chunk b {
            font-weight: 700;
          }
          #${rendererId} .rich-html-chunk ul.wd-arrow-list,
          #${rendererId} .rich-html-chunk ul.arrow-list {
            list-style: none;
            padding-left: 0.3em;
          }
          #${rendererId} .rich-html-chunk ul.wd-arrow-list > li::before,
          #${rendererId} .rich-html-chunk ul.arrow-list > li::before {
            content: '\\27A4';
            color: #7a4b25;
            margin-right: 0.55em;
            font-size: 0.85em;
          }
          ${activeFont ? `
            #${rendererId} .rich-html-chunk {
              font-family: '${activeFont}', sans-serif;
            }
          ` : ''}
        `}</style>
        {(() => {
          const renderSegments = (segs) =>
            segs.map((seg) => {
              if (seg.type === 'columns') {
                return (
                  <div
                    key={seg.key}
                    className="my-5 flex flex-col md:flex-row items-stretch gap-4 w-full"
                    style={{ width: '100%' }}
                  >
                    {seg.columns.map((col) => (
                      <div
                        key={col.key}
                        className="min-w-0 w-full"
                        style={{ flex: `${col.weight} 1 0%`, minWidth: 0 }}
                      >
                        {renderSegments(col.segments)}
                      </div>
                    ))}
                  </div>
                );
              }
              if (seg.type === 'embed') {
                return (
                  <div key={seg.key} className="my-5">
                    <NotionEmbed
                      url={seg.url}
                      aspectRatio={seg.aspectRatio || ''}
                      customWidth={seg.customWidth || ''}
                      align={seg.align || 'center'}
                    />
                  </div>
                );
              }
              if (seg.type === 'bookmark') {
                return (
                  <div
                    key={seg.key}
                    className={`my-5 ${
                      seg.align === 'right'
                        ? 'ml-auto mr-0'
                        : seg.align === 'center'
                          ? 'mx-auto'
                          : 'mr-auto ml-0'
                    }`}
                    style={seg.customWidth ? { width: seg.customWidth, maxWidth: '100%' } : undefined}
                  >
                    <NotionLinkPreview url={seg.url} />
                  </div>
                );
              }
              if (seg.type === 'file') {
                const fInfo = classifyFile({ name: seg.name, mimeType: seg.mimeType });
                return (
                  <div
                    key={seg.key}
                    className="my-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50 shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-xl shrink-0">
                        {fInfo.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#0F294A] break-words">{seg.name}</div>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mt-0.5">
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[#0F294A] text-[10px] font-bold">
                            {seg.typeLabel || fInfo.label}
                          </span>
                          {seg.sizeLabel && <span>{seg.sizeLabel}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openPrintDownloadModal({
                            title: seg.name || 'Attached File',
                            categoryLabel: seg.typeLabel || fInfo.label || 'SNI File',
                            contentHtml: `<p>Protected SNI file attachment: <strong>${seg.name || 'File'}</strong>${seg.sizeLabel ? ` (${seg.sizeLabel})` : ''}</p>`,
                            fileUrl: seg.downloadUrl || seg.url,
                            fileName: seg.name || 'file',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6B3E16] hover:bg-[#522E0F] text-white text-xs font-bold transition cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Print &amp; Download</span>
                      </button>
                      <a
                        href={seg.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[#0F294A] text-xs font-bold no-underline transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </a>
                    </div>
                  </div>
                );
              }
              if (seg.type === 'callout') {
                const toneStyles = {
                  blue: 'bg-sky-50/90 border-sky-200 text-slate-800',
                  amber: 'bg-amber-50/90 border-amber-200 text-slate-900',
                  emerald: 'bg-emerald-50/90 border-emerald-200 text-slate-800',
                  rose: 'bg-rose-50/90 border-rose-200 text-slate-800',
                  slate: 'bg-slate-50 border-slate-200 text-slate-800',
                };
                return (
                  <div
                    key={seg.key}
                    className={`my-5 flex items-start gap-3.5 px-4 py-3.5 rounded-xl border ${
                      toneStyles[seg.tone] || toneStyles.slate
                    }`}
                  >
                    <span className="text-xl leading-none select-none shrink-0 mt-0.5">{seg.icon}</span>
                    <div
                      className="rich-html-chunk flex-1 min-w-0"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(seg.html) }}
                    />
                  </div>
                );
              }
              return (
                <div
                  key={seg.key}
                  className="rich-html-chunk"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(seg.html) }}
                />
              );
            });
          return renderSegments(segments);
        })()}
      </div>
    );
  }

  // Helper to extract YouTube video ID
  const getYouTubeId = (url) => {
    if (!url) return null;
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    return match ? match[1] : null;
  };

  // Helper to extract Vimeo video ID
  const getVimeoId = (url) => {
    if (!url) return null;
    const match = url.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)(?:$|\/|\?)/);
    return match ? match[3] : null;
  };

  // Split into blocks by lines
  const lines = content.split('\n');

  const renderInline = (text) => {
    if (!text) return null;

    // Tokenize for links: [text](url)
    const linkRegex = /\[(.*?)\]\((.*?)\)/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = linkRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: 'text', val: text.substring(lastIndex, match.index) });
      }
      parts.push({ type: 'link', label: match[1], url: match[2] });
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
      parts.push({ type: 'text', val: text.substring(lastIndex) });
    }

    return parts.map((part, pIdx) => {
      if (part.type === 'link') {
        const isExternal = part.url.startsWith('http');
        return (
          <a
            key={pIdx}
            href={part.url}
            target={isExternal ? '_blank' : '_self'}
            rel={isExternal ? 'noreferrer' : ''}
            className="text-[#C59B27] hover:underline font-bold inline-flex items-center gap-1 mx-0.5 break-words"
          >
            <span>{part.label}</span>
            {isExternal && <ExternalLink className="w-3.5 h-3.5 inline shrink-0" />}
          </a>
        );
      }

      // Format bold, italic, highlight in text
      let subText = part.val;
      const splitTokens = subText.split(/(\*\*.*?\*\*|\*.*?\*|==.*?==)/g);

      return (
        <span key={pIdx}>
          {splitTokens.map((token, tIdx) => {
            if (!token) return null;
            if (token.startsWith('**') && token.endsWith('**')) {
              return (
                <strong key={tIdx} className="font-extrabold text-[#0F294A]">
                  {token.slice(2, -2)}
                </strong>
              );
            } else if (token.startsWith('==') && token.endsWith('==')) {
              return (
                <span
                  key={tIdx}
                  className="font-bold text-[#0F294A]"
                >
                  {token.slice(2, -2)}
                </span>
              );
            } else if (token.startsWith('*') && token.endsWith('*')) {
              return (
                <em key={tIdx} className="italic text-slate-700">
                  {token.slice(1, -1)}
                </em>
              );
            }
            return token;
          })}
        </span>
      );
    });
  };

  // Group lines into blocks
  const blocks = [];
  let currentList = null;

  lines.forEach((rawLine) => {
    const line = rawLine.trim();

    if (!line) {
      if (currentList) {
        blocks.push(currentList);
        currentList = null;
      }
      return;
    }

    // Standalone URL on a line: Automatic Notion Embed or Notion Web Bookmark
    if (line.startsWith('http://') || line.startsWith('https://')) {
      if (currentList) { blocks.push(currentList); currentList = null; }
      
      const ytId = getYouTubeId(line);
      if (ytId) {
        blocks.push({
          type: 'video',
          provider: 'youtube',
          url: line,
          embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
        });
        return;
      }

      const vimeoId = getVimeoId(line);
      if (vimeoId) {
        blocks.push({
          type: 'video',
          provider: 'vimeo',
          url: line,
          embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
        });
        return;
      }

      const embedInfo = getEmbedInfo(line);
      if (embedInfo.type === 'audio' || embedInfo.type === 'spotify' || embedInfo.type === 'pdf' || embedInfo.type === 'image' || embedInfo.type === 'video-file') {
        blocks.push({ type: 'embed', url: line, info: embedInfo });
        return;
      }

      // Default: Notion Web Bookmark preview card
      blocks.push({ type: 'bookmark', url: line });
      return;
    }

    // Explicit [embed](url) or [video](url)
    if ((line.toLowerCase().startsWith('[embed](') || line.toLowerCase().startsWith('[video](')) && line.endsWith(')')) {
      if (currentList) { blocks.push(currentList); currentList = null; }
      const url = line.slice(8, -1).trim();
      blocks.push({ type: 'embed', url });
      return;
    }

    // Explicit [bookmark](url)
    if (line.toLowerCase().startsWith('[bookmark](') && line.endsWith(')')) {
      if (currentList) { blocks.push(currentList); currentList = null; }
      const url = line.slice(11, -1).trim();
      blocks.push({ type: 'bookmark', url });
      return;
    }

    // Heading 1
    if (line.startsWith('# ')) {
      if (currentList) { blocks.push(currentList); currentList = null; }
      blocks.push({ type: 'h1', content: line.slice(2) });
    }
    // Heading 2
    else if (line.startsWith('## ')) {
      if (currentList) { blocks.push(currentList); currentList = null; }
      blocks.push({ type: 'h2', content: line.slice(3) });
    }
    // Heading 3
    else if (line.startsWith('### ')) {
      if (currentList) { blocks.push(currentList); currentList = null; }
      blocks.push({ type: 'h3', content: line.slice(4) });
    }
    // Blockquote
    else if (line.startsWith('> ')) {
      if (currentList) { blocks.push(currentList); currentList = null; }
      blocks.push({ type: 'quote', content: line.slice(2) });
    }
    // Horizontal divider
    else if (line === '---' || line === '***') {
      if (currentList) { blocks.push(currentList); currentList = null; }
      blocks.push({ type: 'hr' });
    }
    // Image: ![alt](url)
    else if (line.startsWith('![') && line.includes('](')) {
      if (currentList) { blocks.push(currentList); currentList = null; }
      const match = line.match(/!\[(.*?)\]\((.*?)\)/);
      if (match) {
        blocks.push({ type: 'image', alt: match[1], url: match[2] });
      }
    }
    // Bullet list
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!currentList || currentList.type !== 'ul') {
        if (currentList) blocks.push(currentList);
        currentList = { type: 'ul', items: [] };
      }
      currentList.items.push(line.slice(2));
    }
    // Numbered list
    else if (/^\d+\.\s/.test(line)) {
      if (!currentList || currentList.type !== 'ol') {
        if (currentList) blocks.push(currentList);
        currentList = { type: 'ol', items: [] };
      }
      currentList.items.push(line.replace(/^\d+\.\s/, ''));
    }
    // Standard paragraph
    else {
      if (currentList) { blocks.push(currentList); currentList = null; }
      blocks.push({ type: 'p', content: line });
    }
  });

  if (currentList) {
    blocks.push(currentList);
  }

  return (
    <div
      id={rendererId}
      className={`rich-content-container space-y-5 text-[#050b14] font-medium text-base sm:text-lg lg:text-xl leading-relaxed sm:leading-loose ${
        isTelugu && !activeFont ? 'font-telugu' : ''
      } ${className}`}
      style={fontStyle}
    >
      <style>{`
        #${rendererId} {
          color: #050b14 !important;
          font-weight: 550;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
        }
        #${rendererId} p,
        #${rendererId} li,
        #${rendererId} td,
        #${rendererId} blockquote {
          color: #050b14 !important;
          font-weight: 550 !important;
          line-height: 1.9 !important;
        }
        ${activeFont ? `
          #${rendererId},
          #${rendererId} *,
          #${rendererId} p,
          #${rendererId} span,
          #${rendererId} div,
          #${rendererId} h1,
          #${rendererId} h2,
          #${rendererId} h3,
          #${rendererId} h4,
          #${rendererId} h5,
          #${rendererId} h6,
          #${rendererId} li,
          #${rendererId} blockquote {
            font-family: '${activeFont}', sans-serif !important;
          }
        ` : ''}
      `}</style>
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'video':
            return <NotionEmbed key={idx} url={block.url || block.embedUrl} />;
          case 'bookmark':
            return <NotionLinkPreview key={idx} url={block.url} />;
          case 'embed':
            return <NotionEmbed key={idx} url={block.url} />;
          case 'h1':
            return (
              <h2
                key={idx}
                className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-[#0F294A] pt-4 pb-2 border-b border-slate-200 leading-tight ${
                  isTelugu ? 'font-krishna' : 'font-serif'
                }`}
              >
                {renderInline(block.content)}
              </h2>
            );
          case 'h2':
            return (
              <h3
                key={idx}
                className={`text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-[#C59B27] pt-3 pb-2 leading-tight ${
                  isTelugu ? 'font-krishna' : 'font-serif'
                }`}
              >
                {renderInline(block.content)}
              </h3>
            );
          case 'h3':
            return (
              <h4 key={idx} className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 pt-2 pb-1">
                {renderInline(block.content)}
              </h4>
            );
          case 'quote':
            return (
              <blockquote
                key={idx}
                className="my-4 p-5 sm:p-7 rounded-2xl sm:rounded-3xl bg-amber-50/70 border-l-4 sm:border-l-6 border-[#C59B27] text-slate-800 font-medium italic shadow-xs text-base sm:text-lg lg:text-xl"
              >
                <div className="flex items-start gap-3">
                  <span className="text-[#C59B27] text-3xl sm:text-4xl font-serif leading-none select-none">“</span>
                  <div className="flex-1 not-italic font-normal">{renderInline(block.content)}</div>
                </div>
              </blockquote>
            );
          case 'ul':
            return (
              <ul key={idx} className="list-disc list-outside pl-6 space-y-2 my-3 text-base sm:text-lg">
                {block.items.map((item, i) => (
                  <li key={i} className="pl-1">
                    {renderInline(item)}
                  </li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={idx} className="list-decimal list-outside pl-6 space-y-2 my-3 font-medium text-base sm:text-lg">
                {block.items.map((item, i) => (
                  <li key={i} className="pl-1 font-normal">
                    {renderInline(item)}
                  </li>
                ))}
              </ol>
            );
          case 'image':
            return (
              <figure key={idx} className="my-6 w-fit max-w-full mx-auto rounded-2xl overflow-hidden border border-slate-200 shadow-xs">
                <img
                  src={block.url}
                  alt={block.alt}
                  className="w-auto max-w-full h-auto block mx-auto"
                />
                {block.alt && (
                  <figcaption className="text-center text-xs sm:text-sm text-slate-500 py-2.5 px-3 bg-slate-50 border-t border-slate-100">
                    {block.alt}
                  </figcaption>
                )}
              </figure>
            );
          case 'hr':
            return <hr key={idx} className="my-8 border-slate-200" />;
          case 'p':
          default:
            return (
              <p key={idx} className="leading-relaxed sm:leading-loose">
                {renderInline(block.content)}
              </p>
            );
        }
      })}
    </div>
  );
}
