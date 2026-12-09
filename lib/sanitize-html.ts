const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'hr',
  'a',
  'img',
  'div',
  'span',
  'iframe',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

const DROP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'math',
  'object',
  'embed',
  'applet',
  'textarea',
  'title',
]);

const YOUTUBE_EMBED_PATH_RE = /^\/embed\/[A-Za-z0-9_-]{6,64}$/;
const SAFE_CLASS_RE = /^[A-Za-z0-9 _:-]+$/;

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);?/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeRawAngles(text: string): string {
  return text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function sanitizeHttpUrl(
  raw: string | null | undefined,
  options?: { allowMailto?: boolean; allowRelative?: boolean }
): string | null {
  if (!raw) return null;
  const decoded = decodeHtmlEntities(raw).replace(/[\u0000-\u0020\u007f]+/g, '').trim();
  if (!decoded) return null;

  if (options?.allowRelative && (decoded.startsWith('#') || /^\/(?![/\\])/.test(decoded))) {
    return decoded;
  }

  try {
    const parsed = new URL(decoded);
    const allowedProtocols = options?.allowMailto
      ? ['http:', 'https:', 'mailto:']
      : ['http:', 'https:'];
    if (!allowedProtocols.includes(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeYoutubeEmbedUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host !== 'www.youtube.com' &&
      host !== 'youtube.com' &&
      host !== 'www.youtube-nocookie.com' &&
      host !== 'youtube-nocookie.com'
    ) {
      return null;
    }
    if (!YOUTUBE_EMBED_PATH_RE.test(parsed.pathname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  let i = 0;
  const len = attrText.length;

  while (i < len) {
    while (i < len && /[\s/]/.test(attrText[i])) i++;
    if (i >= len) break;

    const nameStart = i;
    while (i < len && /[^\s=/>]/.test(attrText[i])) i++;
    const name = attrText.slice(nameStart, i).toLowerCase();
    if (!name) break;

    while (i < len && /\s/.test(attrText[i])) i++;

    let value = '';
    if (i < len && attrText[i] === '=') {
      i++;
      while (i < len && /\s/.test(attrText[i])) i++;
      if (i < len && (attrText[i] === '"' || attrText[i] === "'")) {
        const quote = attrText[i++];
        const valStart = i;
        while (i < len && attrText[i] !== quote) i++;
        value = attrText.slice(valStart, i);
        if (i < len && attrText[i] === quote) i++;
      } else {
        const valStart = i;
        while (i < len && /[^\s>]/.test(attrText[i])) i++;
        value = attrText.slice(valStart, i);
      }
    }

    if (!name.startsWith('on') && !(name in attrs)) {
      attrs[name] = value;
    }
  }

  return attrs;
}

function renderAllowedOpenTag(tag: string, rawAttrText: string): { html: string; openedIframe: boolean } {
  const attrs = parseAttributes(rawAttrText);
  const safeClass =
    attrs.class && SAFE_CLASS_RE.test(decodeHtmlEntities(attrs.class))
      ? decodeHtmlEntities(attrs.class).trim()
      : null;

  if (tag === 'iframe') {
    const safeSrc = sanitizeYoutubeEmbedUrl(attrs.src);
    if (!safeSrc) return { html: '', openedIframe: false };
    return {
      html: `<iframe src="${escapeAttr(safeSrc)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin">`,
      openedIframe: true,
    };
  }

  if (tag === 'img') {
    const safeSrc = sanitizeHttpUrl(attrs.src);
    if (!safeSrc) return { html: '', openedIframe: false };
    const parts = [`src="${escapeAttr(safeSrc)}"`];
    if (attrs.alt !== undefined) parts.push(`alt="${escapeAttr(decodeHtmlEntities(attrs.alt))}"`);
    if (attrs.title) parts.push(`title="${escapeAttr(decodeHtmlEntities(attrs.title))}"`);
    if (attrs.width && /^\d{1,4}$/.test(attrs.width)) parts.push(`width="${attrs.width}"`);
    if (attrs.height && /^\d{1,4}$/.test(attrs.height)) parts.push(`height="${attrs.height}"`);
    if (safeClass) parts.push(`class="${escapeAttr(safeClass)}"`);
    return { html: `<img ${parts.join(' ')}>`, openedIframe: false };
  }

  if (tag === 'a') {
    const parts: string[] = [];
    const safeHref = sanitizeHttpUrl(attrs.href, { allowMailto: true, allowRelative: true });
    if (safeHref) {
      parts.push(`href="${escapeAttr(safeHref)}"`);
    }
    if (attrs.target === '_blank' || attrs.target === '_self') {
      parts.push(`target="${attrs.target}"`);
    }
    if (attrs.target === '_blank' || (safeHref && /^https?:/i.test(safeHref))) {
      parts.push('rel="noopener noreferrer"');
    }
    if (safeClass) parts.push(`class="${escapeAttr(safeClass)}"`);
    return {
      html: parts.length > 0 ? `<a ${parts.join(' ')}>` : '<a>',
      openedIframe: false,
    };
  }

  const parts: string[] = [];
  if (safeClass) parts.push(`class="${escapeAttr(safeClass)}"`);
  if (tag === 'div' && 'data-youtube-video' in attrs) {
    parts.push('data-youtube-video=""');
  }

  return {
    html: parts.length > 0 ? `<${tag} ${parts.join(' ')}>` : `<${tag}>`,
    openedIframe: false,
  };
}

export function sanitizeHtml(html: string): string {
  if (!html) return '';

  let out = '';
  let i = 0;
  let validIframeDepth = 0;
  const len = html.length;

  while (i < len) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      out += escapeRawAngles(html.slice(i));
      break;
    }

    if (lt > i) {
      out += escapeRawAngles(html.slice(i, lt));
    }

    // HTML comment
    if (html.startsWith('<!--', lt)) {
      const endComment = html.indexOf('-->', lt + 4);
      i = endComment === -1 ? len : endComment + 3;
      continue;
    }

    // Find closing '>' ensuring no nested '<' before '>' inside tag token
    let quote: '"' | "'" | null = null;
    let gt = -1;
    let nestedLt = -1;
    for (let j = lt + 1; j < len; j++) {
      const ch = html[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else {
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '<') {
          nestedLt = j;
          break;
        } else if (ch === '>') {
          gt = j;
          break;
        }
      }
    }

    if (nestedLt !== -1) {
      out += '&lt;' + escapeRawAngles(html.slice(lt + 1, nestedLt));
      i = nestedLt;
      continue;
    }

    if (gt === -1) {
      out += escapeRawAngles(html.slice(lt));
      break;
    }

    const token = html.slice(lt + 1, gt).trim();
    i = gt + 1;

    if (!token) continue;

    // Closing tag
    if (token.startsWith('/')) {
      const closeMatch = token.match(/^\/\s*([a-zA-Z0-9-]+)/);
      if (!closeMatch) continue;
      const tag = closeMatch[1].toLowerCase();
      if (tag === 'iframe') {
        if (validIframeDepth > 0) {
          validIframeDepth--;
          out += '</iframe>';
        }
        continue;
      }
      if (ALLOWED_TAGS.has(tag) && !VOID_TAGS.has(tag)) {
        out += `</${tag}>`;
      }
      continue;
    }

    // Declaration / processing instruction
    if (token.startsWith('!') || token.startsWith('?')) {
      continue;
    }

    const openMatch = token.match(/^([a-zA-Z0-9-]+)([\s\S]*)$/);
    if (!openMatch) continue;

    const tag = openMatch[1].toLowerCase();
    let attrText = openMatch[2] ?? '';
    const selfClosing = /\/\s*$/.test(attrText);
    if (selfClosing) {
      attrText = attrText.replace(/\/\s*$/, '');
    }

    if (DROP_CONTENT_TAGS.has(tag)) {
      if (!selfClosing) {
        const closeRe = new RegExp(`<\\/${tag}\\s*>`, 'i');
        const rest = html.slice(i);
        const m = closeRe.exec(rest);
        i = m ? i + m.index + m[0].length : len;
      }
      continue;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      continue;
    }

    const rendered = renderAllowedOpenTag(tag, attrText);
    if (rendered.openedIframe) {
      if (selfClosing) {
        out += `${rendered.html}</iframe>`;
      } else {
        validIframeDepth++;
        out += rendered.html;
      }
    } else {
      out += rendered.html;
    }
  }

  while (validIframeDepth > 0) {
    validIframeDepth--;
    out += '</iframe>';
  }

  return out;
}

export function stripHtml(html: string): string {
  if (!html) return '';
  const withoutDangerousBlocks = html.replace(
    /<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi,
    ' '
  );
  return decodeHtmlEntities(withoutDangerousBlocks.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}
