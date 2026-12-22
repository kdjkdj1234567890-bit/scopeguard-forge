'use strict';

const { asApp, route } = require('@forge/api');
const { adfToText, isValidAdf } = require('./adf');

/**
 * Jira Cloud REST helpers. Everything runs as the app so it also works from
 * product-event triggers where there is no acting user.
 */

function issueUrl(issueKey) {
  return route`/rest/api/3/issue/${issueKey}`;
}

async function getIssue(issueKey) {
  const response = await asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,labels,issuetype,priority,reporter,assignee,project`
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch ${issueKey}: ${response.status}`);
  }
  const body = await response.json();
  return body;
}

function issueToRequest(issue) {
  const fields = (issue && issue.fields) || {};
  const description = isValidAdf(fields.description)
    ? adfToText(fields.description)
    : typeof fields.description === 'string'
      ? fields.description
      : '';
  return {
    summary: fields.summary || '',
    description: description.trim(),
    labels: fields.labels || [],
    issueKey: issue && issue.key,
    requester: fields.reporter ? fields.reporter.displayName : ''
  };
}

async function addComment(issueKey, adfBody) {
  const response = await asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ body: adfBody })
  });
  if (!response.ok) {
    throw new Error(`Failed to comment on ${issueKey}: ${response.status}`);
  }
  return response.json();
}

async function addLabel(issueKey, label) {
  const response = await asApp().requestJira(issueUrl(issueKey), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ update: { labels: [{ add: label }] } })
  });
  if (!response.ok && response.status !== 400) {
    throw new Error(`Failed to label ${issueKey}: ${response.status}`);
  }
  return response.ok;
}

async function removeLabel(issueKey, label) {
  const response = await asApp().requestJira(issueUrl(issueKey), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ update: { labels: [{ remove: label }] } })
  });
  return response.ok;
}

async function getComments(issueKey, maxResults = 20) {
  const response = await asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}/comment?maxResults=${maxResults}&orderBy=-created`
  );
  if (!response.ok) return [];
  const body = await response.json();
  return (body.comments || []).map((comment) => ({
    id: comment.id,
    author: comment.author ? comment.author.displayName : 'Unknown',
    created: comment.created,
    text: adfToText(comment.body).trim()
  }));
}

module.exports = { getIssue, issueToRequest, addComment, addLabel, removeLabel, getComments };
