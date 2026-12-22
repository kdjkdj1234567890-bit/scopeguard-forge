'use strict';

const { tokenize, tokenSet, buildIdf, coverage, phraseOverlap, jaccard, titleCaseSummary } = require('./text');
const { normalizeSow } = require('./sow');
const { classify } = require('./classify');
const { estimateEffort } = require('./estimate');

/**
 * ScopeGuard detection engine.
 *
 * Input: a normalized SOW and one request (issue summary/description, a comment,
 * or free text). Output: an explainable verdict with a confidence, the SOW line
 * item it matched, the exclusion clause it violated (if any), the change type,
 * and an effort/price estimate.
 */

const VERDICTS = {
  IN_SCOPE: 'IN_SCOPE',
  LIKELY_OUT_OF_SCOPE: 'LIKELY_OUT_OF_SCOPE',
  OUT_OF_SCOPE: 'OUT_OF_SCOPE',
  UNCLEAR: 'UNCLEAR'
};

const VERDICT_LABELS = {
  IN_SCOPE: 'In scope',
  LIKELY_OUT_OF_SCOPE: 'Likely out of scope',
  OUT_OF_SCOPE: 'Out of scope',
  UNCLEAR: 'Needs clarification'
};

function buildIndex(sow) {
  const docs = sow.deliverables.map((d) => `${d.title} ${d.description} ${(d.keywords || []).join(' ')}`);
  const exclusionDocs = sow.exclusions.map((x) => `${x.text} ${(x.keywords || []).join(' ')}`);
  const idf = buildIdf([...docs, ...exclusionDocs, `${sow.client || ''} ${sow.assumptions.join(' ')}`]);
  return {
    idf,
    deliverableTokens: docs.map((doc) => tokenSet(doc)),
    exclusionTokens: exclusionDocs.map((doc) => tokenSet(doc))
  };
}

function scoreDeliverables(sow, index, requestTokens, text) {
  return sow.deliverables
    .map((deliverable, i) => {
      const docTokens = index.deliverableTokens[i];
      const result = coverage(requestTokens, docTokens, index.idf);
      const phrase = phraseOverlap(`${deliverable.title} ${deliverable.description}`, text);
      const keywordHits = (deliverable.keywords || []).filter((kw) => requestTokens.has(tokenize(kw)[0]))
        .filter(Boolean);
      const keywordBonus = Math.min(0.12, keywordHits.length * 0.03);
      const score = Math.min(1, result.score * 0.85 + phrase.ratio * 0.25 + keywordBonus);
      return {
        id: deliverable.id,
        title: deliverable.title,
        score: Math.round(score * 1000) / 1000,
        coverage: Math.round(result.score * 1000) / 1000,
        matched: result.matched.slice(0, 8),
        keywordHits: keywordHits.slice(0, 6),
        jaccard: Math.round(jaccard(requestTokens, docTokens) * 1000) / 1000,
        estimatedHours: deliverable.estimatedHours,
        includedRevisions: deliverable.includedRevisions,
        revisionsUsed: deliverable.revisionsUsed
      };
    })
    .sort((a, b) => b.score - a.score);
}

