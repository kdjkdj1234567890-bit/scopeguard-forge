'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const forgeApi = require('@forge/api');

test('@forge/api exposes the v8 entry points jira.js relies on', () => {
  assert.equal(typeof forgeApi.asApp, 'function');
  assert.equal(typeof forgeApi.route, 'function');
});

test('jira.js uses the asApp export instead of a removed api namespace', () => {
  const source = fs.readFileSync(require.resolve('../src/lib/jira'), 'utf8');
  assert.doesNotMatch(source, /\bapi\.asApp\b/);
  assert.match(source, /const\s*\{\s*asApp\s*,\s*route\s*\}\s*=\s*require\('@forge\/api'\)/);
  const jira = require('../src/lib/jira');
  for (const name of ['getIssue', 'issueToRequest', 'addComment', 'addLabel', 'removeLabel', 'getComments']) {
    assert.equal(typeof jira[name], 'function', `${name} should be exported`);
  }
});
