'use strict';

const { analyzeRequest, VERDICTS } = require('./engine/analyze');
const { normalizeSow, parseSowText, sowSummary } = require('./engine/sow');
const { aggregateRisk } = require('./engine/risk');
const { clientEmail, changeRequest, crId } = require('./engine/documents');
const { DEMO_SOW, DEMO_REQUESTS } = require('./engine/fixtures');
const store = require('./store');

/**
 * Application service layer. The resolvers, the product-event triggers and the
 * Rovo actions all go through these functions so behaviour cannot drift between
 * the UI, automation and the agent.
 */

function hashText(text) {
  let hash = 5381;
  const value = String(text || '');
  for (let i = 0; i < value.length; i += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0;
  }
  return `h${(hash >>> 0).toString(36)}`;
}

async function analyzeAndStore({ projectKey, issueKey, request, source = 'issue', persist = true }) {
  const sow = await store.getSow(projectKey);
  if (!sow) {
    return {
      ok: false,
      reason: 'NO_SOW',
      message: `No SOW baseline is configured for ${projectKey}. Open the ScopeGuard project page and paste the SOW to start.`
    };
  }

  const analysis = analyzeRequest(sow, request, { projectKey, issueKey });
  const record = {
    ...analysis,
    projectKey,
    issueKey,
    source,
    inputHash: hashText(`${request.summary || ''}\n${request.description || ''}`),
    issueSummary: request.summary || '',
    // Keep the text the verdict was based on, so documents generated later from
    // the stored detection use exactly the same input and therefore the same numbers.
    requestText: [request.summary, request.description].filter(Boolean).join('\n').slice(0, 6000),
    requester: request.requester || '',
    analyzedAt: new Date().toISOString()
  };

  if (persist && issueKey) {
    await store.putDetection(record);
  }
  return record;
}

async function buildDashboard(projectKey) {
  const [sow, detections, config] = await Promise.all([
    store.getSow(projectKey),
    store.listDetections(projectKey, 200),
    store.getConfig(projectKey)
  ]);

  if (!sow) {
    return { ok: false, reason: 'NO_SOW', projectKey, hasSow: false, detections: [], config };
  }

  const plannedHours = sow.deliverables.reduce((sum, d) => sum + (Number(d.estimatedHours) || 0), 0);
  const risk = aggregateRisk(detections, {
    plannedHours,
    hourlyRate: sow.rateCard.defaultHourlyRate || 0
  });

  return {
    ok: true,
    projectKey,
    hasSow: true,
    sow: { ...sowSummary(sow), version: sow.version },
    risk,
    detections: detections.slice(0, 50),
    config
  };
}

async function seedDemoProject(projectKey) {
  const sow = normalizeSow({ ...DEMO_SOW, projectKey, updatedAt: new Date().toISOString() });
  await store.putSow(projectKey, sow);

  const now = Date.now();
  const seeded = [];
  for (const item of DEMO_REQUESTS) {
    // eslint-disable-next-line no-await-in-loop
    const analysis = await analyzeAndStore({
      projectKey,
      issueKey: item.key,
      request: item,
      source: 'demo'
    });
    const at = new Date(now - item.daysAgo * 24 * 60 * 60 * 1000).toISOString();
    const record = {
      ...analysis,
      analyzedAt: at,
      firstSeenAt: at,
      decision: item.decision || 'open',
      decidedAt: item.decision && item.decision !== 'open' ? at : null,
      issueSummary: item.summary,
      requester: item.requester
    };
    // eslint-disable-next-line no-await-in-loop
    await store.putDetection(record);
    seeded.push(record.issueKey);
  }

  return { ok: true, seeded: seeded.length, projectKey };
}

async function generateDocuments({ projectKey, issueKey, request, senderName, contactName }) {
  const sow = await store.getSow(projectKey);
  if (!sow) throw new Error(`No SOW baseline configured for ${projectKey}`);

  let req = request;
  if (!req && issueKey) {
    const existing = await store.getDetection(projectKey, issueKey);
    if (!existing) throw new Error(`No analysis stored for ${issueKey}. Analyze the issue first.`);
    req = {
      summary: existing.issueSummary || existing.requestSummary || '',
      description: existing.requestText || '',
      issueKey,
      requester: existing.requester || ''
    };
  }
  if (!req) throw new Error('A request or issue key is required');

  const analysis = analyzeRequest(sow, req, { projectKey, issueKey });
  const id = crId(projectKey, new Date(), 1);
  const email = clientEmail({ analysis, sow, request: { ...req, issueKey }, options: { crId: id, senderName, contactName, projectName: projectKey } });
  const cr = changeRequest({ analysis, sow, request: { ...req, issueKey }, options: { crId: id, projectName: projectKey } });

  return { ok: true, analysis, email, cr };
}

async function saveSowFromText({ projectKey, text, client, currency }) {
  const parsed = parseSowText(text, { projectKey, client, currency });
  const normalized = normalizeSow({ ...parsed, projectKey, version: 1 });
  const saved = await store.putSow(projectKey, normalized);
  return { ok: true, sow: saved, summary: sowSummary(saved) };
}

async function previewSowFromText({ projectKey, text }) {
  const parsed = parseSowText(text, { projectKey });
  const normalized = normalizeSow(parsed);
  return { ok: true, sow: normalized, summary: sowSummary(normalized) };
}

function isBillableVerdict(verdict) {
  return verdict !== VERDICTS.IN_SCOPE && verdict !== VERDICTS.UNCLEAR;
}

module.exports = {
  hashText,
  analyzeAndStore,
  buildDashboard,
  seedDemoProject,
  generateDocuments,
  saveSowFromText,
  previewSowFromText,
  isBillableVerdict
};
