'use strict';

const { formatMoney } = require('./estimate');

/**
 * Project-level risk aggregation.
 *
 * "Money at risk" only counts detections that are still open and billable:
 * approved changes are already recovered, declined ones are closed, and free
 * concessions are deliberately excluded from the exposure number but shown as
 * margin leakage instead.
 */

const BANDS = [
  { key: 'low', label: 'Low', max: 24, color: 'success' },
  { key: 'medium', label: 'Medium', max: 49, color: 'moved' },
  { key: 'high', label: 'High', max: 74, color: 'warning' },
  { key: 'critical', label: 'Critical', max: 100, color: 'danger' }
];

function bandFor(index) {
  return BANDS.find((band) => index <= band.max) || BANDS[BANDS.length - 1];
}

function isOpen(detection) {
  return !detection.decision || detection.decision === 'open';
}

function isBillable(detection) {
  return detection.billable !== false && detection.verdict !== 'IN_SCOPE';
}

/**
 * @param {object[]} detections
 * @param {object} [options] { now, windowDays, plannedHours }
 */
function aggregateRisk(detections = [], options = {}) {
  const now = options.now ? new Date(options.now) : new Date();
  const windowDays = options.windowDays || 30;
  const since = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);

  const recent = detections.filter((d) => {
    const at = new Date(d.analyzedAt || d.updatedAt || 0);
    return !Number.isNaN(at.getTime()) && at >= since;
  });

  const open = recent.filter((d) => isOpen(d) && isBillable(d));
  const approved = recent.filter((d) => d.decision === 'approved_change');
  const concessions = recent.filter((d) => d.decision === 'free_concession');
  const declined = recent.filter((d) => d.decision === 'declined');
  const inScope = recent.filter((d) => d.verdict === 'IN_SCOPE');

  const sum = (list, pick) => list.reduce((total, item) => total + (Number(pick(item)) || 0), 0);

  const openHours = Math.round(sum(open, (d) => d.estimate?.hours) * 10) / 10;
  const openCost = Math.round(sum(open, (d) => d.estimate?.cost));
  const approvedCost = Math.round(sum(approved, (d) => d.estimate?.cost));
  const concessionCost = Math.round(sum(concessions, (d) => d.estimate?.cost));
  const declinedCost = Math.round(sum(declined, (d) => d.estimate?.cost));
  const currency = (open[0] || approved[0] || recent[0])?.estimate?.currency || 'USD';

  const plannedHours = options.plannedHours || 0;
  const plannedCost = plannedHours > 0 ? plannedHours * (options.hourlyRate || 0) : 0;

  // Risk index: exposure relative to contract value, capped by volume of open items.
  const exposureRatio = plannedCost > 0 ? openCost / plannedCost : openCost / 60000;
  const volumeFactor = Math.min(1, open.length / 8);
  const confidenceFactor = open.length
    ? sum(open, (d) => d.confidence || 0.5) / open.length
    : 0;
  const rawIndex = exposureRatio * 70 + volumeFactor * 20 + confidenceFactor * 10;
  const riskIndex = Math.round(Math.min(100, Math.max(0, rawIndex)));

  const drivers = buildDrivers(open);

  const trend = buildTrend(recent, now, 8);

  return {
    riskIndex,
    band: bandFor(riskIndex),
    currency,
    totals: {
      detections: recent.length,
      open: open.length,
      approved: approved.length,
      declined: declined.length,
      concessions: concessions.length,
      inScope: inScope.length,
      openHours,
      openCost,
      approvedCost,
      concessionCost,
      declinedCost,
      plannedHours,
      exposureRatio: Math.round(exposureRatio * 1000) / 1000
    },
    formatted: {
      openCost: formatMoney(openCost, currency),
      approvedCost: formatMoney(approvedCost, currency),
      concessionCost: formatMoney(concessionCost, currency),
      declinedCost: formatMoney(declinedCost, currency)
    },
    drivers,
    trend,
    windowDays,
    generatedAt: now.toISOString()
  };
}

function buildDrivers(open) {
  const byType = new Map();
  for (const detection of open) {
    const key = detection.changeTypeLabel || detection.changeType || 'Other';
    const current = byType.get(key) || { label: key, count: 0, hours: 0, cost: 0 };
    current.count += 1;
    current.hours += Number(detection.estimate?.hours) || 0;
    current.cost += Number(detection.estimate?.cost) || 0;
    byType.set(key, current);
  }
  return [...byType.values()]
    .map((d) => ({ ...d, hours: Math.round(d.hours * 10) / 10, cost: Math.round(d.cost) }))
    .sort((a, b) => b.cost - a.cost)
    .slice(0, 5);
}

function buildTrend(recent, now, buckets) {
  const days = 28;
  const step = days / buckets;
  const out = [];
  for (let i = 0; i < buckets; i += 1) {
    const start = new Date(now.getTime() - (days - i * step) * 24 * 60 * 60 * 1000);
    const end = new Date(now.getTime() - (days - (i + 1) * step) * 24 * 60 * 60 * 1000);
    const items = recent.filter((d) => {
      const at = new Date(d.analyzedAt || 0);
      const isLast = i === buckets - 1;
      return isLast ? at >= start && at <= end : at >= start && at < end;
    });
    out.push({
      label: `${end.getMonth() + 1}/${end.getDate()}`,
      count: items.length,
      cost: Math.round(items.reduce((sum, d) => sum + (Number(d.estimate?.cost) || 0), 0))
    });
  }
  return out;
}

module.exports = { aggregateRisk, bandFor, isOpen, isBillable, BANDS };
