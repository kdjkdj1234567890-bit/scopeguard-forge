'use strict';

const { formatMoney } = require('./estimate');

/**
 * Document generation: the two artefacts a delivery lead actually needs when a
 * request turns out to be out of scope.
 *
 *  1. A polite client-facing email that keeps the relationship intact.
 *  2. A formal change request (CR) that can be pasted into Jira or a contract.
 *
 * Both are generated from the same analysis object, so the numbers in the email
 * and in the CR can never drift apart.
 */

function pad(value) {
  return String(value).padStart(2, '0');
}

function crId(projectKey, date = new Date(), sequence = 1) {
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  return `CR-${(projectKey || 'PROJ').toUpperCase()}-${stamp}-${pad(sequence)}`;
}

function bulletList(items) {
  return items.filter(Boolean).map((item) => `- ${item}`).join('\n');
}

function requestBlock(request) {
  const lines = [];
  if (request.issueKey) lines.push(`Jira issue: ${request.issueKey}`);
  if (request.summary) lines.push(`Summary: ${request.summary}`);
  if (request.description) lines.push('', request.description.trim());
  if (request.requester) lines.push('', `Requested by: ${request.requester}`);
  return lines.join('\n');
}

/**
 * Client-facing email. Deliberately non-confrontational: the goal is a signed
 * change order, not a fight about the contract.
 */
function clientEmail({ analysis, sow, request, options = {} }) {
  const est = analysis.estimate || {};
  const money = (value) => formatMoney(value, est.currency);
  const deliverable = analysis.matchedDeliverable;
  const exclusion = (analysis.exclusions || [])[0];
  const projectName = options.projectName || sow.projectKey || 'the project';
  const client = sow.client || 'there';
  const contact = options.contactName || 'there';
  const sender = options.senderName || '[Your name]';
  const subject = `[${projectName}] Change request ${options.crId || ''} — ${analysis.requestSummary}`.replace('  ', ' ');

  const scopeLines = [];
  if (deliverable) {
    scopeLines.push(`Closest SOW item: "${deliverable.title}" (deliverable ${deliverable.id})`);
  }
  if (exclusion) {
    scopeLines.push(`SOW exclusion that applies: "${exclusion.text}"`);
  }
  if (scopeLines.length === 0) {
    scopeLines.push('No SOW deliverable covers this request.');
  }

  const options2 = [
    `1. Approve this change request and we schedule the work; it will be invoiced as an approved change at ${money(est.cost)}.`,
    '2. Defer the request to a later phase so the current fixed price and timeline stay unchanged.',
    '3. Swap it for an item of similar size from the backlog, at no additional cost.'
  ];

  const body = [
    `Hi ${contact},`,
    '',
    `Thanks for the request below — it makes sense, and we can deliver it.`,
    '',
    `When we compared it with the signed statement of work for ${projectName}, this falls outside the agreed scope:`,
    '',
    bulletList(scopeLines),
    '',
    `The additional work is therefore not covered by the fixed price. To keep the schedule and budget predictable, here is the estimated impact:`,
    '',
    bulletList([
      `Effort: ${est.hours} hours (range ${est.lowHours}–${est.highHours} h, ${est.role})`,
      `Cost: ${money(est.cost)} at ${money(est.hourlyRate)}/hour per the SOW rate card`,
      `Schedule impact: about ${est.scheduleImpactDays} working day(s)`
    ]),
    '',
    'Your options:',
    '',
    options2.join('\n'),
    '',
    `If you would like to proceed, reply "approved" to this email and we will book the work and confirm the start date.`,
    '',
    `Happy to jump on a short call if you would like to walk through the estimate.`,
    '',
    `Best regards,`,
    sender
  ].join('\n');

  return {
    subject,
    to: options.clientEmail || `[client contact email]`,
    body,
    plain: `Subject: ${subject}\n\n${body}`
  };
}

