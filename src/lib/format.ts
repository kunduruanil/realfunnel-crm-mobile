/** Money, date and label helpers used across screens. */

/** Indian grouping: 1234567 -> "12,34,567". */
export function groupIN(n: number): string {
  const s = Math.round(Math.abs(n)).toString();
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return (n < 0 ? '-' : '') + (rest ? `${rest},${last3}` : last3);
}

/** Full rupees: 38595 -> "₹38,595". */
export function rupees(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return `₹${groupIN(n)}`;
}

/** Short rupees: 5600000 -> "₹56L", 12500000 -> "₹1.25Cr", 50000 -> "₹50,000". */
export function inr(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  const trim = (x: number) => x.toFixed(2).replace(/\.?0+$/, '');
  if (Math.abs(n) >= 1e7) return `₹${trim(n / 1e7)}Cr`;
  if (Math.abs(n) >= 1e5) return `₹${trim(n / 1e5)}L`;
  return rupees(n);
}

/** Budget range: "₹80L–1Cr". */
export function budget(min?: number | null, max?: number | null): string {
  if (!min && !max) return '—';
  if (min && max && min !== max) return `${inr(min)}–${inr(max).replace('₹', '')}`;
  return inr(max || min);
}

export function initials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function time(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "Today", "Tomorrow", "Yesterday" or "5 Dec". */
export function day(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const t = new Date(now);
  t.setDate(now.getDate() + 1);
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return 'Today';
  if (sameDay(d, t)) return 'Tomorrow';
  if (sameDay(d, y)) return 'Yesterday';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function dayTime(iso?: string | null): string {
  return iso ? `${day(iso)}, ${time(iso)}` : '';
}

/** "2 mins ago", "3 h ago", "5 Dec". */
export function ago(iso?: string | null): string {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return day(iso);
}

export function duration(seconds?: number | null): string {
  const s = Math.max(0, Math.round(seconds ?? 0));
  return `${Math.floor(s / 60)}m ${pad(s % 60)}s`;
}

export const STAGE_LABELS: Record<string, string> = {
  new: 'New',
  ai_qualified: 'AI qualified',
  site_visit_booked: 'Visit booked',
  token_hold: 'Token hold',
  closed: 'Closed',
  lost: 'Lost',
};

export const OUTCOME_LABELS: Record<string, string> = {
  interested: 'Interested',
  callback: 'Callback',
  site_visit_requested: 'Site visit requested',
  not_interested: 'Not interested',
  no_answer: 'No answer',
  wrong_number: 'Wrong number',
};

export const SOURCES = [
  'Meta Ads',
  'Google Ads',
  'WhatsApp',
  'MagicBricks',
  'Housing.com',
  '99acres',
  'Bayut',
  'Property Finder',
  'Website',
  'Channel partner',
  'IVR / missed call',
];

/** Rupee text typed by the rep ("90 L", "1.1 Cr", "6500000") -> number, or null. */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[₹,\s]/g, '').toLowerCase();
  if (!t) return null;
  const m = t.match(/^(\d+(?:\.\d+)?)(cr|crore|l|lakh|lac|k)?$/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const unit = m[2] ?? '';
  if (unit.startsWith('c')) return Math.round(v * 1e7);
  if (unit.startsWith('l')) return Math.round(v * 1e5);
  if (unit === 'k') return Math.round(v * 1e3);
  return Math.round(v);
}
