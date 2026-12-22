'use strict';

/**
 * Integration test for the storage-backed service layer.
 *
 * The Forge runtime provides @forge/kvs; here we substitute an in-memory
 * implementation with the same contract so the seeding, deduplication,
 * dashboard and document flows can be exercised end to end without a site.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const memory = new Map();

const fakeKvs = {
  async get(key) {
    return memory.has(key) ? memory.get(key) : undefined;
  },
  async set(key, value) {
    memory.set(key, JSON.parse(JSON.stringify(value)));
  },
  async delete(key) {
    memory.delete(key);
  },
  query() {
    let prefix = '';
    let limit = 100;
    let cursor;
    const builder = {
      where(field, condition) {
        prefix = condition.value;
        return builder;
      },
      limit(value) {
        limit = value;
        return builder;
      },
      cursor(value) {
        cursor = value;
        return builder;
      },
      async getMany() {
        const keys = [...memory.keys()].filter((key) => key.startsWith(prefix)).sort();
        const start = cursor ? Number(cursor) : 0;
        const slice = keys.slice(start, start + limit);
        const nextCursor = start + limit < keys.length ? String(start + limit) : undefined;
        return { results: slice.map((key) => ({ key, value: memory.get(key) })), nextCursor };
      }
    };
    return builder;
  }
};

const originalLoad = Module._load;
Module._load = function patched(request, parent, isMain) {
  if (request === '@forge/kvs') {
    return { kvs: fakeKvs, WhereConditions: { beginsWith: (value) => ({ value }) } };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const store = require('../src/lib/store');
const service = require('../src/lib/service');

test('a project with no SOW reports a configuration gap, not a verdict', async () => {
  const dashboard = await service.buildDashboard('EMPTY');
  assert.equal(dashboard.ok, false);
  assert.equal(dashboard.hasSow, false);
  assert.deepEqual(dashboard.detections, []);
});

test('seeding a demo project stores a SOW and 14 analyses', async () => {
  const result = await service.seedDemoProject('ACME');
  assert.equal(result.ok, true);
  assert.equal(result.seeded, 14);

  const sow = await store.getSow('ACME');
  assert.equal(sow.deliverables.length, 7);
  assert.equal(sow.exclusions.length, 6);

  const detections = await store.listDetections('ACME');
  assert.equal(detections.length, 14);
  assert.ok(detections.every((detection) => detection.issueKey && detection.verdict));
});

test('the dashboard aggregates the seeded project into one exposure number', async () => {
  const dashboard = await service.buildDashboard('ACME');
  assert.equal(dashboard.ok, true);
  assert.equal(dashboard.sow.deliverables, 7);
  assert.equal(dashboard.risk.totals.open, 9);
  assert.equal(dashboard.risk.totals.detections, 14);
  assert.ok(dashboard.risk.totals.openHours > 200);
  assert.ok(dashboard.risk.totals.openCost > 20000);
  assert.ok(dashboard.risk.drivers.length >= 3);
  assert.equal(dashboard.config.autoLabel, true);
  assert.equal(dashboard.detections[0].issueSummary.length > 0, true);
});

test('re-analysing an issue updates the record instead of duplicating it', async () => {
  const before = await store.listDetections('ACME');
  const first = before.find((detection) => detection.issueKey === 'ACME-181');
  assert.ok(first);

  await service.analyzeAndStore({
    projectKey: 'ACME',
    issueKey: 'ACME-181',
    request: { summary: 'Build a loyalty points programme', description: 'Points, tiers and redemption.' },
    source: 'manual'
  });

  const after = await store.listDetections('ACME');
  assert.equal(after.length, before.length, 'no duplicate row');
  const updated = after.find((detection) => detection.issueKey === 'ACME-181');
  assert.notEqual(updated.verdict, first.verdict);
  assert.equal(updated.history.length, 1, 'previous analysis kept in history');
  assert.equal(updated.firstSeenAt, first.firstSeenAt || first.analyzedAt);
});

test('a decision moves money out of the open exposure', async () => {
  const before = await service.buildDashboard('ACME');
  await store.setDecision('ACME', 'ACME-174', 'approved_change');
  const after = await service.buildDashboard('ACME');

  assert.equal(after.risk.totals.open, before.risk.totals.open - 1);
  assert.ok(after.risk.totals.openCost < before.risk.totals.openCost);
  assert.equal(after.risk.totals.approved, before.risk.totals.approved + 1);
});

test('an invalid decision is rejected', async () => {
  await assert.rejects(() => store.setDecision('ACME', 'ACME-142', 'whatever'), /Decision must be one of/);
});

test('deciding on an unknown issue fails loudly', async () => {
  await assert.rejects(() => store.setDecision('ACME', 'ACME-999', 'declined'), /No scope detection stored/);
});

test('a pasted SOW is parsed and saved as the project baseline', async () => {
  const text = `Client: Beta Logistics
Currency: EUR
Rate: €90/hour

Deliverables
- Warehouse dashboard (est. 90h, revisions: 1)
- Barcode scanning app for Android handhelds (est. 140h)

Out of scope
- Native iOS applications
- SAP integration
`;
  const saved = await service.saveSowFromText({ projectKey: 'BETA', text });
  assert.equal(saved.ok, true);
  assert.equal(saved.summary.deliverables, 2);
  assert.equal(saved.summary.exclusions, 2);
  assert.equal(saved.summary.currency || saved.sow.currency, 'EUR');
  assert.equal(saved.sow.rateCard.defaultHourlyRate, 90);

  const analysis = await service.analyzeAndStore({
    projectKey: 'BETA',
    issueKey: 'BETA-1',
    request: { summary: 'Add an iOS app for warehouse staff' },
    source: 'manual'
  });
  assert.equal(analysis.verdict, 'OUT_OF_SCOPE');
  assert.ok(analysis.exclusions.some((item) => item.id === 'X1'));
});

test('documents are generated from stored context with matching numbers', async () => {
  const docs = await service.generateDocuments({ projectKey: 'ACME', issueKey: 'ACME-168' });
  assert.equal(docs.ok, true);
  assert.match(docs.cr.markdown, /Change Request/);
  assert.match(docs.email.body, /Hi there/);
  assert.ok(docs.email.body.includes(`${docs.analysis.estimate.hours} hours`));
  assert.equal(docs.cr.summary.cost, docs.analysis.estimate.cost);
});

test('config changes are persisted per project', async () => {
  const updated = await store.putConfig('ACME', { autoComment: true });
  assert.equal(updated.autoComment, true);
  assert.equal(updated.autoLabel, true, 'other keys keep their defaults');
  const fetched = await store.getConfig('ACME');
  assert.equal(fetched.autoComment, true);
});

test('documents generated from a stored detection reuse the stored request text', async () => {
  const detections = await store.listDetections('ACME');
  const stored = detections.find((detection) => detection.issueKey === 'ACME-151');
  assert.ok(stored.requestText && stored.requestText.length > 20, 'request text persisted');

  const docs = await service.generateDocuments({ projectKey: 'ACME', issueKey: 'ACME-151' });
  assert.equal(docs.ok, true);
  assert.equal(docs.analysis.estimate.hours, stored.estimate.hours, 'same hours as the panel');
  assert.equal(docs.analysis.estimate.cost, stored.estimate.cost, 'same price as the panel');
  assert.equal(docs.analysis.verdict, stored.verdict, 'same verdict as the panel');
});
