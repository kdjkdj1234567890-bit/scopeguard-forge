'use strict';

/**
 * Text utilities for the ScopeGuard matching engine.
 *
 * The engine is deliberately deterministic: it uses token coverage weighted by
 * inverse document frequency over the documents of a single SOW. That keeps the
 * verdict explainable ("we matched these words from this deliverable") which is
 * what a delivery manager needs in front of a client, and it keeps the app
 * usable without any LLM credits.
 */

const STOPWORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'all', 'also', 'am', 'an', 'and', 'any',
  'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between',
  'both', 'but', 'by', 'can', 'could', 'did', 'do', 'does', 'doing', 'done', 'down',
  'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has', 'have', 'having',
  'he', 'her', 'here', 'hers', 'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is',
  'it', 'its', 'itself', 'just', 'me', 'more', 'most', 'my', 'no', 'nor', 'not',
  'now', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'our', 'out', 'over',
  'own', 'please', 'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that',
  'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those',
  'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were',
  'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'will', 'with',
  'would', 'you', 'your', 'yours', 'hi', 'hello', 'thanks', 'thank', 'regards',
  'team', 'guys', 'kind', 'quick', 'question', 'small', 'little'
]);

/**
 * Canonical concept map. Each group collapses to one concept token so that
 * "SSO", "sign in" and "authentication" all land on the same feature axis.
 */
const SYNONYM_GROUPS = {
  auth: ['auth', 'authentication', 'authenticate', 'login', 'logins', 'signin', 'sign-in', 'sso', 'oauth', 'saml', 'password', 'mfa', '2fa', 'identity'],
  integration: ['integration', 'integrations', 'integrate', 'api', 'apis', 'webhook', 'webhooks', 'sync', 'connector', 'interface', 'endpoint', 'endpoints', 'rest'],
  mobileapp: ['mobile', 'ios', 'android', 'app', 'appstore', 'tablet', 'native'],
  reporting: ['report', 'reports', 'reporting', 'dashboard', 'dashboards', 'analytics', 'metrics', 'kpi', 'chart', 'charts', 'insight', 'insights'],
  data: ['data', 'dataset', 'import', 'imports', 'export', 'exports', 'migration', 'migrate', 'csv', 'excel', 'etl', 'warehouse', 'backfill'],
  compliance: ['gdpr', 'soc2', 'hipaa', 'iso27001', 'wcag', 'accessibility', 'audit', 'compliance', 'pci', 'dpa', 'privacy'],
  localization: ['localization', 'localisation', 'translation', 'translate', 'i18n', 'language', 'languages', 'locale', 'multilingual', 'korean', 'japanese', 'spanish', 'german', 'french'],
  performance: ['performance', 'faster', 'fast', 'slow', 'latency', 'optimize', 'optimise', 'optimization', 'speed', 'load', 'throughput', 'scalability', 'scale'],
  revision: ['revision', 'revisions', 'iteration', 'iterations', 'round', 'rounds', 'redo', 'rework', 'tweak', 'tweaks', 'adjustment', 'adjustments', 'feedback'],
  design: ['design', 'designs', 'mockup', 'mockups', 'wireframe', 'wireframes', 'figma', 'prototype', 'ux', 'ui', 'brand', 'branding', 'logo', 'style'],
  checkout: ['checkout', 'payment', 'payments', 'cart', 'basket', 'stripe', 'paypal', 'billing', 'invoice', 'invoices', 'refund'],
  search: ['search', 'filter', 'filters', 'faceted', 'ranking', 'query'],
  notification: ['notification', 'notifications', 'email', 'emails', 'sms', 'push', 'alert', 'alerts', 'reminder', 'reminders'],
  admin: ['admin', 'adminpanel', 'backoffice', 'cms', 'permissions', 'roles', 'rbac', 'settings'],
  deployment: ['deployment', 'deploy', 'devops', 'cicd', 'pipeline', 'staging', 'production', 'release', 'kubernetes', 'docker', 'infrastructure'],
  support: ['support', 'bug', 'bugs', 'defect', 'defects', 'fix', 'fixes', 'broken', 'error', 'errors', 'issue', 'issues', 'maintenance', 'hotfix'],
  content: ['content', 'copy', 'copywriting', 'text', 'images', 'photography', 'video', 'blog', 'seo'],
  training: ['training', 'workshop', 'documentation', 'docs', 'handover', 'onboarding', 'guide'],
  security: ['security', 'penetration', 'pentest', 'vulnerability', 'encryption', 'secrets', 'threat'],
  ai: ['ai', 'ml', 'llm', 'chatbot', 'agent', 'agents', 'recommendation', 'model', 'models'],
  crm: ['crm', 'salesforce', 'hubspot', 'marketo', 'lead', 'leads'],
  erp: ['erp', 'sap', 'netsuite', 'oracle', 'accounting', 'finance']
};

const SYNONYMS = (() => {
  const map = new Map();
  for (const [canonical, words] of Object.entries(SYNONYM_GROUPS)) {
    for (const word of words) map.set(word, canonical);
  }
  return map;
})();

