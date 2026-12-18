import { useEffect, useId } from 'react';
import { ExternalLink } from 'lucide-react';
import { NotionLinkPreview, NotionEmbed, getEmbedInfo } from './notion';
import { cleanObjectReplacementChars, loadGoogleFont } from '../utils/fontManager';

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

  if (!content) return null;

  // Clean [OBJ] (U+FFFC / U+FFFD) replacement characters completely
  let sanitizedContent = cleanObjectReplacementChars(content);
  if (!sanitizedContent) return null;

  // Remove all background highlights and <mark> tags completely (no background highlighter)
  // Step 1: Remove background-color and background from inline styles
  sanitizedContent = sanitizedContent
    .replace(/background-color\s*:\s*[^;}"']+;?\s*/gi, '')
    .replace(/background\s*:\s*[^;}"']+;?\s*/gi, '')
    // Step 2: Remove <mark> tags (keep content)
    .replace(/<mark\b[^>]*>([\s\S]*?)<\/mark>/gi, '$1')
    // Step 3: Remove <span> wrappers that ONLY had a background style (now empty style)
    .replace(/(<(?:span|div|p)[^>]*)\s+style="\s*"/gi, '$1')
    // Step 4: Remove any remaining highlight spans from Google Docs (yellow bg pattern)
    .replace(/style="([^"]*)background(?:-color)?:[^;"}]+;?([^"]*)"/gi, 'style="$1$2"')
    // Step 5: Clean up empty style attributes
    .replace(/\s*style="\s*"/gi, '');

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
      let htmlBuffer = '';

      const flushBuffer = (key) => {
        if (htmlBuffer.trim()) {
          segments.push({ type: 'html', html: htmlBuffer, key });
          htmlBuffer = '';
        }
      };

      Array.from(doc.body.childNodes).forEach((node, idx) => {
        if (node.nodeType === 1) {
          const el = node;
          const tag = el.tagName?.toLowerCase();
          const trimmedText = (el.textContent || '').trim();

          // 0. Custom SNI Resizable Embed / Bookmark blocks saved from NotionEditor
          const sniEmbedType =
            el.getAttribute('data-sni-embed') ||
            el.querySelector?.('[data-sni-embed]')?.getAttribute('data-sni-embed');
          if (sniEmbedType) {
            const targetNode = el.hasAttribute('data-sni-embed')
              ? el
              : el.querySelector('[data-sni-embed]');
            const rawUrl =
              targetNode?.getAttribute('data-url') ||
              targetNode?.querySelector('a')?.getAttribute('href') ||
              '';
            const customWidth = targetNode?.getAttribute('data-width') || '';
            const align = targetNode?.getAttribute('data-align') || 'center';
            if (rawUrl) {
              flushBuffer(`html-${idx}`);
              segments.push({
                type: sniEmbedType === 'bookmark' ? 'bookmark' : 'embed',
                url: rawUrl,
                customWidth,
                align,
                key: `sni-${idx}`,
              });
              return;
            }
          }

          // 0b. Notion Callout block
          if (el.hasAttribute('data-sni-callout')) {
            const icon = el.getAttribute('data-icon') || '💡';
            const tone = el.getAttribute('data-tone') || 'slate';
            const innerHtml = el.innerHTML || '';
            flushBuffer(`html-${idx}`);
            segments.push({
              type: 'callout',
              icon,
              tone,
              html: innerHtml,
              key: `callout-${idx}`,
            });
            return;
          }

          // 1. Direct <video> or BlockNote video block container
          const videoEl = tag === 'video' ? el : el.querySelector?.('video');
          if (videoEl) {
            const vSrc = videoEl.getAttribute('src') || videoEl.querySelector?.('source')?.getAttribute('src') || '';
            if (vSrc) {
              flushBuffer(`html-${idx}`);
              segments.push({ type: 'embed', url: vSrc, key: `vid-${idx}` });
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
              flushBuffer(`html-${idx}`);
              segments.push({ type: 'embed', url: iSrc, aspectRatio: ratio, key: `ifr-${idx}` });
              return;
            }
          }

          // 2. Explicit inline [embed](url), [video](url), or [bookmark](url) paragraph
          const embedTokenMatch = trimmedText.match(/^\[(?:embed|video)\]\((https?:\/\/[^\s)]+)\)$/i);
          if (embedTokenMatch) {
            flushBuffer(`html-${idx}`);
            segments.push({ type: 'embed', url: embedTokenMatch[1], key: `emb-${idx}` });
            return;
          }

          const bookmarkTokenMatch = trimmedText.match(/^\[(?:bookmark|link)\]\((https?:\/\/[^\s)]+)\)$/i);
          if (bookmarkTokenMatch) {
            flushBuffer(`html-${idx}`);
            segments.push({ type: 'bookmark', url: bookmarkTokenMatch[1], key: `bmk-${idx}` });
            return;
          }

          // 3. Standalone YouTube / Vimeo URL inside its own <p>
          if (
            tag === 'p' &&
            /^https?:\/\/[^\s]+$/i.test(trimmedText) &&
            (/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=))/i.test(trimmedText) ||
              /vimeo\.com\/\d+/i.test(trimmedText))
          ) {
            flushBuffer(`html-${idx}`);
            segments.push({ type: 'embed', url: trimmedText, key: `yt-${idx}` });
            return;
          }

          htmlBuffer += el.outerHTML;
        } else if (node.nodeType === 3 && (node.textContent || '').trim()) {
          htmlBuffer += `<p>${node.textContent}</p>`;
        }
      });
      flushBuffer('html-end');
    } catch {
      segments.push({ type: 'html', html: sanitizedContent, key: 'fallback' });
    }

    return (
      <div
        id={rendererId}
        className={`rich-html-content text-[#050b14] font-medium text-base sm:text-lg leading-relaxed sm:leading-loose ${className}`}
        style={fontStyle}
      >
        <style>{`
          #${rendererId} .rich-html-chunk {
            color: #050b14 !important;
            font-weight: 500;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
            text-rendering: optimizeLegibility;
          }
          #${rendererId} .rich-html-chunk p,
          #${rendererId} .rich-html-chunk li,
          #${rendererId} .rich-html-chunk td {
            color: #0f172a !important;
            line-height: 1.85 !important;
            font-size: 1.08rem !important;
            margin-bottom: 0.9rem;
          }
          #${rendererId} .rich-html-chunk h1,
          #${rendererId} .rich-html-chunk h2,
          #${rendererId} .rich-html-chunk h3 {
            color: #0f172a !important;
            font-weight: 800 !important;
            margin-top: 1.85rem;
            margin-bottom: 0.75rem;
            line-height: 1.3;
          }
          #${rendererId} .rich-html-chunk h1 { font-size: 1.75rem !important; }
          #${rendererId} .rich-html-chunk h2 { font-size: 1.4rem !important; }
          #${rendererId} .rich-html-chunk h3 { font-size: 1.2rem !important; }
          #${rendererId} .rich-html-chunk blockquote {
            border-left: 3px solid #cbd5e1;
            padding: 0.35rem 0 0.35rem 1.25rem;
            margin: 1.4rem 0;
            color: #334155 !important;
            font-style: italic;
          }
          #${rendererId} .rich-html-chunk img {
            border-radius: 0.75rem;
            max-width: 100%;
            height: auto;
            margin: 1.5rem auto;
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
            margin: 1.5rem auto;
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
            color: #0F294A;
            text-decoration: underline;
            font-weight: 600;
          }
          #${rendererId} .rich-html-chunk mark,
          #${rendererId} .rich-html-chunk [style*="background"],
          #${rendererId} .rich-html-chunk [style*="yellow"],
          #${rendererId} .rich-html-chunk [style*="rgb(255, 255"],
          #${rendererId} .rich-html-chunk [style*="rgb(255,255"],
          #${rendererId} .rich-html-chunk [style*="#ffff"],
          #${rendererId} .rich-html-chunk [style*="#FFFF"],
          #${rendererId} .rich-html-chunk span {
            background-color: transparent !important;
            background: transparent !important;
            -webkit-highlight: none !important;
          }
          #${rendererId} .rich-html-chunk strong,
          #${rendererId} .rich-html-chunk b {
            font-weight: 700 !important;
            color: #020617 !important;
          }
          #${rendererId} .rich-html-chunk ul.wd-arrow-list {
            list-style: none;
            padding-left: 0.3em;
          }
          #${rendererId} .rich-html-chunk ul.wd-arrow-list > li::before {
            content: '\\27A4';
            color: #7a4b25;
            margin-right: 0.55em;
            font-size: 0.85em;
          }
          ${activeFont ? `
            #${rendererId} .rich-html-chunk,
            #${rendererId} .rich-html-chunk *:not([style*="font-family"]):not(font[face]) {
              font-family: '${activeFont}', sans-serif !important;
            }
          ` : ''}
        `}</style>
        {segments.map((seg) => {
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
                  dangerouslySetInnerHTML={{ __html: seg.html }}
                />
              </div>
            );
          }
          return (
            <div
              key={seg.key}
              className="rich-html-chunk"
              dangerouslySetInnerHTML={{ __html: seg.html }}
            />
          );
        })}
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
