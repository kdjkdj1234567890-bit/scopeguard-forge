import React, { useEffect, useState } from 'react';
import {
  Button,
  Checkbox,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  TextArea
} from '@forge/react';
import { call, decisionLabel, formatMoney, percent, timeAgo } from './api';
import { DetectionRow, DriverBars, RiskHeader, VerdictLozenge } from './components';

const SOW_PLACEHOLDER = `Client: Acme Retail Group
Currency: USD
Rate: $85/hour

Deliverables
- Storefront redesign (est. 160h, revisions: 2)
- Checkout flow with Stripe payments (est. 120h, revisions: 2)
- Reporting module: 4 standard sales reports (est. 80h)

Out of scope
- Native mobile apps for iOS or Android
- ERP integration (SAP, NetSuite)
- GDPR / SOC 2 certification

Support
- 30 days of warranty support after go-live`;

export default function ProjectDashboard({ projectKey }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [sowText, setSowText] = useState('');
  const [preview, setPreview] = useState(null);
  const [editing, setEditing] = useState(false);

  async function load() {
    const result = await call('getDashboard', { projectKey });
    if (!result.ok) {
      setError(result.error);
    } else {
      setData(result);
      setEditing(!result.hasSow);
      setError(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectKey]);

  async function parseSow() {
    setBusy(true);
    const result = await call('previewSow', { projectKey, text: sowText });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      setPreview(null);
      return;
    }
    setPreview(result);
    setError(null);
  }

  async function saveSow() {
    setBusy(true);
    const result = await call('saveSow', { projectKey, text: sowText });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(`SOW saved: ${result.summary.deliverables} deliverables, ${result.summary.exclusions} exclusions.`);
    setPreview(null);
    setEditing(false);
    await load();
  }

  async function loadDemo() {
    setBusy(true);
    const result = await call('loadDemo', { projectKey });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(`Demo project loaded: 1 SOW and ${result.seeded} analysed change requests.`);
    setEditing(false);
    await load();
  }

  async function toggleConfig(key, value) {
    setBusy(true);
    const result = await call('updateConfig', { projectKey, config: { [key]: value } });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await load();
  }

  if (loading) {
    return (
      <Stack space="space.100">
        <Spinner size="medium" />
        <Text>Loading the scope baseline for {projectKey}…</Text>
      </Stack>
    );
  }

  return (
    <Stack space="space.300">
      <Inline space="space.200" alignBlock="center" shouldWrap>
        <Heading size="large">ScopeGuard AI · {projectKey}</Heading>
        <Button onClick={load} isDisabled={busy}>
          Refresh
        </Button>
        {data && data.hasSow ? (
          <Button onClick={() => setEditing(!editing)} isDisabled={busy}>
            {editing ? 'Hide SOW editor' : 'Update SOW'}
          </Button>
        ) : null}
      </Inline>

      {error ? (
        <SectionMessage appearance="error" title="ScopeGuard could not finish">
          {error}
        </SectionMessage>
      ) : null}
      {notice ? <SectionMessage appearance="success" title={notice} /> : null}

      {!data || !data.hasSow || editing ? (
        <Stack space="space.150">
          <SectionMessage
            appearance={data && data.hasSow ? 'information' : 'warning'}
            title={data && data.hasSow ? 'Replace the SOW baseline' : 'Add the statement of work to start guarding the project'}
          >
            Paste the scope section of the signed SOW. One line per deliverable, an "Out of scope" list, and the
            hourly rate are enough: ScopeGuard turns them into a machine-checkable baseline. Nothing leaves Jira.
          </SectionMessage>
          <TextArea
            placeholder={SOW_PLACEHOLDER}
            value={sowText}
            onChange={(event) => setSowText(event && event.target ? event.target.value : event)}
          />
          <Inline space="space.100" shouldWrap>
            <Button appearance="primary" onClick={parseSow} isDisabled={busy}>
              Preview parsed SOW
            </Button>
            <Button onClick={saveSow} isDisabled={busy || sowText.trim().length < 20}>
              Save as baseline
            </Button>
            <Button onClick={loadDemo} isDisabled={busy}>
              Load demo project (1 click)
            </Button>
          </Inline>

          {preview ? (
            <Stack space="space.075">
              <Heading size="small">Parsed preview</Heading>
              <Text>
                Client: {preview.summary.client} · {preview.summary.deliverables} deliverables ·{' '}
                {preview.summary.exclusions} exclusions · {preview.summary.totalPlannedHours} planned hours ·{' '}
                {formatMoney(preview.summary.hourlyRate, preview.summary.currency)}/h
              </Text>
              {preview.sow.deliverables.map((deliverable) => (
                <Text key={deliverable.id}>
                  {deliverable.id} · {deliverable.title} ({deliverable.estimatedHours || '?'} h, revisions{' '}
                  {deliverable.includedRevisions})
                </Text>
              ))}
              {preview.sow.exclusions.map((exclusion) => (
                <Text key={exclusion.id}>{exclusion.id} · {exclusion.text}</Text>
              ))}
            </Stack>
          ) : null}
        </Stack>
      ) : null}

      {data && data.hasSow ? (
        <Stack space="space.300">
          <RiskHeader risk={data.risk} />

          <Stack space="space.100">
            <Heading size="small">Where the risk comes from</Heading>
            <DriverBars drivers={data.risk.drivers} />
          </Stack>

          <Inline space="space.300" shouldWrap>
            <Text weight="medium">Baseline: {data.sow.client}</Text>
            <Text>
              {data.sow.deliverables} deliverables · {data.sow.exclusions} exclusions ·{' '}
              {data.sow.totalPlannedHours} planned hours
            </Text>
            <Text>v{data.sow.version} · updated {timeAgo(data.sow.updatedAt)}</Text>
          </Inline>

          <Stack space="space.100">
            <Heading size="small">Detections ({data.detections.length})</Heading>
            {data.detections.length === 0 ? (
              <Text>No issues analysed yet. Open any issue and press "Analyse this issue", or create one: the trigger checks every new issue automatically.</Text>
            ) : (
              <Stack space="space.100">
                {data.detections.map((detection) => (
                  <DetectionRow key={detection.issueKey} detection={detection} />
                ))}
              </Stack>
            )}
          </Stack>

          <Stack space="space.100">
            <Heading size="small">Automation</Heading>
            <Checkbox
              label="Label out-of-scope issues with scope-creep"
              isChecked={Boolean(data.config.autoLabel)}
              onChange={(event) => toggleConfig('autoLabel', event && event.target ? event.target.checked : event)}
            />
            <Checkbox
              label="Post an internal note when an issue is clearly out of scope (confidence ≥ 80%)"
              isChecked={Boolean(data.config.autoComment)}
              onChange={(event) => toggleConfig('autoComment', event && event.target ? event.target.checked : event)}
            />
            <Text>
              Every new or edited Jira issue and every new comment is compared with the SOW by the app trigger.
              Notes are internal only: the client-facing email is never sent by ScopeGuard.
            </Text>
          </Stack>
        </Stack>
      ) : null}
    </Stack>
  );
}
