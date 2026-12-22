import React from 'react';
import { Spinner, Stack, Text, useProductContext } from '@forge/react';
import IssuePanel from './IssuePanel';
import ProjectDashboard from './ProjectDashboard';

/**
 * One bundle serves both the issue panel and the project page (the manifest
 * points both modules at the same resource). The product context tells us which
 * one is being rendered:
 *
 *   { moduleKey, extension: { project: { key }, issue: { key } }, siteUrl, ... }
 */
function contextOf(productContext) {
  if (!productContext) return {};
  return productContext.extension || {};
}

export default function App() {
  const productContext = useProductContext();
  const extension = contextOf(productContext);

  if (!productContext) {
    return (
      <Stack space="space.100">
        <Spinner size="medium" />
        <Text>Loading ScopeGuard…</Text>
      </Stack>
    );
  }

  const projectKey =
    (extension.project && extension.project.key) || productContext.projectKey || '';
  const issueKey = extension.issue && extension.issue.key;
  const moduleKey = productContext.moduleKey || extension.moduleKey || '';
  const isProjectPage = /project-?page/i.test(moduleKey) || (!issueKey && Boolean(extension.project));

  if (isProjectPage) {
    return <ProjectDashboard projectKey={projectKey} />;
  }
  return <IssuePanel projectKey={projectKey} issueKey={issueKey} />;
}
