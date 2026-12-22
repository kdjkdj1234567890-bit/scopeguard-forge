import { invoke } from '@forge/bridge';

/**
 * Thin wrapper around bridge invoke so every call site gets the same
 * error contract: { ok: false, error } instead of a thrown exception.
 */
export async function call(fn, payload = {}) {
  try {
    const result = await invoke(fn, payload);
    if (result && result.ok === false) {
      return { ok: false, error: result.error || result.message || 'Something went wrong.' };
    }
    return result || { ok: true };
  } catch (error) {
    return { ok: false, error: (error && error.message) || String(error) };
  }
}

export function formatMoney(amount, currency = 'USD') {
  const symbol = { USD: '$', EUR: '€', GBP: '£', KRW: '₩', JPY: '¥' }[currency] || '';
  const value = Math.round(Number(amount) || 0).toLocaleString('en-US');
  return symbol ? `${symbol}${value}` : `${value} ${currency}`;
}

export function hours(value) {
  if (value == null) return '—';
  const rounded = Math.round(Number(value) * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} h` : `${rounded} h`;
}

export function percent(value) {
  return `${Math.round((Number(value) || 0) * 100)}%`;
}

const SPARK = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

export function sparkline(values = []) {
  const max = Math.max(...values, 1);
  return values.map((value) => SPARK[Math.min(SPARK.length - 1, Math.round((value / max) * (SPARK.length - 1)))]).join('');
}

export function meter(value, width = 20) {
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * width);
  return `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, width - filled))}`;
}

export function verdictAppearance(verdict) {
  switch (verdict) {
    case 'IN_SCOPE':
      return 'success';
    case 'LIKELY_OUT_OF_SCOPE':
      return 'moved';
    case 'OUT_OF_SCOPE':
      return 'removed';
    default:
      return 'default';
  }
}

export function bandAppearance(key) {
  switch (key) {
    case 'low':
      return 'success';
    case 'medium':
      return 'moved';
    case 'high':
      return 'warning';
    case 'critical':
      return 'removed';
    default:
      return 'default';
  }
}

export function decisionLabel(decision) {
  switch (decision) {
    case 'approved_change':
      return 'Approved as change';
    case 'declined':
      return 'Declined';
    case 'free_concession':
      return 'Free concession';
    default:
      return 'Open';
  }
}

export function timeAgo(iso) {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diff = Date.now() - then;
  const day = 24 * 60 * 60 * 1000;
  if (diff < 60 * 60 * 1000) return 'just now';
  if (diff < day) return `${Math.round(diff / (60 * 60 * 1000))}h ago`;
  return `${Math.round(diff / day)}d ago`;
}
