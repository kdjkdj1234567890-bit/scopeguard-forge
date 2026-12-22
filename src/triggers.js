'use strict';

const { adfToText, isValidAdf } = require('./lib/adf');
const service = require('./lib/service');
const store = require('./lib/store');
const jira = require('./lib/jira');
const { markdownToAdf } = require('./lib/engine/documents');

/**
 * Product-event triggers: every new or edited Jira issue and every new comment
 * is checked against the SOW automatically. This is what turns the app from a
 * button you press into a guard that watches the project.
 *
 * Deduplication: the analysis is skipped when the input text has not changed,
 * which also prevents a label write from re-triggering the analysis in a loop.
 */

function extractIssue(event) {
  if (!event) return null;
  if (event.issue) return event.issue;
  if (event.payload && event.payload.issue) return event.payload.issue;
  return null;
}

function extractComment(event) {
  if (!event) return null;
  if (event.comment) return event.comment;
  if (event.payload && event.payload.comment) return event.payload.comment;
  return null;
}

function projectKeyOf(issue, event) {
  const fromIssue = issue && issue.fields && issue.fields.project && issue.fields.project.key;
  if (fromIssue) return fromIssue;
  const ext = (event && event.context && event.context.extension) || {};
  return (ext.project && ext.project.key) || null;
}

function textOfAdf(value) {
  if (isValidAdf(value)) return adfToText(value).trim();
  if (typeof value === 'string') return value.trim();
  return '';
}

async function handleEvent(event, source) {
  const issue = extractIssue(event);
  if (!issue) return { ok: false, reason: 'NO_ISSUE' };

  const projectKey = projectKeyOf(issue, event);
  const issueKey = issue.key;
  if (!projectKey || !issueKey) return { ok: false, reason: 'NO_CONTEXT' };

  const sow = await store.getSow(projectKey);
  if (!sow) return { ok: false, reason: 'NO_SOW', projectKey };

  const fields = issue.fields || {};
  const comment = source === 'comment' ? extractComment(event) : null;
  const commentText = comment ? textOfAdf(comment.body) : '';
  const description = textOfAdf(fields.description);

  const summary = fields.summary || '';
  const request = {
    summary,
    description: [description, commentText].filter(Boolean).join('\n\n').slice(0, 6000),
    requester: fields.reporter ? fields.reporter.displayName : ''
  };

  if (!summary && !request.description) return { ok: false, reason: 'EMPTY' };

  // Skip unchanged input for issue events (comment events are naturally new).
  if (source === 'issue') {
    const previous = await store.getDetection(projectKey, issueKey);
    const hash = service.hashText(`${summary}\n${request.description}`);
    if (previous && previous.inputHash === hash) {
      return { ok: true, skipped: 'unchanged', issueKey };
    }
  }

  const analysis = await service.analyzeAndStore({
    projectKey,
    issueKey,
    request,
    source: `trigger:${source}`,
    persist: true
  });

  if (!analysis.ok) return analysis;

  const config = await store.getConfig(projectKey);
  const actionable = service.isBillableVerdict(analysis.verdict);

  if (actionable && config.autoLabel) {
    try {
      await jira.addLabel(issueKey, config.label || 'scope-creep');
      analysis.labelAdded = true;
    } catch (error) {
      analysis.labelWarning = error.message;
    }
  }

  if (
    config.autoComment &&
    analysis.verdict === 'OUT_OF_SCOPE' &&
    analysis.confidence >= (config.autoCommentThreshold || 0.8)
  ) {
    try {
      const note = [
        `**ScopeGuard AI: possible scope creep**`,
        '',
        `Verdict: **${analysis.verdictLabel}** (confidence ${Math.round(analysis.confidence * 100)}%)`,
        `Change type: ${analysis.changeTypeLabel}`,
        analysis.matchedDeliverable
          ? `Closest SOW item: "${analysis.matchedDeliverable.title}" (${analysis.matchedDeliverable.id})`
          : 'No SOW deliverable matches this request.',
        analysis.estimate
          ? `Estimated extra effort: ${analysis.estimate.hours} h / ${analysis.estimate.cost} ${analysis.estimate.currency}`
          : '',
        '',
        `This is an internal note, not a message to the client. Open the ScopeGuard panel to draft a change request.`
      ]
        .filter(Boolean)
        .join('\n');
      await jira.addComment(issueKey, markdownToAdf(note));
      analysis.commentAdded = true;
    } catch (error) {
      analysis.commentWarning = error.message;
    }
  }

  return analysis;
}

exports.onIssueEvent = async (event) => handleEvent(event, 'issue');
exports.onCommentEvent = async (event) => handleEvent(event, 'comment');
