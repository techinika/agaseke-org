const DANGEROUS_TAGS_RE = /<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base)\b[^<]*(?:(?!<\/\1>)<[^<]*)*<\/\1>|<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base)\b[^>]*\/?>/gi;
const EVENT_HANDLER_RE = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const JS_URI_RE = /(href|src|action|formaction|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html)[^"']*\2/gi;
const UNQUOTED_JS_URI_RE = /(href|src)\s*=\s*(?:javascript|vbscript):[^\s>]+/gi;

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(DANGEROUS_TAGS_RE, '')
    .replace(EVENT_HANDLER_RE, '')
    .replace(JS_URI_RE, '$1="#"')
    .replace(UNQUOTED_JS_URI_RE, '$1="#"');
}

export function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
