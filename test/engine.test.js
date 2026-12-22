'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { tokenize, coverage, buildIdf, tokenSet, phraseOverlap } = require('../src/lib/engine/text');
const { parseSowText, normalizeSow, sowSummary } = require('../src/lib/engine/sow');
const { classify, extractQuantities, detectWideners } = require('../src/lib/engine/classify');
const { estimateEffort, scheduleImpactDays, formatMoney } = require('../src/lib/engine/estimate');

test('tokenize collapses synonyms into one concept', () => {
  assert.deepEqual(tokenize('SSO login'), ['auth', 'auth']);
  assert.deepEqual(tokenize('single sign-on'), ['auth']);
  const tokens = tokenSet('Integrate with Okta and Salesforce CRM');
  assert.ok(tokens.has('integration'));
  assert.ok(tokens.has('crm'));
});

test('tokenize drops stopwords and keeps numbers', () => {
  const tokens = tokenize('Please add 3 new reports to the dashboard');
  assert.ok(!tokens.includes('please'));
  assert.ok(!tokens.includes('the'));
  assert.ok(tokens.includes('#3'));
  assert.ok(tokens.includes('reporting'));
});

test('coverage is 1 when every query word exists in the document', () => {
  const idf = buildIdf(['checkout stripe payment', 'native mobile ios android', 'sap erp inventory']);
  const result = coverage(tokenSet('stripe payment for checkout'), tokenSet('checkout flow with stripe payment'), idf);
  assert.equal(result.score, 1);
  assert.deepEqual(result.missing, []);
});

test('coverage is 0 for an unrelated document', () => {
  const idf = buildIdf(['checkout stripe payment', 'reporting dashboard']);
  const result = coverage(tokenSet('korean translation'), tokenSet('checkout flow with stripe payment'), idf);
  assert.equal(result.score, 0);
});

test('phrase overlap finds shared bigrams', () => {
  const { ratio } = phraseOverlap('checkout flow with stripe payment', 'we need the checkout flow changed');
  assert.ok(ratio > 0);
});

test('parseSowText extracts deliverables, exclusions, hours, revisions, rate and currency', () => {
  const text = `
Client: Acme Retail
Currency: USD
Rate: $85/hour

Deliverables
1. Storefront redesign - responsive web storefront (est. 160h, revisions: 2)
2. Checkout flow: cart, address and Stripe payment (120h)
3. Reporting module — 4 standard reports (est. 80h)

Out of scope
- Native mobile apps for iOS and Android
- ERP integration with SAP or NetSuite

Support
30 days of warranty support after go-live
`;
  const sow = parseSowText(text, { projectKey: 'ACME' });
  assert.equal(sow.client, 'Acme Retail');
  assert.equal(sow.currency, 'USD');
  assert.equal(sow.rateCard.defaultHourlyRate, 85);
  assert.equal(sow.deliverables.length, 3);
  assert.equal(sow.deliverables[0].estimatedHours, 160);
  assert.equal(sow.deliverables[0].includedRevisions, 2);
  assert.equal(sow.deliverables[1].estimatedHours, 120);
  assert.equal(sow.exclusions.length, 2);
  assert.ok(sow.support.included);
  assert.equal(sow.support.warrantyDays, 30);
  assert.equal(sow.deliverables[0].id, 'D1');
  assert.equal(sow.exclusions[0].id, 'X1');
});

test('parseSowText refuses text without deliverables', () => {
  assert.throws(() => parseSowText('just a rate of $80/hour and nothing else at all'), /No deliverables/);
  assert.throws(() => parseSowText(''), /too short/);
});

test('normalizeSow fills defaults and keeps ids stable', () => {
  const sow = normalizeSow({ deliverables: [{ title: 'Thing', description: 'A thing to build' }] });
  assert.equal(sow.deliverables[0].id, 'D1');
  assert.equal(sow.deliverables[0].includedRevisions, 2);
  assert.equal(sow.rateCard.defaultHourlyRate, 85);
  assert.deepEqual(sow.exclusions, []);
});

test('sowSummary sums planned hours', () => {
  const sow = normalizeSow({
    deliverables: [
      { title: 'A', estimatedHours: 10 },
      { title: 'B', estimatedHours: 30 }
    ]
  });
  const summary = sowSummary(sow);
  assert.equal(summary.totalPlannedHours, 40);
  assert.equal(summary.deliverables, 2);
});

test('classify detects the main change types', () => {
  assert.equal(classify('Please integrate with our SAP ERP system').type, 'integration');
  assert.equal(classify('We need another round of design revisions').type, 'extra_revision');
  assert.equal(classify('Prepare a SOC 2 compliance audit pack').type, 'compliance');
  assert.equal(classify('Translate the checkout into Korean').type, 'localization');
  assert.equal(classify('The checkout crashes with a stack trace').type, 'support');
  assert.equal(classify('Build a loyalty points feature').type, 'new_feature');
  assert.equal(classify('Make the listing page load faster').type, 'performance');
});

test('classify returns unknown with low confidence for vague text', () => {
  const result = classify('hello there');
  assert.equal(result.type, 'unknown');
  assert.ok(result.confidence <= 0.4);
});

test('extractQuantities counts countable items', () => {
  assert.deepEqual(extractQuantities('Add 3 new reports and 2 integrations'), { report: 3, integration: 2 });
  assert.deepEqual(extractQuantities('translate into 4 languages'), { language: 4 });
  assert.deepEqual(extractQuantities('no numbers here'), {});
});

test('detectWideners flags unbounded wording', () => {
  const wideners = detectWideners('Show every order across all regions');
  assert.ok(wideners.some((w) => /unbounded/.test(w.label)));
});

test('estimateEffort prices hours at the role rate', () => {
  const estimate = estimateEffort({
    changeType: 'integration',
    text: 'Integrate with 2 external payment providers',
    rateCard: { defaultHourlyRate: 100, roles: { engineering: 90 } }
  });
  assert.equal(estimate.role, 'engineering');
  assert.equal(estimate.hourlyRate, 90);
  assert.equal(estimate.cost, Math.round(estimate.hours * 90));
  assert.ok(estimate.lowHours < estimate.hours);
  assert.ok(estimate.highHours > estimate.hours);
  assert.ok(estimate.breakdown.length >= 2);
});

test('estimateEffort anchors to the comparable deliverable', () => {
  const estimate = estimateEffort({
    changeType: 'data_migration',
    text: 'Import every historical record from the legacy platform across all regions',
    comparableHours: 20
  });
  assert.ok(estimate.hours <= 36, `expected anchoring, got ${estimate.hours}`);
});

test('estimateEffort never returns an unpriceable zero', () => {
  const estimate = estimateEffort({ changeType: 'unknown', text: 'something' });
  assert.ok(estimate.hours >= 2);
  assert.ok(estimate.cost > 0);
  assert.equal(estimate.scheduleImpactDays > 0, true);
});

test('scheduleImpactDays converts hours into working days', () => {
  assert.equal(scheduleImpactDays(80, 80), 5);
  assert.equal(scheduleImpactDays(1, 80), 1);
});

test('formatMoney formats supported currencies', () => {
  assert.equal(formatMoney(3740, 'USD'), '$3,740');
  assert.equal(formatMoney(1000, 'EUR'), '€1,000');
  assert.equal(formatMoney(14000, 'KRW'), '₩14,000');
});
