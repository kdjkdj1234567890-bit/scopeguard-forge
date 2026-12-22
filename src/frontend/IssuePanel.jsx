import React, { useEffect, useState } from 'react';
import {
  Button,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  TextArea
} from '@forge/react';
import { call, decisionLabel, formatMoney, percent } from './api';
import { DecisionPicker, DocsModal, VerdictLozenge } from './components';

export default function IssuePanel({ projectKey, issueKey }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasSow, setHasSow] = useState(true);
  const [analysis, setAnalysis] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [whatIf, setWhatIf] = useState('');
  const [whatIfResult, setWhatIfResult] = useState(null);
  const [docs, setDocs] = useState(null);
  const [docsOpen, setDocsOpen] = useState(false);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await call('getPanelData', { projectKey, issueKey });
      if (cancelled) return;
      if (!result.ok) {
        setError(result.error);
      } else {
        setHasSow(result.hasSow);
        setAnalysis(result.detection || null);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [projectKey, issueKey]);

  async function runAnalysis() {
    setBusy(true);
    setNotice(null);
    const result = await call('analyzeIssue', { projectKey, issueKey, useComments: true });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.reason === 'NO_SOW') {
      setHasSow(false);
      setError(null);
      return;
    }
    setAnalysis(result);
    setError(null);
  }

  async function loadDemo() {
    setBusy(true);
    const result = await call('loadDemo', { projectKey });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setHasSow(true);
    setNotice(`Demo SOW and ${result.seeded} sample change requests loaded for ${projectKey}.`);
    await runAnalysis();
  }

  async function decide(decision) {
    setBusy(true);
    const result = await call('setDecision', { projectKey, issueKey, decision });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setAnalysis(result.detection);
    setNotice(`Recorded: ${decisionLabel(decision)}.`);
  }

  async function checkWhatIf() {
    if (whatIf.trim().length < 5) {
      setError('Describe the request in a few words first.');
      return;
    }
    setBusy(true);
    const result = await call('analyzeText', { projectKey, text: whatIf });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setWhatIfResult(result);
  }

  async function openDocs() {
    setBusy(true);
    const result = await call('generateDocs', { projectKey, issueKey });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDocs(result);
    setDocsOpen(true);
  }

  async function postCr() {
    if (!docs) return;
    setPosting(true);
    const result = await call('postCrComment', { projectKey, issueKey, markdown: docs.cr.markdown });
    setPosting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(result.warning || 'Change request posted as a Jira comment and the issue labelled.');
    setDocsOpen(false);
  }

  if (loading) {
    return (
      <Stack space="space.100">
        <Spinner size="medium" />
        <Text>Checking this issue against the statement of work…</Text>
      </Stack>
    );
  }

  if (!hasSow) {
    return (
      <Stack space="space.150">
        <SectionMessage appearance="warning" title="No SOW baseline for this project yet">
          ScopeGuard compares Jira work against the signed scope of work. Add it once on the project page,
          or load the demo project to try the app with realistic data.
        </SectionMessage>
        <Inline space="space.100">
          <Button appearance="primary" onClick={loadDemo} isDisabled={busy}>
            Load demo SOW + 14 requests
          </Button>
        </Inline>
      </Stack>
    );
  }

  const estimate = analysis && analysis.estimate;

  return (
    <Stack space="space.200">
      {error ? (
        <SectionMessage appearance="error" title="ScopeGuard could not finish">
          {error}
        </SectionMessage>
      ) : null}
      {notice ? <SectionMessage appearance="success" title={notice} /> : null}

      <Stack space="space.100">
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Heading size="small">Scope check</Heading>
          {analysis ? (
            <VerdictLozenge verdict={analysis.verdict} label={analysis.verdictLabel} />
          ) : (
            <Lozenge appearance="default">Not analysed yet</Lozenge>
          )}
          {analysis ? <Text>{percent(analysis.confidence)} confidence</Text> : null}
        </Inline>
        {analysis ? (
          <Text>
            {analysis.changeTypeLabel} · recommended action: {analysis.recommendedAction.replace(/_/g, ' ')}
          </Text>
        ) : (
          <Text>Run the check to compare this issue with the SOW.</Text>
        )}
        <Inline space="space.100" shouldWrap>
          <Button appearance="primary" onClick={runAnalysis} isDisabled={busy}>
            {busy ? 'Working…' : analysis ? 'Re-analyse issue' : 'Analyse this issue'}
          </Button>
          {analysis && analysis.verdict !== 'IN_SCOPE' ? (
            <Button onClick={openDocs} isDisabled={busy}>
              Draft client email + CR
            </Button>
          ) : null}
        </Inline>
      </Stack>

      {analysis && estimate ? (
        <Stack space="space.100">
          <Heading size="small">Estimated additional effort</Heading>
          <Inline space="space.300" shouldWrap>
            <Text weight="medium">{estimate.hours} h</Text>
            <Text>
              range {estimate.lowHours}–{estimate.highHours} h
            </Text>
            <Text>
              {formatMoney(estimate.cost, estimate.currency)} at {formatMoney(estimate.hourlyRate, estimate.currency)}/h
            </Text>
            <Text>{estimate.scheduleImpactDays} working day(s)</Text>
          </Inline>
          <Text>
            {estimate.role} · {analysis.verdict === 'IN_SCOPE' ? 'included in the agreed effort' : 'outside the fixed price'}
          </Text>
        </Stack>
      ) : null}

      {analysis && analysis.rationale && analysis.rationale.length > 0 ? (
        <Stack space="space.050">
          <Heading size="small">Why</Heading>
          {analysis.rationale.map((line) => (
            <Text key={line}>• {line}</Text>
          ))}
          {analysis.matchedDeliverable ? (
            <Text>
              Matched SOW item {analysis.matchedDeliverable.id}: {analysis.matchedDeliverable.title} (
              {percent(analysis.matchedDeliverable.coverage)} coverage)
            </Text>
          ) : null}
          {analysis.exclusions && analysis.exclusions.length > 0 ? (
            <Text>Exclusion {analysis.exclusions[0].id}: {analysis.exclusions[0].text}</Text>
          ) : null}
        </Stack>
      ) : null}

      {analysis ? (
        <Stack space="space.100">
          <Heading size="small">Decision</Heading>
          <Text>Current: {decisionLabel(analysis.decision)}</Text>
          <DecisionPicker decision={analysis.decision} onDecide={decide} disabled={busy} />
        </Stack>
      ) : null}

      <Stack space="space.100">
        <Heading size="small">Check a request before it reaches the backlog</Heading>
        <TextArea
          placeholder="Paste a client message or a new requirement…"
          value={whatIf}
          onChange={(event) => setWhatIf(event && event.target ? event.target.value : event)}
        />
        <Inline space="space.100">
          <Button onClick={checkWhatIf} isDisabled={busy}>
            Check scope
          </Button>
        </Inline>
        {whatIfResult ? (
          <Stack space="space.050">
            <Inline space="space.100" alignBlock="center">
              <VerdictLozenge verdict={whatIfResult.verdict} label={whatIfResult.verdictLabel} />
              <Text>{percent(whatIfResult.confidence)} confidence</Text>
              {whatIfResult.estimate ? (
                <Text>
                  {whatIfResult.estimate.hours} h ·{' '}
                  {formatMoney(whatIfResult.estimate.cost, whatIfResult.estimate.currency)}
                </Text>
              ) : null}
            </Inline>
            <Text>{whatIfResult.requestSummary}</Text>
          </Stack>
        ) : null}
      </Stack>

      <DocsModal
        isOpen={docsOpen}
        onClose={() => setDocsOpen(false)}
        docs={docs}
        onPost={postCr}
        posting={posting}
        notice={notice}
      />
    </Stack>
  );
}
