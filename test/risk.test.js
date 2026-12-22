'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { analyzeRequest } = require('../src/lib/engine/analyze');
const { aggregateRisk, bandFor } = require('../src/lib/engine/risk');
const { DEMO_SOW, DEMO_REQUESTS } = require('../src/lib/engine/fixtures');

const NOW = new Date('2026-11-30T12:00:00Z');

function buildDetections() {
  return DEMO_REQUESTS.map((item) => {
    const analysis = analyzeRequest(DEMO_SOW, item, { projectKey: 'ACME', issueKey: item.key });
    const at = new Date(NOW.getTime() - item.daysAgo * 24 * 60 * 60 * 1000).toISOString();
    return {
      ...analysis,
      issueKey: item.key,
      decision: item.decision,
      analyzedAt: at,
      updatedAt: at
    };
  });
}

const plannedHours = DEMO_SOW.deliverables.reduce((sum, item) => sum + item.estimatedHours, 0);

test('aggregateRisk sums only open billable detections into exposure', () => {
  const detections = buildDetections();
  const risk = aggregateRisk(detections, { now: NOW, plannedHours, hourlyRate: 85 });

  assert.equal(risk.totals.detections, detections.length);
  assert.equal(risk.totals.open, 9);
  assert.equal(risk.totals.approved, 1);
  assert.equal(risk.totals.declined, 1);
  assert.equal(risk.totals.concessions, 1);

  const expectedOpen = detections
    .filter((d) => (!d.decision || d.decision === 'open') && d.verdict !== 'IN_SCOPE')
    .reduce((sum, d) => sum + d.estimate.cost, 0);
  assert.equal(risk.totals.openCost, Math.round(expectedOpen));
  assert.ok(risk.totals.openHours > 200);
  assert.ok(risk.formatted.openCost.startsWith('$'));
});

test('risk band follows the exposure of the demo project', () => {
  const risk = aggregateRisk(buildDetections(), { now: NOW, plannedHours, hourlyRate: 85 });
  assert.ok(['high', 'critical', 'medium'].includes(risk.band.key));
  assert.ok(risk.riskIndex >= 30 && risk.riskIndex <= 100);
  assert.equal(risk.band, bandFor(risk.riskIndex));
});

test('decisions remove items from exposure', () => {
  const detections = buildDetections();
  const before = aggregateRisk(detections, { now: NOW, plannedHours, hourlyRate: 85 });
  const after = aggregateRisk(
    detections.map((d) => (d.decision === 'open' ? { ...d, decision: 'approved_change' } : d)),
    { now: NOW, plannedHours, hourlyRate: 85 }
  );
  assert.equal(after.totals.open, 0);
  assert.equal(after.totals.openCost, 0);
  assert.ok(after.riskIndex < before.riskIndex);
});

test('the trend buckets every detection into the window', () => {
  const risk = aggregateRisk(buildDetections(), { now: NOW, plannedHours, hourlyRate: 85 });
  const counted = risk.trend.reduce((sum, point) => sum + point.count, 0);
  assert.equal(counted, DEMO_REQUESTS.length);
});

test('drivers rank by money at risk', () => {
  const risk = aggregateRisk(buildDetections(), { now: NOW, plannedHours, hourlyRate: 85 });
  assert.ok(risk.drivers.length >= 3);
  for (let i = 1; i < risk.drivers.length; i += 1) {
    assert.ok(risk.drivers[i - 1].cost >= risk.drivers[i].cost);
  }
});

test('old detections fall outside the window', () => {
  const detections = buildDetections().map((d) => ({ ...d, analyzedAt: '2026-01-01T00:00:00Z' }));
  const risk = aggregateRisk(detections, { now: NOW, plannedHours, hourlyRate: 85 });
  assert.equal(risk.totals.detections, 0);
  assert.equal(risk.riskIndex, 0);
  assert.equal(risk.band.key, 'low');
});

test('empty input is a clean low risk', () => {
  const risk = aggregateRisk([], {});
  assert.equal(risk.riskIndex, 0);
  assert.equal(risk.totals.openCost, 0);
  assert.equal(risk.formatted.openCost, '$0');
  assert.deepEqual(risk.drivers, []);
});
