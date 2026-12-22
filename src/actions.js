'use strict';

const service = require('./lib/service');
const store = require('./lib/store');
const { aggregateRisk } = require('./lib/engine/risk');
const { formatMoney } = require('./lib/engine/estimate');

/**
 * Rovo actions. These are the same engine calls the UI makes, exposed as tools
 * for a Rovo agent and for the Atlassian MCP server, so a PM can ask in chat
 * "is ACME-142 in scope?" and a Claude/Cursor client can call the same tool.
 */

function payloadOf(payload) {
  const value = payload || {};
  return value.context ? value : { ...value, context: {} };
}

function requireString(value, name) {
  const text = String(value == null ? '' : value).trim();
  if (!text) throw new Error(`${name} is required`);
  return text;
}

function humanAnalysis(analysis) {
  const estimate = analysis.estimate || {};
  const lines = [
    `${analysis.verdictLabel} — confidence ${Math.round((analysis.confidence || 0) * 100)}%`,
    `Change type: ${analysis.changeTypeLabel}`
  ];
  if (analysis.matchedDeliverable) {
    lines.push(
      `Closest SOW item (${analysis.matchedDeliverable.id}): ${analysis.matchedDeliverable.title}`
    );
  }
  if (analysis.exclusions && analysis.exclusions.length > 0) {
    lines.push(`Exclusion hit: ${analysis.exclusions[0].text}`);
  }
  if (estimate.hours) {
    lines.push(
      `Estimated extra effort: ${estimate.hours} h (${estimate.lowHours}-${estimate.highHours} h), ` +
        `${formatMoney(estimate.cost, estimate.currency)} at ${formatMoney(estimate.hourlyRate, estimate.currency)}/h`
    );
    lines.push(`Schedule impact: ${estimate.scheduleImpactDays} working day(s)`);
  }
  lines.push(`Recommended action: ${analysis.recommendedAction}`);
  return lines.join('\n');
}

exports.analyzeScope = async (payload) => {
  const input = payloadOf(payload);
  try {
    const projectKey = requireString(input.projectKey, 'projectKey');
    const requestText = requireString(input.requestText, 'requestText');
    const issueKey = input.issueKey ? String(input.issueKey).trim() : null;

    const analysis = await service.analyzeAndStore({
      projectKey,
      issueKey,
      request: { summary: requestText.slice(0, 200), description: requestText, issueKey },
      source: 'rovo',
      persist: Boolean(issueKey)
    });

    if (!analysis.ok) {
      return { ok: false, error: analysis.message || 'No SOW baseline configured for this project.' };
    }

    return {
      ok: true,
      answer: humanAnalysis(analysis),
      verdict: analysis.verdict,
      verdictLabel: analysis.verdictLabel,
      confidence: analysis.confidence,
      changeType: analysis.changeTypeLabel,
      matchedDeliverable: analysis.matchedDeliverable
        ? { id: analysis.matchedDeliverable.id, title: analysis.matchedDeliverable.title }
        : null,
      exclusions: analysis.exclusions.map((item) => item.text),
      estimate: analysis.estimate
        ? {
            hours: analysis.estimate.hours,
            lowHours: analysis.estimate.lowHours,
            highHours: analysis.estimate.highHours,
            cost: analysis.estimate.cost,
            currency: analysis.estimate.currency,
            hourlyRate: analysis.estimate.hourlyRate,
            scheduleImpactDays: analysis.estimate.scheduleImpactDays
          }
        : null,
      rationale: analysis.rationale,
      recommendedAction: analysis.recommendedAction
    };
  } catch (error) {
    return { ok: false, error: error.message };
  }
};

exports.listScopeRisks = async (payload) => {
  const input = payloadOf(payload);
  try {
    const projectKey = requireString(input.projectKey, 'projectKey');
    const dashboard = await service.buildDashboard(projectKey);
    if (!dashboard.ok) {
      return { ok: false, error: `No SOW baseline configured for ${projectKey}.` };
    }
    const { risk } = dashboard;
    const topOpen = dashboard.detections
      .filter((d) => !d.decision || d.decision === 'open')
      .filter((d) => d.verdict !== 'IN_SCOPE' && d.verdict !== 'UNCLEAR')
      .slice(0, 5)
      .map((d) => ({
        issueKey: d.issueKey,
        verdict: d.verdictLabel,
        hours: d.estimate ? d.estimate.hours : null,
        cost: d.estimate ? d.estimate.cost : null
      }));

    const answer = [
      `Scope risk for ${projectKey}: ${risk.band.label} (index ${risk.riskIndex}/100)`,
      `${risk.totals.open} open change requests, ${risk.totals.openHours} h and ${risk.formatted.openCost} at risk`,
      `Recovered as approved changes: ${risk.formatted.approvedCost}; conceded free: ${risk.formatted.concessionCost}`,
      risk.drivers.length ? `Top driver: ${risk.drivers[0].label} (${risk.drivers[0].count} items)` : '',
      `Window: last ${risk.windowDays} days`
    ]
      .filter(Boolean)
      .join('\n');

    return {
      ok: true,
      answer,
      riskIndex: risk.riskIndex,
      band: risk.band.label,
      totals: risk.totals,
      drivers: risk.drivers,
      topOpen
    };
  } catch (error) {
    return { ok: false, error: error.message };
  }
};

exports.draftChangeRequest = async (payload) => {
  const input = payloadOf(payload);
  try {
    const projectKey = requireString(input.projectKey, 'projectKey');
    const requestText = requireString(input.requestText, 'requestText');
    const issueKey = input.issueKey ? String(input.issueKey).trim() : null;

    const result = await service.generateDocuments({
      projectKey,
      issueKey,
      request: { summary: requestText.slice(0, 200), description: requestText, issueKey }
    });

    return {
      ok: true,
      answer:
        `Drafted ${result.cr.id}: ${result.analysis.estimate.hours} h / ` +
        `${formatMoney(result.analysis.estimate.cost, result.analysis.estimate.currency)}. ` +
        `The email and the CR are in the payload for review.`,
      changeRequest: result.cr,
      email: result.email,
      estimate: result.analysis.estimate
        ? {
            hours: result.analysis.estimate.hours,
            cost: result.analysis.estimate.cost,
            currency: result.analysis.estimate.currency
          }
        : null
    };
  } catch (error) {
    return { ok: false, error: error.message };
  }
};

exports.recordDecision = async (payload) => {
  const input = payloadOf(payload);
  try {
    const projectKey = requireString(input.projectKey, 'projectKey');
    const issueKey = requireString(input.issueKey, 'issueKey');
    const decision = requireString(input.decision, 'decision');
    const record = await store.setDecision(projectKey, issueKey, decision, input.note);
    const dashboard = await service.buildDashboard(projectKey);
    return {
      ok: true,
      answer: `${issueKey} recorded as ${decision}. Open exposure is now ${
        dashboard.ok ? dashboard.risk.formatted.openCost : 'n/a'
      }.`,
      detection: { issueKey: record.issueKey, decision: record.decision, decidedAt: record.decidedAt }
    };
  } catch (error) {
    return { ok: false, error: error.message };
  }
};