/** Formal change request document, Markdown formatted for Jira or a contract. */
function changeRequest({ analysis, sow, request, options = {} }) {
  const est = analysis.estimate || {};
  const id = options.crId || crId(sow.projectKey, new Date());
  const money = (value) => formatMoney(value, est.currency);
  const deliverable = analysis.matchedDeliverable;

  const lines = [
    `# Change Request ${id}`,
    '',
    `**Project:** ${options.projectName || sow.projectKey || 'Project'}  `,
    `**Client:** ${sow.client || '—'}  `,
    `**Date raised:** ${new Date().toISOString().slice(0, 10)}  `,
    `**Status:** Awaiting client approval  `,
    `**Verdict:** ${analysis.verdictLabel} (confidence ${Math.round(analysis.confidence * 100)}%)`,
    '',
    '## 1. Requested change',
    '',
    requestBlock(request) || analysis.requestSummary,
    '',
    '## 2. Scope assessment',
    '',
    bulletList(analysis.rationale),
    '',
    '## 3. Effort and price',
    '',
    bulletList([
      `Change type: ${analysis.changeTypeLabel}`,
      `Estimated effort: ${est.hours} hours (range ${est.lowHours}–${est.highHours} h)`,
      `Role / blended rate: ${est.role} at ${money(est.hourlyRate)}/hour`,
      `Total: ${money(est.cost)} (range ${money(est.costLow)}–${money(est.costHigh)})`,
      `Currency: ${est.currency}`,
      `Schedule impact: ${est.scheduleImpactDays} working day(s)`
    ]),
    '',
    '### Effort breakdown',
    '',
    bulletList((est.breakdown || []).map((row) => `${row.label}: ${row.hours > 0 ? '+' : ''}${row.hours} h`)),
    '',
    '## 4. Assumptions',
    '',
    bulletList(
      (sow.assumptions && sow.assumptions.length > 0
        ? sow.assumptions
        : ['The estimate assumes the current codebase and environments remain available.']
      ).slice(0, 6)
    ),
    '',
    '## 5. Alternatives',
    '',
    bulletList([
      'Defer the request to a later phase (no budget change now).',
      deliverable
        ? `Descope "${deliverable.title}" to free budget for this change.`
        : 'Descope a lower-priority item to free budget for this change.'
    ]),
    '',
    '## 6. Approval',
    '',
    `Approved by: ______________________  Date: ____________`,
    '',
    `Reply "approved" to the accompanying email, or sign below, and the work will be scheduled.`,
    ''
  ];

  const markdown = lines.join('\n');

  return {
    id,
    markdown,
    summary: {
      id,
      verdict: analysis.verdict,
      hours: est.hours,
      cost: est.cost,
      currency: est.currency,
      scheduleImpactDays: est.scheduleImpactDays
    }
  };
}

/* ------------------------------------------------------------------ *
 * Minimal Markdown -> Atlassian Document Format converter.
 * Jira Cloud REST v3 comments require ADF, so the app has to speak it.
 * ------------------------------------------------------------------ */

function inlineNodes(text) {
  const nodes = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/g;
  let lastIndex = 0;
  let match = pattern.exec(text);
  while (match) {
    if (match.index > lastIndex) {
      nodes.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**')) {
      nodes.push({ type: 'text', text: token.slice(2, -2), marks: [{ type: 'strong' }] });
    } else if (token.startsWith('`')) {
      nodes.push({ type: 'text', text: token.slice(1, -1), marks: [{ type: 'code' }] });
    } else {
      nodes.push({ type: 'text', text: token.slice(1, -1), marks: [{ type: 'em' }] });
    }
    lastIndex = match.index + token.length;
    match = pattern.exec(text);
  }
  if (lastIndex < text.length) nodes.push({ type: 'text', text: text.slice(lastIndex) });
  return nodes.filter((node) => node.text !== '');
}

function markdownToAdf(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const content = [];
  let paragraph = [];
  let list = null;
  let code = null;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    content.push({ type: 'paragraph', content: inlineNodes(paragraph.join(' ')) });
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    content.push({
      type: list.type,
      content: list.items.map((item) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: inlineNodes(item) }]
      }))
    });
    list = null;
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');

    if (/^```/.test(line)) {
      if (code === null) {
        flushParagraph();
        flushList();
        code = [];
      } else {
        content.push({ type: 'codeBlock', content: code.length ? [{ type: 'text', text: code.join('\n') }] : [] });
        code = null;
      }
      continue;
    }
    if (code !== null) {
      code.push(line);
      continue;
    }

    if (line.trim() === '') {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = Math.min(heading[1].length, 3);
      content.push({
        type: 'heading',
        attrs: { level },
        content: inlineNodes(heading[2].replace(/\s{2,}$/, ''))
      });
      continue;
    }

    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      flushParagraph();
      if (!list || list.type !== 'bulletList') {
        flushList();
        list = { type: 'bulletList', items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }

    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ordered) {
      flushParagraph();
      if (!list || list.type !== 'orderedList') {
        flushList();
        list = { type: 'orderedList', items: [] };
      }
      list.items.push(ordered[1]);
      continue;
    }

    const rule = /^\s*---+\s*$/.test(line);
    if (rule) {
      flushParagraph();
      flushList();
      content.push({ type: 'rule' });
      continue;
    }

    if (list) flushList();
    paragraph.push(line.trim());
  }

  flushParagraph();
  flushList();
  if (code !== null) {
    content.push({ type: 'codeBlock', content: code.length ? [{ type: 'text', text: code.join('\n') }] : [] });
  }

  if (content.length === 0) {
    content.push({ type: 'paragraph', content: [{ type: 'text', text: ' ' }] });
  }

  return { type: 'doc', version: 1, content };
}

module.exports = { clientEmail, changeRequest, crId, markdownToAdf, inlineNodes };
