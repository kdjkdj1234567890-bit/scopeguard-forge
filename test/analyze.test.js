'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { analyzeRequest, VERDICTS } = require('../src/lib/engine/analyze');
const { DEMO_SOW, DEMO_REQUESTS } = require('../src/lib/engine/fixtures');

function analyze(request) {
  return analyzeRequest(DEMO_SOW, request, { projectKey: 'ACME', issueKey: request.key });
}

test('a request that matches a deliverable is in scope', () => {
  const analysis = analyze({
    summary: 'Implement the checkout flow with Stripe card payments',
    description: 'Cart review, delivery address, Stripe card payment and order confirmation email.'
  });
  assert.equal(analysis.verdict, VERDICTS.IN_SCOPE);
  assert.equal(analysis.matchedDeliverable.id, 'D2');
  assert.ok(analysis.confidence >= 0.6);
  assert.equal(analysis.recommendedAction, 'proceed');
});

test('an explicit SOW exclusion wins over partial similarity', () => {
  const analysis = analyze({
    summary: 'We also need a native iOS and Android app for loyalty members',
    description: 'The board wants a mobile app this quarter so members can browse and pay from their phone.'
  });
  assert.equal(analysis.verdict, VERDICTS.OUT_OF_SCOPE);
  assert.ok(analysis.exclusions.some((item) => item.id === 'X1'));
  assert.equal(analysis.recommendedAction, 'raise_change_request');
  assert.equal(analysis.billable, true);
});

test('ERP integration is excluded by clause X2', () => {
  const analysis = analyze({
    summary: 'Integrate SAP ERP to sync inventory and orders',
    description: 'Connect the shop to our SAP ERP so stock levels and orders stay in sync.'
  });
  assert.equal(analysis.verdict, VERDICTS.OUT_OF_SCOPE);
  assert.ok(analysis.exclusions.some((item) => item.id === 'X2'));
});

test('a revision round that is still included is in scope', () => {
  const analysis = analyze({
    summary: 'Another round of design changes on the homepage hero',
    description: 'Please redo the hero section with a new layout.'
  });
  assert.equal(analysis.verdict, VERDICTS.IN_SCOPE);
  assert.equal(analysis.changeType, 'extra_revision');
  assert.ok(analysis.rationale.join(' ').includes('Revision'));
});

test('a defect inside the warranty is in scope', () => {
  const analysis = analyze({
    summary: 'Checkout throws an error when a card is declined',
    description: 'The checkout flow we delivered shows a stack trace and the cart is lost.'
  });
  assert.equal(analysis.verdict, VERDICTS.IN_SCOPE);
  assert.equal(analysis.changeType, 'support');
});

test('a genuinely new feature is out of scope and priced', () => {
  const analysis = analyze({
    summary: 'Build a customer loyalty points system',
    description: 'Add points for every purchase, tier levels and redemption at checkout.'
  });
  assert.equal(analysis.verdict, VERDICTS.OUT_OF_SCOPE);
  assert.ok(analysis.estimate.hours > 10);
  assert.ok(analysis.estimate.cost > 500);
  assert.equal(analysis.estimate.currency, 'USD');
});

test('an extension beyond the agreed quantity is likely out of scope', () => {
  const analysis = analyze({
    summary: 'Add 3 more regional sales reports to the dashboard',
    description: 'Separate revenue reports for Korea, Japan and Germany on top of the standard four.'
  });
  assert.notEqual(analysis.verdict, VERDICTS.IN_SCOPE);
  assert.equal(analysis.billable, true);
  assert.ok(analysis.estimate.quantities.report >= 3);
});

test('every demo request is classified consistently', () => {
  for (const request of DEMO_REQUESTS) {
    const analysis = analyze(request);
    assert.ok(Object.values(VERDICTS).includes(analysis.verdict), `${request.key} verdict`);
    assert.ok(analysis.confidence >= 0 && analysis.confidence <= 1, `${request.key} confidence`);
    assert.ok(analysis.rationale.length > 0, `${request.key} rationale`);
    assert.ok(analysis.estimate.hours > 0, `${request.key} hours`);
    if (analysis.verdict !== VERDICTS.IN_SCOPE && analysis.verdict !== VERDICTS.UNCLEAR) {
      assert.equal(analysis.billable, true);
      assert.ok(analysis.exclusions.length > 0 || analysis.matchedDeliverable, `${request.key} evidence`);
    }
  }
});

test('mobile, translation, ERP and compliance exclusions all fire', () => {
  const cases = [
    { text: 'native android app', clause: 'X1' },
    { text: 'translate the store into Japanese', clause: 'X3' },
    { text: 'connect to our NetSuite ERP and sync inventory', clause: 'X2' },
    { text: 'prepare a WCAG accessibility audit report', clause: 'X5' }
  ];
  for (const item of cases) {
    const analysis = analyzeRequest(DEMO_SOW, { summary: item.text });
    assert.equal(analysis.verdict, VERDICTS.OUT_OF_SCOPE, item.text);
    assert.ok(
      analysis.exclusions.some((exclusion) => exclusion.id === item.clause),
      `${item.text} should hit ${item.clause}`
    );
  }
});

test('a request that is too short asks for clarification', () => {
  const analysis = analyzeRequest(DEMO_SOW, { summary: 'more' });
  assert.equal(analysis.verdict, VERDICTS.UNCLEAR);
  assert.equal(analysis.recommendedAction, 'clarify');
});

test('no SOW returns a configuration instruction instead of a fake verdict', () => {
  const analysis = analyzeRequest({ deliverables: [] }, { summary: 'add a wishlist' });
  assert.equal(analysis.ok, false);
  assert.equal(analysis.recommendedAction, 'configure_sow');
  assert.equal(analysis.estimate, null);
});

test('analysis is deterministic apart from the timestamp', () => {
  const request = DEMO_REQUESTS[3];
  const first = analyze(request);
  const second = analyze(request);
  delete first.analyzedAt;
  delete second.analyzedAt;
  assert.deepEqual(first, second);
});

test('evidence exposes what the verdict was based on', () => {
  const analysis = analyze(DEMO_REQUESTS[2]);
  assert.ok(analysis.evidence.deliverables.length >= 1);
  assert.ok(analysis.evidence.deliverables[0].matched.length >= 1);
  assert.ok(analysis.changeTypeLabel.length > 3);
});
