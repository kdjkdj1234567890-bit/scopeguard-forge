'use strict';

/**
 * Terminal walkthrough of the ScopeGuard engine.
 *
 * Prints the same numbers the app shows, so the demo video script and the
 * submission text stay in sync with the code.
 *
 *   node scripts/demo.js
 *   node scripts/demo.js "Add a native iOS app for our loyalty members"
 */

const { analyzeRequest } = require('../src/lib/engine/analyze');
const { aggregateRisk } = require('../src/lib/engine/risk');
const { clientEmail, changeRequest, crId } = require('../src/lib/engine/documents');
const { formatMoney } = require('../src/lib/engine/estimate');
const { DEMO_SOW, DEMO_REQUESTS } = require('../src/lib/engine/fixtures');

const line = (char = '─') => console.log(char.repeat(78));

function printAnalysis(analysis) {
  console.log(`Verdict      : ${analysis.verdictLabel} (${Math.round(analysis.confidence * 100)}% confidence)`);
  console.log(`Change type  : ${analysis.changeTypeLabel}`);
  if (analysis.matchedDeliverable) {
    console.log(
      `Closest item : ${analysis.matchedDeliverable.id} ${analysis.matchedDeliverable.title} ` +
        `(${Math.round(analysis.matchedDeliverable.coverage * 100)}% coverage)`
    );
  }
  if (analysis.exclusions.length > 0) {
    console.log(`Exclusion    : ${analysis.exclusions[0].id} ${analysis.exclusions[0].text}`);
  }
  if (analysis.estimate) {
    const est = analysis.estimate;
    console.log(
      `Estimate     : ${est.hours} h (${est.lowHours}-${est.highHours}) · ` +
        `${formatMoney(est.cost, est.currency)} at ${formatMoney(est.hourlyRate, est.currency)}/h · ` +
        `${est.scheduleImpactDays} working day(s)`
    );
  }
  console.log(`Action       : ${analysis.recommendedAction}`);
  console.log('Why:');
  for (const reason of analysis.rationale) console.log(`  • ${reason}`);
}

function main() {
  const custom = process.argv[2];

  if (custom) {
    line('═');
    console.log('WHAT-IF CHECK');
    line('═');
    console.log(`Request: ${custom}\n`);
    printAnalysis(analyzeRequest(DEMO_SOW, { summary: custom }, { projectKey: 'ACME' }));
    return;
  }

  line('═');
  console.log('SCOPEGUARD AI — DEMO PROJECT: Acme Retail commerce platform (ACME)');
  line('═');
  console.log(`SOW v${DEMO_SOW.version} · ${DEMO_SOW.deliverables.length} deliverables · ${DEMO_SOW.exclusions.length} exclusions`);

  const now = new Date();
  const detections = DEMO_REQUESTS.map((item) => {
    const analysis = analyzeRequest(DEMO_SOW, item, { projectKey: 'ACME', issueKey: item.key });
    const at = new Date(now.getTime() - item.daysAgo * 24 * 60 * 60 * 1000).toISOString();
    return { ...analysis, issueKey: item.key, decision: item.decision, analyzedAt: at, issueSummary: item.summary };
  });

  const plannedHours = DEMO_SOW.deliverables.reduce((sum, item) => sum + item.estimatedHours, 0);
  const risk = aggregateRisk(detections, {
    plannedHours,
    hourlyRate: DEMO_SOW.rateCard.defaultHourlyRate,
    now
  });

  console.log('\nDETECTIONS');
  line();
  for (const detection of detections) {
    const est = detection.estimate || {};
    console.log(
      `${detection.issueKey.padEnd(9)} ${detection.verdictLabel.padEnd(20)} ` +
        `${String(Math.round(detection.confidence * 100)).padStart(3)}%  ` +
        `${String(est.hours || '-').padStart(3)} h  ${formatMoney(est.cost || 0).padStart(7)}  ` +
        `[${detection.decision}]  ${detection.requestSummary}`
    );
  }

  console.log('\nRISK');
  line();
  console.log(`Index ${risk.riskIndex}/100 — ${risk.band.label}`);
  console.log(`Open: ${risk.totals.open} items · ${risk.totals.openHours} h · ${risk.formatted.openCost} at risk`);
  console.log(
    `Recovered ${risk.formatted.approvedCost} · conceded ${risk.formatted.concessionCost} · declined ${risk.formatted.declinedCost}`
  );
  console.log('Drivers:');
  for (const driver of risk.drivers) {
    console.log(`  • ${driver.label}: ${driver.count} item(s), ${driver.hours} h, ${formatMoney(driver.cost)}`);
  }

  const sample = detections.find((detection) => detection.issueKey === 'ACME-158');
  const sowWithKey = { ...DEMO_SOW };
  const id = crId('ACME', now, 1);
  const email = clientEmail({
    analysis: sample,
    sow: sowWithKey,
    request: DEMO_REQUESTS.find((item) => item.key === 'ACME-158'),
    options: { crId: id, projectName: 'ACME' }
  });
  const cr = changeRequest({
    analysis: sample,
    sow: sowWithKey,
    request: DEMO_REQUESTS.find((item) => item.key === 'ACME-158'),
    options: { crId: id, projectName: 'ACME' }
  });

  console.log('\nCLIENT EMAIL (draft)');
  line();
  console.log(email.plain);
  console.log('\nCHANGE REQUEST (excerpt)');
  line();
  console.log(cr.markdown.split('\n').slice(0, 22).join('\n'));
  console.log('…');
}

main();
