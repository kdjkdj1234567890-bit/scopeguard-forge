'use strict';

const { normalize } = require('./text');

/**
 * Change-type classification.
 *
 * Every rule is a named, explainable signal. The classifier returns the winning
 * type with the signals that fired, so the UI can say *why* it thinks a request
 * is "another revision round" rather than "a new integration".
 */

const RULES = [
  {
    type: 'extra_revision',
    label: 'Additional revision round',
    patterns: [
      /\b(another|one more|second|third|extra|additional|final)\s+(round|iteration|revision|pass)\b/,
      /\b(redo|rework|re-?design)\b/,
      /\bchange\s+(the|our)\s+(design|mockup|layout|wording)\b/,
      /\bstart\s+over\b/
    ],
    weight: 0.9
  },
  {
    type: 'integration',
    label: 'New system integration',
    patterns: [
      /\b(integrat|connect|sync|interface|link)\w*\b[^.]{0,30}?\b(with|to|into)\b/,
      /\b(sync|synchroni[sz]e)\w*\b/,
      /\b(third[- ]party|external)\s+(system|service|api|provider|vendor)\b/,
      /\b(sso|saml|oauth|single sign[- ]on)\b/,
      /\bwebhook|\bapi\s+key\b|\brest\s+api\b/
    ],
    weight: 0.85
  },
  {
    type: 'data_migration',
    label: 'Data migration or bulk import',
    patterns: [
      /\b(migrat|import|export|backfill|transfer)\w*\b/,
      /\b(historical|legacy|existing)\s+(data|records|content)\b/,
      /\b(csv|excel|spreadsheet|database dump)\b/
    ],
    weight: 0.85
  },
  {
    type: 'reporting',
    label: 'New report or dashboard',
    patterns: [
      /\b(report|dashboard|analytics|metrics|kpi|chart|insight)\w*\b/,
      /\bdata\s+visuali[sz]ation\b/,
      /\bshow\s+(me|us)\s+(the\s+)?(numbers|figures|trends)\b/
    ],
    weight: 0.75
  },
  {
    type: 'compliance',
    label: 'Compliance, security or accessibility work',
    patterns: [
      /\b(gdpr|soc\s?2|hipaa|iso\s?27001|pci|wcag|ada)\b/,
      /\b(compliance|audit|penetration test|pentest|vulnerability)\b/,
      /\b(accessibility|screen reader|a11y)\b/,
      /\bdata\s+protection\s+agreement\b/
    ],
    weight: 0.9
  },
  {
    type: 'localization',
    label: 'Localization or translation',
    patterns: [
      /\b(translat|locali[sz])\w*\b/,
      /\b(i18n|multi[- ]?lingual|another language|language support)\b/
    ],
    weight: 0.85
  },
  {
    type: 'performance',
    label: 'Performance or scalability work',
    patterns: [
      /\b(performance|latency|load time|page speed|slow|faster|optimi[sz])\w*\b/,
      /\b(scal|throughput|concurrent users|high traffic)\w*\b/
    ],
    weight: 0.8
  },
  {
    type: 'deployment',
    label: 'Environment or deployment work',
    patterns: [
      /\b(deploy|deployment|devops|ci\/cd|pipeline|kubernetes|infrastructure)\b/,
      /\b(production|staging|sandbox)\s+(environment|server|setup)\b/,
      /\bon[- ]prem(ise)?\b/
    ],
    weight: 0.8
  },
  {
    type: 'content',
    label: 'Content or copy work',
    patterns: [
      /\b(copywrit|write|writing|content|blog|article|landing page text)\w*\b/,
      /\b(photo|photography|video|imagery)\b/,
      /\bseo\b/
    ],
    weight: 0.7
  },
  {
    type: 'design_change',
    label: 'Design change',
    patterns: [
      /\b(mockup|wireframe|figma|prototype|visual design|branding|logo)\b/,
      /\b(ui|ux)\s+(change|update|improvement)\b/
    ],
    weight: 0.7
  },
  {
    type: 'training',
    label: 'Training or documentation',
    patterns: [
      /\b(training|workshop|handover|documentation|user guide|manual)\b/,
      /\bteach\s+(the|our)\s+team\b/
    ],
    weight: 0.7
  },
  {
    type: 'support',
    label: 'Defect fix or support request',
    patterns: [
      /\b(bug|defect|broken|not working|doesn'?t work|error|crash|stack trace)\b/,
      /\b(fix|hotfix|patch)\s+(this|the|it)\b/,
      /\b(regression|outage|downtime)\b/
    ],
    weight: 0.75
  },
  {
    type: 'new_feature',
    label: 'New feature request',
    patterns: [
      /\b(add|build|create|implement|develop|deliver)\w*\s+([a-z]+\s+){0,3}(feature|functionality|module|page|screen|flow|capability)\b/,
      /\b(we|client|they|customer)\s+(also\s+)?(need|want|would like|require)s?\b/,
      /\bnew\s+(feature|requirement|module|screen|report)\b/,
      /\bcan\s+you\s+(also\s+)?(add|build|make)\b/
    ],
    weight: 0.7
  }
];

const NUM = '(?<![a-z0-9])(\\d{1,3})';

const QUANTITY_PATTERNS = [
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,4}(integrations?|apis?|systems?|providers?)`, 'gi'), unit: 'integration' },
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,4}(reports?|dashboards?|charts?)`, 'gi'), unit: 'report' },
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,3}(languages?|locales?)`, 'gi'), unit: 'language' },
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,3}(revisions?|iterations?|rounds?)`, 'gi'), unit: 'revision' },
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,3}(pages?|screens?|templates?)`, 'gi'), unit: 'page' },
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,3}(roles?|permissions?|user types?)`, 'gi'), unit: 'role' },
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,3}(workflows?|statuses?)`, 'gi'), unit: 'workflow' },
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,3}(notifications?|emails?|alerts?)`, 'gi'), unit: 'notification' },
  { re: new RegExp(`${NUM}\\s+(?:[a-z][a-z-]*\\s+){0,3}(fields?|attributes?|columns?)`, 'gi'), unit: 'field' }
];

