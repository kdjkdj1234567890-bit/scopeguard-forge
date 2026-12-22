import React from 'react';
import {
  Box,
  Button,
  Heading,
  Inline,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  SectionMessage,
  Stack,
  Text,
  TextArea
} from '@forge/react';
import { bandAppearance, decisionLabel, formatMoney, meter, sparkline, verdictAppearance } from './api';

export function VerdictLozenge({ verdict, label }) {
  return <Lozenge appearance={verdictAppearance(verdict)}>{label || verdict}</Lozenge>;
}

export function RiskHeader({ risk }) {
  const trendCounts = (risk.trend || []).map((point) => point.count);
  return (
    <Stack space="space.100">
      <Inline space="space.200" alignBlock="center">
        <Heading size="medium">Scope risk: {risk.band.label}</Heading>
        <Lozenge appearance={bandAppearance(risk.band.key)}>{risk.riskIndex} / 100</Lozenge>
      </Inline>
      <Text>{meter(risk.riskIndex)}</Text>
      <Inline space="space.400" shouldWrap>
        <Text weight="medium">At risk: {risk.formatted.openCost}</Text>
        <Text>{risk.totals.openHours} h open</Text>
        <Text>{risk.totals.open} open change requests</Text>
        <Text>{risk.totals.detections} analysed in {risk.windowDays} days</Text>
      </Inline>
      {trendCounts.length > 0 ? (
        <Text>
          Trend (4-week): {sparkline(trendCounts)}  peak {Math.max(...trendCounts, 0)} / window
        </Text>
      ) : null}
      <Inline space="space.400" shouldWrap>
        <Text>Recovered: {risk.formatted.approvedCost}</Text>
        <Text>Conceded free: {risk.formatted.concessionCost}</Text>
        <Text>Declined: {risk.formatted.declinedCost}</Text>
      </Inline>
    </Stack>
  );
}

export function DriverBars({ drivers = [] }) {
  if (drivers.length === 0) {
    return <Text>No open drivers. Every detected change has been decided.</Text>;
  }
  const max = Math.max(...drivers.map((driver) => driver.cost), 1);
  return (
    <Stack space="space.075">
      {drivers.map((driver) => (
        <Stack space="space.025" key={driver.label}>
          <Inline space="space.100" shouldWrap>
            <Text weight="medium">{driver.label}</Text>
            <Text>
              {driver.count} item(s) · {driver.hours} h · {formatMoney(driver.cost)}
            </Text>
          </Inline>
          <Text>{meter((driver.cost / max) * 100, 24)}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

export function DetectionRow({ detection, onDecide }) {
  const estimate = detection.estimate || {};
  return (
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Text weight="medium">{detection.issueKey}</Text>
        <VerdictLozenge verdict={detection.verdict} label={detection.verdictLabel} />
        <Text>{Math.round((detection.confidence || 0) * 100)}%</Text>
        <Text>{detection.changeTypeLabel}</Text>
        {estimate.hours ? (
          <Text>
            {estimate.hours} h · {formatMoney(estimate.cost, estimate.currency)}
          </Text>
        ) : null}
        <Lozenge appearance={detection.decision === 'open' || !detection.decision ? 'default' : 'success'}>
          {decisionLabel(detection.decision)}
        </Lozenge>
      </Inline>
      <Text>{detection.requestSummary}</Text>
    </Stack>
  );
}

export function DecisionPicker({ decision, onDecide, disabled }) {
  return (
    <Inline space="space.100" shouldWrap>
      <Button
        appearance={decision === 'approved_change' ? 'primary' : 'default'}
        isDisabled={disabled}
        onClick={() => onDecide('approved_change')}
      >
        Approve as billable change
      </Button>
      <Button
        appearance={decision === 'free_concession' ? 'primary' : 'default'}
        isDisabled={disabled}
        onClick={() => onDecide('free_concession')}
      >
        Accept as free concession
      </Button>
      <Button isDisabled={disabled} onClick={() => onDecide('declined')}>
        Declined by client
      </Button>
    </Inline>
  );
}

export function DocsModal({ isOpen, onClose, docs, onPost, posting, notice }) {
  if (!docs) return null;
  return (
    <ModalTransition>
      {isOpen ? (
        <Modal onClose={onClose} width="large">
          <ModalHeader>
            <ModalTitle>Change request {docs.cr.id}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <Stack space="space.200">
              <SectionMessage appearance="information" title="Review before anything leaves the building">
                The email is addressed to your client contact and the change request is formatted for Jira.
                Nothing is sent automatically: copy the text, or post the CR as an internal comment.
              </SectionMessage>
              <Heading size="small">Client email</Heading>
              <TextArea value={docs.email.plain} onChange={() => {}} />
              <Heading size="small">Change request document</Heading>
              <TextArea value={docs.cr.markdown} onChange={() => {}} />
              {notice ? <SectionMessage appearance="success" title={notice} /> : null}
            </Stack>
          </ModalBody>
          <ModalFooter>
            <Inline space="space.100">
              <Button appearance="primary" onClick={onPost} isDisabled={posting}>
                {posting ? 'Posting…' : 'Post CR as Jira comment'}
              </Button>
              <Button onClick={onClose}>Close</Button>
            </Inline>
          </ModalFooter>
        </Modal>
      ) : null}
    </ModalTransition>
  );
}