function normalize(text) {
  return String(text == null ? '' : text)
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d]/g, "'")
    // 1,200 -> 1200 so thousands separators are not read as two numbers.
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    // Keep version numbers (WCAG 2.2, v1.5) from being read as quantities.
    .replace(/(\d)\.(\d)/g, '$1v$2')
    .replace(/[^a-z0-9\u00c0-\u024f'+\-\s]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Very light, deliberately conservative English stemmer. */
function stem(word) {
  let w = word;
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (w.endsWith('sses')) return w.slice(0, -2);
  if (w.endsWith('es') && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
  if (w.endsWith('ing') && w.length > 6) return w.slice(0, -3);
  if (w.endsWith('ed') && w.length > 5) return w.slice(0, -2);
  return w;
}

/** Multi-word phrases that must collapse before word-level synonyms run. */
const PHRASES = [
  [/\bsingle\s+sign\s*on\b/g, ' auth '],
  [/\bsign\s*in\b/g, ' auth '],
  [/\bsign\s*on\b/g, ' auth '],
  [/\blog\s*in\b/g, ' auth '],
  [/\bchange\s+request\b/g, ' change_request '],
  [/\bthird\s+party\b/g, ' external '],
  [/\bpage\s+speed\b/g, ' performance ']
];

function applyPhrases(text) {
  let out = text;
  for (const [pattern, replacement] of PHRASES) out = out.replace(pattern, replacement);
  return out;
}

/**
 * Tokenize into canonical concept tokens.
 * @returns {string[]}
 */
function tokenize(text) {
  const words = applyPhrases(normalize(text)).split(' ').filter(Boolean);
  const out = [];
  for (const raw of words) {
    const cleaned = raw.replace(/^['+-]+|['+-]+$/g, '');
    if (!cleaned) continue;
    if (STOPWORDS.has(cleaned)) continue;
    if (/^\d+$/.test(cleaned)) {
      out.push(`#${cleaned}`);
      continue;
    }
    const canonical = SYNONYMS.get(cleaned) || SYNONYMS.get(stem(cleaned)) || stem(cleaned);
    if (STOPWORDS.has(canonical)) continue;
    out.push(canonical);
  }
  return out;
}

function tokenSet(text) {
  return new Set(tokenize(text));
}

/** Bigrams of the normalized word sequence (used for phrase evidence). */
function wordBigrams(text) {
  const words = normalize(text).split(' ').filter((w) => w && !STOPWORDS.has(w));
  const out = [];
  for (let i = 0; i < words.length - 1; i += 1) out.push(`${words[i]} ${words[i + 1]}`);
  return out;
}

/**
 * Build an IDF table over a corpus of documents (strings).
 * @param {string[]} docs
 * @returns {(token: string) => number}
 */
function buildIdf(docs) {
  const docTokens = docs.map((doc) => tokenSet(doc));
  const df = new Map();
  for (const tokens of docTokens) {
    for (const token of tokens) df.set(token, (df.get(token) || 0) + 1);
  }
  const n = Math.max(docTokens.length, 1);
  return (token) => {
    const freq = df.get(token) || 0;
    return Math.log((n + 1) / (freq + 1)) + 1;
  };
}

/**
 * Coverage of a query by a document, weighted by IDF.
 * 1.0 means every distinctive word of the request already appears in the document.
 * @returns {{score: number, matched: string[], missing: string[]}}
 */
function coverage(queryTokens, docTokens, idf) {
  const docSet = docTokens instanceof Set ? docTokens : new Set(docTokens);
  const seen = new Set();
  const matched = [];
  const missing = [];
  let numer = 0;
  let denom = 0;
  for (const token of queryTokens) {
    if (seen.has(token)) continue;
    seen.add(token);
    const weight = idf(token);
    denom += weight;
    if (docSet.has(token)) {
      numer += weight;
      matched.push(token);
    } else {
      missing.push(token);
    }
  }
  return {
    score: denom === 0 ? 0 : numer / denom,
    matched,
    missing
  };
}

/** Jaccard similarity of two token sets, cheap secondary signal. */
function jaccard(a, b) {
  const left = a instanceof Set ? a : new Set(a);
  const right = b instanceof Set ? b : new Set(b);
  if (left.size === 0 && right.size === 0) return 1;
  let inter = 0;
  for (const token of left) if (right.has(token)) inter += 1;
  const union = left.size + right.size - inter;
  return union === 0 ? 0 : inter / union;
}

/** Phrase overlap: how many of the document's bigrams appear in the request. */
function phraseOverlap(docText, requestText) {
  const req = new Set(wordBigrams(requestText));
  const docGrams = wordBigrams(docText);
  if (docGrams.length === 0) return { ratio: 0, hits: [] };
  const hits = docGrams.filter((gram) => req.has(gram));
  return { ratio: hits.length / docGrams.length, hits };
}

function unique(tokens) {
  return [...new Set(tokens)];
}

function titleCaseSummary(text, max = 80) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

module.exports = {
  STOPWORDS,
  SYNONYMS,
  normalize,
  stem,
  tokenize,
  tokenSet,
  wordBigrams,
  buildIdf,
  coverage,
  jaccard,
  phraseOverlap,
  unique,
  titleCaseSummary
};
