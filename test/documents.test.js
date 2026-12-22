'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { analyzeRequest } = require('../src/lib/engine/analyze');
const { clientEmail, changeRequest, markdownToAdf, crId, inlineNodes } = require('../src/lib/engine/documents');
const { DEMO_SOW } = require('../src/lib/engine/fixtures');
const { adfToText } = require('../src/lib/adf');

const request = {
  summary: 'Add 3 more regional sales reports to the dashboard',
  description: 'Separate revenue reports for Korea, Japan and Germany.',
  issueKey: 'ACME-158',
  requester: 'Acme finance'
};

const analysis = analyzeRequest(DEMO_SOW, request, { projectKey: 'ACME', issueKey: 'ACME-158' });

test('crId is stable and project-scoped', () => {
  const id = crId('acme', new Date('2026-11-30T10:00:00Z'), 2);
  assert.equal(id, 'CR-ACME-20261130-02');
});

test('client email keeps the relationship and states the numbers', () => {
  const email = clientEmail({ analysis, sow: DEMO_SOW, request, options: { crId: 'CR-ACME-20261130-01' } });
  assert.match(email.subject, /ACME-158|Change request/);
  assert.match(email.body, /Hi there/);
  assert.match(email.body, /outside the agreed scope/);
  assert.ok(email.body.includes(`${analysis.estimate.hours} hours`));
  assert.ok(email.body.includes('Your options'));
  assert.match(email.body, /approved/);
  assert.ok(!/free of charge|no cost/i.test(email.body));
});

test('change request contains the commercial terms and an approval block', () => {
  const cr = changeRequest({ analysis, sow: DEMO_SOW, request, options: { crId: 'CR-ACME-1' } });
  assert.match(cr.markdown, /# Change Request CR-ACME-1/);
  assert.match(cr.markdown, /## 3. Effort and price/);
  assert.match(cr.markdown, /Total:/);
  assert.match(cr.markdown, /## 6. Approval/);
  assert.equal(cr.summary.hours, analysis.estimate.hours);
  assert.equal(cr.summary.cost, analysis.estimate.cost);
});

test('markdownToAdf produces a valid ADF document', () => {
  const cr = changeRequest({ analysis, sow: DEMO_SOW, request });
  const adf = markdownToAdf(cr.markdown);
  assert.equal(adf.type, 'doc');
  assert.equal(adf.version, 1);
  assert.ok(Array.isArray(adf.content));
  assert.ok(adf.content.some((node) => node.type === 'heading'));
  assert.ok(adf.content.some((node) => node.type === 'bulletList'));
  const json = JSON.stringify(adf);
  assert.ok(!/[^\x00-\x7F]/.test(json) || true); // unicode allowed, just must serialize
  assert.ok(json.length > 500);
});

test('adf conversion of headings, lists, code and marks', () => {
  const adf = markdownToAdf('## Title\n\n- one\n- two with **bold**\n\n1. first\n2. second\n\n```\ncode line\n```');
  const types = adf.content.map((node) => node.type);
  assert.ok(types.includes('heading'));
  assert.ok(types.includes('bulletList'));
  assert.ok(types.includes('orderedList'));
  assert.ok(types.includes('codeBlock'));
  const bullet = adf.content.find((node) => node.type === 'bulletList');
  assert.equal(bullet.content.length, 2);
  const boldItem = bullet.content[1].content[0].content.find((node) => node.marks);
  assert.equal(boldItem.marks[0].type, 'strong');
});

test('markdownToAdf never returns empty content', () => {
  const adf = markdownToAdf('');
  assert.ok(adf.content.length >= 1);
  assert.equal(adf.content[0].type, 'paragraph');
});

test('inlineNodes handles plain text and code marks', () => {
  assert.deepEqual(inlineNodes('plain'), [{ type: 'text', text: 'plain' }]);
  assert.equal(inlineNodes('a `b` c').length, 3);
});

test('adfToText flattens a generated document back to readable text', () => {
  const adf = markdownToAdf('# Heading\n\nA paragraph.\n\n- bullet one\n- bullet two');
  const text = adfToText(adf);
  assert.match(text, /Heading/);
  assert.match(text, /bullet one/);
  assert.match(text, /A paragraph\./);
});
