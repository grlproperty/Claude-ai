// Tagged template that escapes every interpolated value unless it was
// produced by html`` itself (or explicitly wrapped with raw()). Arrays are
// joined, null/undefined/false render as nothing.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);
const render = (v) => (v == null || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(render).join('') : esc(v));
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += render(values[i]) + strings[i + 1];
  return new Safe(out);
}
export const raw = (s) => new Safe(String(s));
export const json = (s) => { try { return s ? JSON.parse(s) : []; } catch { return []; } };
// Plain-text body → paragraphs and "## " headings. No HTML is ever accepted from content.
export function prose(text = '') {
  return raw(String(text).trim().split(/\n{2,}/).map((b) => b.startsWith('## ')
    ? `<h2>${esc(b.slice(3))}</h2>`
    : `<p>${esc(b).replace(/\n/g, '<br>')}</p>`).join('\n'));
}
export const fmtDate = (d) => d ? new Date(d.replace(' ', 'T') + (d.length <= 10 ? 'T00:00:00Z' : 'Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
export const money = (n, cur) => n == null || n === '' || isNaN(n) ? '—' : new Intl.NumberFormat('en-ZA', { style: 'currency', currency: cur || 'ZAR', maximumFractionDigits: 2 }).format(n);
