'use strict';

const { extractQuantities, detectWideners } = require('./classify');

/**
 * Effort and price estimation.
 *
 * The model is a transparent effort table multiplied by explainable factors.
 * It is intentionally conservative: a range with a low and a high bound, not a
 * single fake-precise number, because a delivery lead has to defend it.
 */

const BASE_HOURS = {
  new_feature: 24,
  extra_revision: 10,
  integration: 32,
  data_migration: 40,
  reporting: 18,
  compliance: 36,
  localization: 16,
  performance: 24,
  deployment: 12,
  content: 8,
  design_change: 14,
  training: 10,
  support: 6,
  unknown: 16
};

const PER_UNIT_HOURS = {
  integration: 16,
  report: 6,
  language: 5,
  revision: 6,
  page: 5,
  role: 4,
  workflow: 6,
  notification: 3,
  field: 2
};

const ROLE_BY_TYPE = {
  new_feature: 'engineering',
  extra_revision: 'design',
  integration: 'engineering',
  data_migration: 'engineering',
  reporting: 'engineering',
  compliance: 'security',
  localization: 'engineering',
  performance: 'engineering',
  deployment: 'devops',
  content: 'content',
  design_change: 'design',
  training: 'pm',
  support: 'engineering',
  unknown: 'engineering'
};

const DEFAULT_RATES = {
  engineering: 85,
  design: 75,
  qa: 65,
  pm: 95,
  devops: 95,
  security: 110,
  content: 60
};

function roundTo(value, step) {
  return Math.round(value / step) * step;
}

/**
 * @param {object} input
 * @param {string} input.changeType
 * @param {string} input.text raw request text
 * @param {object} [input.rateCard] { defaultHourlyRate, roles }
 * @param {number} [input.comparableHours] size of the most similar SOW deliverable, used as a sanity anchor
 * @returns {object} estimate
 */
function estimateEffort({ changeType, text, rateCard = {}, comparableHours = 0 }) {
  const type = BASE_HOURS[changeType] === undefined ? 'unknown' : changeType;
  const base = BASE_HOURS[type];
  const quantities = extractQuantities(text);
  const wideners = detectWideners(text);

  const breakdown = [{ label: `Base effort for ${type.replace(/_/g, ' ')}`, hours: base }];

  let quantityHours = 0;
  for (const [unit, count] of Object.entries(quantities)) {
    const perUnit = PER_UNIT_HOURS[unit];
    if (!perUnit) continue;
    const hours = perUnit * count;
    quantityHours += hours;
    breakdown.push({ label: `${count} × ${unit}`, hours });
  }
  if (quantityHours > 0) {
    // A counted item already implies the base work for one of them.
    const credit = Math.min(quantityHours * 0.25, base * 0.5);
    breakdown.push({ label: 'Credit for effort already in base', hours: -roundTo(credit, 1) });
  }

  let subtotal = base + quantityHours * 0.75;

  for (const widener of wideners) {
    const delta = roundTo(subtotal * (widener.factor - 1), 1);
    subtotal += delta;
    breakdown.push({ label: widener.label, hours: delta });
  }

  // Anchor against the closest SOW deliverable so a 12-hour line item does not
  // generate a 90-hour change request.
  if (comparableHours > 0 && subtotal > comparableHours * 1.8) {
    const capped = roundTo(comparableHours * 1.8, 2);
    breakdown.push({ label: 'Anchored to comparable SOW deliverable', hours: capped - subtotal });
    subtotal = capped;
  }

  const hours = Math.max(2, roundTo(subtotal, 2));
  const lowHours = Math.max(1, roundTo(hours * 0.8, 1));
  const highHours = roundTo(hours * 1.35, 1);

  const role = ROLE_BY_TYPE[type];
  const rates = { ...DEFAULT_RATES, ...(rateCard.roles || {}) };
  const hourlyRate = Number(rateCard.roles?.[role] ?? rateCard.defaultHourlyRate ?? rates[role] ?? rates.engineering);

  const cost = Math.round(hours * hourlyRate);
  const costLow = Math.round(lowHours * hourlyRate);
  const costHigh = Math.round(highHours * hourlyRate);

  return {
    changeType: type,
    hours,
    lowHours,
    highHours,
    hourlyRate,
    role,
    cost,
    costLow,
    costHigh,
    currency: rateCard.currency || 'USD',
    quantities,
    breakdown: breakdown.map((b) => ({ ...b, hours: Math.round(b.hours * 10) / 10 })),
    scheduleImpactDays: scheduleImpactDays(hours, rateCard.teamCapacityHoursPerWeek)
  };
}

/**
 * Convert hours into calendar days for a team with a given weekly capacity.
 * Defaults to 80 billable hours per week (a two-person squad).
 */
function scheduleImpactDays(hours, capacityHoursPerWeek = 80) {
  const capacity = capacityHoursPerWeek > 0 ? capacityHoursPerWeek : 80;
  const workingDays = (hours / capacity) * 5;
  return Math.max(1, Math.ceil(workingDays * 2) / 2);
}

function formatMoney(amount, currency = 'USD') {
  const symbol = { USD: '$', EUR: '€', GBP: '£', KRW: '₩', JPY: '¥' }[currency] || '';
  const value = Math.round(Number(amount) || 0).toLocaleString('en-US');
  return symbol ? `${symbol}${value}` : `${value} ${currency}`;
}

module.exports = { estimateEffort, scheduleImpactDays, formatMoney, BASE_HOURS, PER_UNIT_HOURS, DEFAULT_RATES };
