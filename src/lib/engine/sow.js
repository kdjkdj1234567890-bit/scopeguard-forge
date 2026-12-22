'use strict';

const { normalize } = require('./text');
const { DEFAULT_RATES } = require('./estimate');

/**
 * SOW (statement of work) model and a rule-based parser for pasted SOW text.
 *
 * Teams rarely have their SOW in a machine-readable form, so the app accepts a
 * paste of the scope section and turns it into line items. The parser is
 * deliberately forgiving: headings are optional, bullet or numbered lists are
 * both accepted, and effort/revision hints are read from the line when present.
 */

const DEFAULT_SOW = {
  version: 1,
  client: '',
  currency: 'USD',
  rateCard: { defaultHourlyRate: DEFAULT_RATES.engineering, roles: { ...DEFAULT_RATES }, teamCapacityHoursPerWeek: 80 },
  deliverables: [],
  exclusions: [],
  assumptions: [],
  support: { included: false, includedHoursPerMonth: 0, warrantyDays: 0 },
  changeControl: { noticeDays: 5, escalationContact: '', notes: '' }
};

function slug(text, fallback) {
  const base = normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return base ? base.slice(0, 40) : fallback;
}

function parseCurrency(text) {
  if (/€/.test(text)) return 'EUR';
  if (/£/.test(text)) return 'GBP';
  if (/₩|krw/i.test(text)) return 'KRW';
  if (/¥|jpy/i.test(text)) return 'JPY';
  return 'USD';
}

function parseRate(text) {
  const match = text.match(/(?:\$|€|£|₩|¥)?\s*(\d{2,4})\s*(?:\/|per\s*)\s*(?:hour|hr)\b/i);
  if (!match) return null;
  const value = Number.parseInt(match[1], 10);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function parseHours(line) {
  const patterns = [
    /\b(?:est(?:imated)?\.?|effort|size)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b/i,
    /\((\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\)/i,
    /~\s*(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b/i,
    /\b(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b/i
  ];
  for (const pattern of patterns) {
    const match = line.match(pattern);
    if (match) {
      const value = Number.parseFloat(match[1]);
      if (Number.isFinite(value) && value > 0 && value < 5000) return value;
    }
  }
  return null;
}

function parseRevisions(line) {
  const match = line.match(/\b(?:revisions?|rounds?|iterations?)\s*[:=]?\s*(\d{1,2})\b/i);
  if (!match) return null;
  const value = Number.parseInt(match[1], 10);
  return Number.isFinite(value) ? value : null;
}

function cleanItemText(line) {
  return line
    .replace(/^\s*(?:[-*\u2022\u25cf]|\d{1,2}[.)])\s*/, '')
    .replace(/\s*[—–]\s*/g, ' — ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitTitleAndDescription(text) {
  const separators = [':', ' — ', ' - ', ' – '];
  for (const sep of separators) {
    const index = text.indexOf(sep);
    if (index > 2 && index < 70) {
      return { title: text.slice(0, index).trim(), description: text.slice(index + sep.length).trim() };
    }
  }
  return { title: text.length > 60 ? `${text.slice(0, 57).trim()}...` : text, description: text };
}

const SECTION_PATTERNS = [
  { key: 'deliverables', re: /^(?:\d+[.)]\s*)?(deliverables?|scope of work|in[- ]scope|scope|work packages?|services)\b/i },
  { key: 'exclusions', re: /^(?:\d+[.)]\s*)?(out[- ]of[- ]scope|exclusions?|not included|excluded|not in scope)\b/i },
  { key: 'assumptions', re: /^(?:\d+[.)]\s*)?(assumptions?|dependencies|customer responsibilities|client responsibilities)\b/i },
  { key: 'support', re: /^(?:\d+[.)]\s*)?(support|warranty|maintenance|hypercare)\b/i },
  { key: 'changeControl', re: /^(?:\d+[.)]\s*)?(change control|change management|variations?)\b/i }
];

/**
 * Parse pasted SOW text into a normalized SOW document.
 * @param {string} rawText
 * @param {object} [options] { projectKey, client, currency, rateCard }
 */
