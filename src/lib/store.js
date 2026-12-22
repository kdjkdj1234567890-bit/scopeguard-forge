'use strict';

/**
 * Forge key-value storage layer.
 *
 * Key layout (all keys are namespaced per installation by Forge):
 *   sow#{PROJECT}                 the current SOW baseline
 *   det#{PROJECT}#{ISSUE_KEY}     the latest analysis for one issue
 *   cfg#{PROJECT}                 per-project automation settings
 *
 * Detections are keyed by issue so re-analysis overwrites instead of piling up
 * duplicates, while the detection keeps its own history array for the trend.
 */

const { kvs, WhereConditions } = require('@forge/kvs');

const DETECTION_PREFIX = 'det#';
const MAX_DETECTIONS = 500;

function sowKey(projectKey) {
  return `sow#${projectKey}`;
}
function cfgKey(projectKey) {
  return `cfg#${projectKey}`;
}
function detectionKey(projectKey, issueKey) {
  return `det#${projectKey}#${issueKey}`;
}
function detectionPrefix(projectKey) {
  return `det#${projectKey}#`;
}

const DEFAULT_CONFIG = {
  autoLabel: true,
  autoComment: false,
  autoCommentThreshold: 0.8,
  label: 'scope-creep',
  notifyAssignee: false
};

async function getSow(projectKey) {
  const value = await kvs.get(sowKey(projectKey));
  return value || null;
}

async function putSow(projectKey, sow) {
  await kvs.set(sowKey(projectKey), { ...sow, projectKey, updatedAt: new Date().toISOString() });
  return getSow(projectKey);
}

async function getConfig(projectKey) {
  const value = await kvs.get(cfgKey(projectKey));
  return { ...DEFAULT_CONFIG, ...(value || {}) };
}

async function putConfig(projectKey, patch) {
  const current = await getConfig(projectKey);
  const next = { ...current, ...patch };
  await kvs.set(cfgKey(projectKey), next);
  return next;
}

function unwrap(entry) {
  if (!entry) return null;
  if (Object.prototype.hasOwnProperty.call(entry, 'value')) return entry.value;
  return entry;
}

async function listDetections(projectKey, limit = 200) {
  const results = [];
  let cursor;
  do {
    let query = kvs
      .query()
      .limit(Math.min(100, limit))
      .where('key', WhereConditions.beginsWith(detectionPrefix(projectKey)));
    if (cursor) query = query.cursor(cursor);
    // eslint-disable-next-line no-await-in-loop
    const page = await query.getMany();
    const items = (page && page.results) || [];
    for (const item of items) {
      const value = unwrap(item);
      if (value && value.issueKey) results.push(value);
    }
    cursor = page && page.nextCursor;
  } while (cursor && results.length < Math.min(limit, MAX_DETECTIONS));

  return results
    .sort((a, b) => new Date(b.analyzedAt || 0) - new Date(a.analyzedAt || 0))
    .slice(0, limit);
}

async function getDetection(projectKey, issueKey) {
  return (await kvs.get(detectionKey(projectKey, issueKey))) || null;
}

async function putDetection(detection) {
  const projectKey = detection.projectKey;
  const issueKey = detection.issueKey;
  if (!projectKey || !issueKey) throw new Error('Detection needs projectKey and issueKey');

  const previous = await getDetection(projectKey, issueKey);
  const history = previous && Array.isArray(previous.history) ? previous.history.slice(0, 19) : [];
  if (previous && previous.analyzedAt && previous.inputHash !== detection.inputHash) {
    history.unshift({
      analyzedAt: previous.analyzedAt,
      verdict: previous.verdict,
      confidence: previous.confidence,
      hours: previous.estimate ? previous.estimate.hours : null,
      cost: previous.estimate ? previous.estimate.cost : null
    });
  }

  const record = {
    ...detection,
    decision: detection.decision || (previous ? previous.decision : 'open'),
    decidedAt: detection.decidedAt || (previous ? previous.decidedAt : null),
    firstSeenAt: previous ? previous.firstSeenAt || previous.analyzedAt : detection.analyzedAt,
    history: history.slice(0, 20)
  };

  await kvs.set(detectionKey(projectKey, issueKey), record);
  return record;
}

async function setDecision(projectKey, issueKey, decision, note) {
  const current = await getDetection(projectKey, issueKey);
  if (!current) throw new Error(`No scope detection stored for ${issueKey}`);
  const allowed = ['open', 'approved_change', 'declined', 'free_concession'];
  if (!allowed.includes(decision)) {
    throw new Error(`Decision must be one of ${allowed.join(', ')}`);
  }
  const next = {
    ...current,
    decision,
    decisionNote: note || current.decisionNote || '',
    decidedAt: new Date().toISOString()
  };
  await kvs.set(detectionKey(projectKey, issueKey), next);
  return next;
}

async function deleteDetection(projectKey, issueKey) {
  await kvs.delete(detectionKey(projectKey, issueKey));
}

async function listProjectsWithSow(limit = 50) {
  const page = await kvs
    .query()
    .limit(limit)
    .where('key', WhereConditions.beginsWith('sow#'))
    .getMany();
  return ((page && page.results) || []).map((item) => unwrap(item)).filter(Boolean);
}

module.exports = {
  DEFAULT_CONFIG,
  sowKey,
  detectionKey,
  detectionPrefix,
  getSow,
  putSow,
  getConfig,
  putConfig,
  listDetections,
  getDetection,
  putDetection,
  setDecision,
  deleteDetection,
  listProjectsWithSow
};