const SCOPE_WIDENERS = [
  { re: /\b(all|every|entire|whole|always|everywhere|throughout)\b/i, factor: 1.35, label: 'unbounded wording ("all/every/entire")' },
  { re: /\b(multiple|several|various|many|across)\b/i, factor: 1.2, label: 'multiple items implied' },
  { re: /\b(enterprise|large[- ]scale|company[- ]wide|global)\b/i, factor: 1.3, label: 'enterprise-scale wording' },
  { re: /\b(legacy|old system|monolith|technical debt)\b/i, factor: 1.25, label: 'legacy system risk' },
  { re: /\b(complex|custom|bespoke|advanced|sophisticated)\b/i, factor: 1.2, label: 'custom/complex wording' },
  { re: /\b(asap|urgent|immediately|by (tomorrow|friday|monday)|this week)\b/i, factor: 1.15, label: 'compressed timeline' }
];

function classify(text) {
  const normalized = normalize(text);
  const signals = [];
  const scores = new Map();

  for (const rule of RULES) {
    let hits = 0;
    for (const pattern of rule.patterns) {
      if (pattern.test(normalized)) hits += 1;
    }
    if (hits > 0) {
      const score = Math.min(1, rule.weight + 0.08 * (hits - 1));
      scores.set(rule.type, score);
      signals.push({ type: rule.type, hits, score, label: rule.label });
    }
  }

  signals.sort((a, b) => b.score - a.score);
  const winner = signals[0];

  return {
    type: winner ? winner.type : 'unknown',
    label: winner ? winner.label : 'Unclassified request',
    confidence: winner ? Math.min(0.95, 0.45 + winner.score * 0.4) : 0.3,
    signals: signals.slice(0, 4)
  };
}

/** Extract countable quantities: "3 new integrations" -> {integration: 3}. */
function extractQuantities(text) {
  const found = {};
  const haystack = normalize(text);
  for (const { re, unit } of QUANTITY_PATTERNS) {
    re.lastIndex = 0;
    let match = re.exec(haystack);
    while (match) {
      const value = Number.parseInt(match[1], 10);
      if (Number.isFinite(value) && value > 0 && value <= 200) {
        found[unit] = (found[unit] || 0) + value;
      }
      match = re.exec(haystack);
    }
  }
  return found;
}

function detectWideners(text) {
  return SCOPE_WIDENERS.filter((w) => w.re.test(text)).map((w) => ({ factor: w.factor, label: w.label }));
}

module.exports = { classify, extractQuantities, detectWideners, RULES };