function parseSowText(rawText, options = {}) {
  const text = String(rawText || '').replace(/\r\n?/g, '\n');
  if (text.trim().length < 20) {
    throw new Error('SOW text is too short to parse. Paste at least the scope section.');
  }

  const lines = text.split('\n');
  const buckets = { deliverables: [], exclusions: [], assumptions: [], support: [], changeControl: [] };
  let current = 'deliverables';
  let seenHeader = false;
  const META_RE = /^(client|project|prepared by|date|currency|rate|budget|total price|version|contract)\s*[:\u2014-]/i;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const headerMatch = SECTION_PATTERNS.find((section) => section.re.test(line) && line.length < 90);
    if (headerMatch) {
      current = headerMatch.key;
      seenHeader = true;
      const afterColon = line.split(':').slice(1).join(':').trim();
      if (afterColon) buckets[current].push(afterColon);
      continue;
    }

    const isListItem = /^(?:[-*\u2022\u25cf]|\d{1,2}[.)])\s+/.test(line);

    // Contract metadata (rate, currency, client) is read separately below.
    if (!isListItem && META_RE.test(line)) continue;

    // Prose before the first section heading is preamble, not scope.
    if (!isListItem && !seenHeader) continue;

    buckets[current].push(line);
  }

  const deliverables = [];
  for (const line of buckets.deliverables) {
    const clean = cleanItemText(line);
    if (clean.length < 6) continue;
    if (/^(total|subtotal|price|fee|budget)\b/i.test(clean)) continue;
    const { title, description } = splitTitleAndDescription(clean);
    const hours = parseHours(clean);
    deliverables.push({
      id: `D${deliverables.length + 1}`,
      title,
      description,
      keywords: keywordHints(`${title} ${description}`),
      estimatedHours: hours || 0,
      includedRevisions: parseRevisions(clean) || 2,
      revisionsUsed: 0,
      role: guessRole(clean)
    });
  }

  const exclusions = buckets.exclusions
    .map(cleanItemText)
    .filter((line) => line.length >= 6)
    .map((line, index) => ({
      id: `X${index + 1}`,
      text: line,
      keywords: keywordHints(line)
    }));

  const assumptions = buckets.assumptions
    .map(cleanItemText)
    .filter((line) => line.length >= 6);

  const supportText = buckets.support.join(' ');
  const supportHours = supportText.match(/(\d{1,3})\s*(?:h|hrs?|hours?)\s*(?:per|a|\/)\s*month/i);
  const support = {
    included: /support|warranty|maintenance/i.test(supportText),
    includedHoursPerMonth: supportHours ? Number.parseInt(supportHours[1], 10) : 0,
    warrantyDays: (() => {
      const days = supportText.match(/(\d{1,3})\s*days?\s*(?:of\s*)?(?:warranty|support)/i);
      return days ? Number.parseInt(days[1], 10) : 0;
    })()
  };

  const clientMatch = text.match(/(?:^|\n)\s*client\s*[:—-]\s*(.+)/i);
  const rate = parseRate(text);

  const sow = {
    ...DEFAULT_SOW,
    ...options,
    version: 1,
    client: options.client || (clientMatch ? clientMatch[1].trim().slice(0, 80) : ''),
    currency: options.currency || parseCurrency(text),
    rateCard: {
      ...DEFAULT_SOW.rateCard,
      ...(options.rateCard || {})
    },
    deliverables,
    exclusions,
    assumptions,
    support,
    updatedAt: new Date().toISOString()
  };

  if (rate) {
    sow.rateCard.defaultHourlyRate = rate;
  }

  if (deliverables.length === 0) {
    throw new Error('No deliverables found. Add a "Deliverables" section with one bullet per deliverable.');
  }

  return sow;
}

function keywordHints(text) {
  const words = normalize(text)
    .split(' ')
    .filter((w) => w.length > 3)
    .filter((w) => !['with', 'from', 'that', 'this', 'will', 'shall', 'must', 'into', 'each', 'over'].includes(w));
  return [...new Set(words)].slice(0, 12);
}

function guessRole(text) {
  if (/design|mockup|wireframe|figma|brand/i.test(text)) return 'design';
  if (/test|qa|automation/i.test(text)) return 'qa';
  if (/security|compliance|audit/i.test(text)) return 'security';
  if (/deploy|infra|devops|pipeline/i.test(text)) return 'devops';
  if (/copy|content|translation/i.test(text)) return 'content';
  if (/training|workshop|project manage/i.test(text)) return 'pm';
  return 'engineering';
}

function normalizeSow(input) {
  const merged = {
    ...DEFAULT_SOW,
    ...input,
    rateCard: { ...DEFAULT_SOW.rateCard, ...(input.rateCard || {}) },
    support: { ...DEFAULT_SOW.support, ...(input.support || {}) },
    changeControl: { ...DEFAULT_SOW.changeControl, ...(input.changeControl || {}) }
  };
  merged.deliverables = (merged.deliverables || []).map((item, index) => ({
    id: item.id || `D${index + 1}`,
    title: item.title || `Deliverable ${index + 1}`,
    description: item.description || item.title || '',
    keywords: Array.isArray(item.keywords) && item.keywords.length ? item.keywords : keywordHints(`${item.title} ${item.description}`),
    estimatedHours: Number(item.estimatedHours) || 0,
    includedRevisions: Number.isFinite(Number(item.includedRevisions)) ? Number(item.includedRevisions) : 2,
    revisionsUsed: Number(item.revisionsUsed) || 0,
    role: item.role || guessRole(`${item.title} ${item.description}`)
  }));
  merged.exclusions = (merged.exclusions || []).map((item, index) => ({
    id: item.id || `X${index + 1}`,
    text: item.text || '',
    keywords: Array.isArray(item.keywords) && item.keywords.length ? item.keywords : keywordHints(item.text || '')
  }));
  merged.assumptions = merged.assumptions || [];
  return merged;
}

function sowSummary(sow) {
  return {
    client: sow.client || 'Unnamed client',
    currency: sow.currency,
    deliverables: sow.deliverables.length,
    exclusions: sow.exclusions.length,
    totalPlannedHours: sow.deliverables.reduce((sum, d) => sum + (Number(d.estimatedHours) || 0), 0),
    hourlyRate: sow.rateCard.defaultHourlyRate,
    updatedAt: sow.updatedAt || null
  };
}

module.exports = { DEFAULT_SOW, parseSowText, normalizeSow, sowSummary, parseHours, keywordHints, guessRole, slug };