function scoreExclusions(sow, index, requestTokens) {
  // Some concepts are too generic to prove an exclusion on their own: a request
  // about "content migration" must not trip the "no copywriting" clause.
  const GENERIC = new Set([
    'content', 'support', 'training', 'design', 'data', 'integration', 'reporting',
    'performance', 'security', 'admin', 'auth', 'search', 'notification', 'checkout', 'crm', 'ai'
  ]);

  return sow.exclusions
    .map((exclusion, i) => {
      const docTokens = index.exclusionTokens[i];
      const result = coverage(requestTokens, docTokens, index.idf);
      const keywordTokens = new Set((exclusion.keywords || []).flatMap((kw) => tokenize(kw)));
      const hits = [...keywordTokens].filter((token) => requestTokens.has(token) && !GENERIC.has(token));
      const strength = keywordTokens.size === 0 ? 0 : hits.length / keywordTokens.size;
      const docCoverage = Math.min(1, result.score * 2);
      const score = Math.round(Math.min(1, strength * 0.6 + docCoverage * 0.4) * 1000) / 1000;
      return {
        id: exclusion.id,
        text: exclusion.text,
        score,
        matched: [...new Set([...hits, ...result.matched])].slice(0, 6),
        strong: hits.length > 0 && score >= 0.35
      };
    })
    .filter((item) => item.strong || item.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function analyzeRequest(sowInput, request, options = {}) {
  const sow = normalizeSow(sowInput || {});
  const summary = String(request.summary || '').trim();
  const description = String(request.description || '').trim();
  const text = `${summary} ${description}`.trim();
  const requestTokens = tokenize(text);

  if (sow.deliverables.length === 0) {
    return {
      ok: false,
      verdict: VERDICTS.UNCLEAR,
      verdictLabel: VERDICT_LABELS.UNCLEAR,
      confidence: 0,
      score: 0,
      changeType: 'unknown',
      changeTypeLabel: 'Unclassified request',
      requestSummary: titleCaseSummary(summary || description),
      rationale: ['No SOW baseline is configured for this project yet.'],
      recommendedAction: 'configure_sow',
      estimate: null,
      evidence: { deliverables: [], exclusions: [], changeSignals: [] },
      analyzedAt: new Date().toISOString()
    };
  }

  const index = buildIndex(sow);
  const ranked = scoreDeliverables(sow, index, new Set(requestTokens), text);
  const best = ranked[0] || null;
  const exclusions = scoreExclusions(sow, index, new Set(requestTokens));
  const change = classify(text);
  const estimate = estimateEffort({
    changeType: change.type,
    text,
    rateCard: sow.rateCard,
    comparableHours: best ? best.estimatedHours : 0
  });

  const rationale = [];
  let verdict;
  let confidence;

  const exclusionStrong = exclusions.some((x) => x.strong || x.score >= 0.55);
  const bestScore = best ? best.score : 0;
  const tooShort = requestTokens.length < 4 && exclusions.length === 0;

  const revisionLeft = best && best.includedRevisions > (best.revisionsUsed || 0);
  const revisionRequest = change.type === 'extra_revision' && revisionLeft;
  const warrantySupport = change.type === 'support' && sow.support.included && sow.support.warrantyDays > 0;

  const extensionMatch = text.match(
    /\b(additional|extra|more|another|beyond|plus|second|third|also need|as well as)\b/i
  );
  const extensionCue = extensionMatch ? extensionMatch[1].toLowerCase() : null;
  const quantityCount = Object.keys(estimate.quantities || {}).length > 0;

  if (tooShort) {
    verdict = VERDICTS.UNCLEAR;
    confidence = 0.35;
    rationale.push('The request is too short to compare against the SOW. Ask for the concrete deliverable and acceptance criteria.');
  } else if (revisionRequest && bestScore >= 0.2) {
    verdict = VERDICTS.IN_SCOPE;
    confidence = clamp(0.6 + bestScore * 0.25, 0.6, 0.9);
    rationale.push(
      `Revision ${Math.min(best.revisionsUsed + 1, best.includedRevisions)} of ${best.includedRevisions} is included in "${best.title}".`
    );
  } else if (warrantySupport) {
    verdict = VERDICTS.IN_SCOPE;
    confidence = 0.75;
    rationale.push(`Defect work is covered by the ${sow.support.warrantyDays}-day warranty in the SOW.`);
  } else if (exclusionStrong && bestScore < 0.5) {
    verdict = VERDICTS.OUT_OF_SCOPE;
    confidence = clamp(0.82 + exclusions[0].score * 0.12, 0.82, 0.96);
    rationale.push(`The request hits an explicit exclusion: "${exclusions[0].text}".`);
  } else if (exclusionStrong) {
    verdict = VERDICTS.LIKELY_OUT_OF_SCOPE;
    confidence = 0.7;
    rationale.push(`Part of the request touches "${best.title}", but it also hits an exclusion: "${exclusions[0].text}".`);
  } else if (extensionCue && (quantityCount || change.type !== 'support') && bestScore >= 0.35) {
    verdict = VERDICTS.LIKELY_OUT_OF_SCOPE;
    confidence = clamp(0.6 + bestScore * 0.2, 0.6, 0.85);
    rationale.push(
      `The request extends "${best.title}" beyond the agreed scope ("${extensionCue}"), so the added items are new work.`
    );
  } else if (bestScore >= 0.6) {
    verdict = VERDICTS.IN_SCOPE;
    confidence = clamp(0.55 + bestScore * 0.4, 0.6, 0.95);
    rationale.push(`The request is covered by "${best.title}" (coverage ${Math.round(best.coverage * 100)}%).`);
  } else if (bestScore >= 0.35) {
    verdict = VERDICTS.LIKELY_OUT_OF_SCOPE;
    confidence = clamp(0.5 + (1 - bestScore) * 0.3, 0.5, 0.78);
    rationale.push(
      `Only partial overlap with "${best ? best.title : 'any deliverable'}" (coverage ${Math.round((best ? best.coverage : 0) * 100)}%), so the rest is new work.`
    );
  } else {
    verdict = VERDICTS.OUT_OF_SCOPE;
    confidence = clamp(0.7 + (0.35 - bestScore), 0.7, 0.92);
    rationale.push('No deliverable in the SOW covers this request.');
  }

  if (change.type !== 'unknown') {
    rationale.push(`Detected change type: ${change.label.toLowerCase()}.`);
  }
  if (change.type === 'extra_revision' && best && !revisionLeft) {
    rationale.push(`All ${best.includedRevisions} revision rounds of "${best.title}" are already used.`);
  }
  if (estimate.quantities && Object.keys(estimate.quantities).length > 0) {
    const counted = Object.entries(estimate.quantities).map(([unit, count]) => `${count} ${unit}`).join(', ');
    rationale.push(`The request counts out effort: ${counted}.`);
  }

  const recommendedAction = verdict === VERDICTS.IN_SCOPE
    ? 'proceed'
    : verdict === VERDICTS.UNCLEAR
      ? 'clarify'
      : 'raise_change_request';

  return {
    ok: true,
    verdict,
    verdictLabel: VERDICT_LABELS[verdict],
    confidence: Math.round(confidence * 100) / 100,
    score: Math.round(Math.max(bestScore, exclusions[0] ? exclusions[0].score : 0) * 100) / 100,
    billable: verdict !== VERDICTS.IN_SCOPE,
    changeType: change.type,
    changeTypeLabel: change.label,
    changeSignals: change.signals.map((s) => s.label),
    requestSummary: titleCaseSummary(summary || description),
    rationale,
    recommendedAction,
    matchedDeliverable: best,
    alternatives: ranked.slice(1, 3),
    exclusions,
    estimate,
    evidence: {
      deliverables: ranked.slice(0, 3),
      exclusions,
      changeSignals: change.signals.map((s) => s.label)
    },
    sowVersion: sow.version,
    projectKey: options.projectKey || sow.projectKey || null,
    issueKey: options.issueKey || null,
    analyzedAt: new Date().toISOString()
  };
}

module.exports = { analyzeRequest, VERDICTS, VERDICT_LABELS, buildIndex };
