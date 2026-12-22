'use strict';

/**
 * Static guards for the Forge package.
 *
 * `forge deploy` refuses a manifest with a dangling reference (a module pointing
 * at a function that does not exist, an action listed under rovo:mcp but never
 * declared, a resource path that is missing). These tests catch exactly those
 * mistakes offline, before the CLI ever needs a login.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const ROOT = path.resolve(__dirname, '..');
const manifest = yaml.load(fs.readFileSync(path.join(ROOT, 'manifest.yml'), 'utf8'));

function exists(relative) {
  return fs.existsSync(path.join(ROOT, relative));
}

test('manifest has the three required top-level keys', () => {
  assert.ok(manifest.app && manifest.modules && manifest.permissions);
  assert.equal(manifest.modules.constructor, Object);
});

test('app id looks like a Forge ari and runtime is supported', () => {
  assert.match(manifest.app.id, /^ari:cloud:ecosystem::app\/[0-9a-f-]{36}$/);
  assert.ok(['nodejs24.x', 'nodejs22.x', 'nodejs20.x'].includes(manifest.app.runtime.name));
  assert.ok(manifest.app.runtime.memoryMB >= 128 && manifest.app.runtime.memoryMB <= 1024);
  assert.ok(['arm64', 'x86_64'].includes(manifest.app.runtime.architecture));
});

test('every declared function handler points at a real export', () => {
  const functions = manifest.modules.function || [];
  assert.ok(functions.length >= 5);
  for (const fn of functions) {
    const [file, exportName] = String(fn.handler).split('.');
    const source = `${file}.js`;
    assert.ok(exists(`src/${source}`), `missing src/${source} for ${fn.key}`);
    const code = fs.readFileSync(path.join(ROOT, 'src', source), 'utf8');
    assert.ok(
      code.includes(`exports.${exportName}`),
      `src/${source} does not export ${exportName} (needed by ${fn.key})`
    );
  }
});

test('every module reference resolves to a declared function', () => {
  const fnKeys = new Set((manifest.modules.function || []).map((fn) => fn.key));
  for (const panel of manifest.modules['jira:issuePanel'] || []) {
    assert.ok(fnKeys.has(panel.resolver.function), `issue panel resolver ${panel.resolver.function}`);
    assert.equal(panel.render, 'native');
    assert.ok(panel.resource);
  }
  for (const page of manifest.modules['jira:projectPage'] || []) {
    assert.ok(fnKeys.has(page.resolver.function), `project page resolver ${page.resolver.function}`);
    assert.equal(page.render, 'native');
  }
  for (const trigger of manifest.modules.trigger || []) {
    assert.ok(fnKeys.has(trigger.function), `trigger function ${trigger.function}`);
    assert.ok(trigger.events.length > 0);
  }
  for (const action of manifest.modules.action || []) {
    assert.ok(fnKeys.has(action.function), `action function ${action.function}`);
  }
});

test('resources exist and are referenced by a module', () => {
  const resources = manifest.resources || [];
  const keys = resources.map((resource) => resource.key);
  assert.ok(keys.includes('main'));
  assert.ok(keys.includes('static'));
  for (const resource of resources) {
    assert.ok(exists(resource.path), `missing resource path ${resource.path}`);
    assert.ok(resource.key.length <= 23, 'resource keys max 23 chars');
  }
  assert.ok(exists('src/frontend/index.jsx'));
});

test('rovo:mcp exposes only declared actions', () => {
  const actionKeys = new Set((manifest.modules.action || []).map((action) => action.key));
  const mcp = (manifest.modules['rovo:mcp'] || [])[0];
  assert.ok(mcp, 'rovo:mcp module missing');
  assert.ok(mcp.tools.length > 0 && mcp.tools.length <= 50);
  for (const tool of mcp.tools) {
    assert.ok(actionKeys.has(tool), `${tool} is not a declared action`);
    assert.ok(tool.length < 64);
  }
});

test('rovo:mcp actions have complete inputs and verbs', () => {
  const tools = new Set((manifest.modules['rovo:mcp'] || [])[0].tools);
  for (const action of manifest.modules.action || []) {
    if (!tools.has(action.key)) continue;
    assert.ok(['GET', 'CREATE', 'UPDATE', 'DELETE', 'TRIGGER'].includes(action.actionVerb));
    assert.ok(action.description && action.description.length > 20);
    for (const [name, input] of Object.entries(action.inputs || {})) {
      assert.ok(input.title, `${action.key}.${name} title`);
      assert.ok(['string', 'integer', 'number', 'boolean'].includes(input.type), `${action.key}.${name} type`);
      assert.equal(typeof input.required, 'boolean');
      assert.ok(input.description, `${action.key}.${name} description`);
    }
  }
});

test('rovo:skill dependency is declared and the skill directory is valid', () => {
  const skills = manifest.modules['rovo:skill'] || [];
  assert.equal(skills.length, 1);
  const skill = skills[0];
  const actionKeys = new Set((manifest.modules.action || []).map((action) => action.key));
  for (const tool of (skill.dependencies && skill.dependencies.tools) || []) {
    assert.ok(actionKeys.has(tool), `${tool} skill dependency is not an action`);
  }

  const dir = skill.source.dir;
  assert.ok(exists(`${dir}/SKILL.md`), 'SKILL.md missing');
  assert.equal(path.basename(dir), skill.key, 'skill key must match its directory name');

  const raw = fs.readFileSync(path.join(ROOT, dir, 'SKILL.md'), 'utf8');
  const frontmatter = raw.split('---')[1] || '';
  const meta = yaml.load(frontmatter);
  assert.equal(meta.name, path.basename(dir));
  assert.ok(meta.name.length <= 55);
  assert.ok(meta.description.length >= 50 && meta.description.length <= 1024);
  const allowed = (meta['allowed-tools'] || '').split(' ').filter(Boolean);
  for (const tool of (skill.dependencies && skill.dependencies.tools) || []) {
    assert.ok(allowed.includes(tool), `allowed-tools must list ${tool}`);
  }
  assert.ok(raw.split('\n').length <= 520, 'SKILL.md body should stay under 500 lines');
});

test('rovo:agent references existing actions and skills, and app.rovo metadata is valid', () => {
  const agents = manifest.modules['rovo:agent'] || [];
  assert.equal(agents.length, 1);
  const agent = agents[0];
  const actionKeys = new Set((manifest.modules.action || []).map((a) => a.key));
  const skillKeys = new Set((manifest.modules['rovo:skill'] || []).map((s) => s.key));

  assert.ok(agent.name.length <= 30);
  for (const action of agent.actions || []) assert.ok(actionKeys.has(action));
  for (const skill of agent.skills || []) assert.ok(skillKeys.has(skill));

  const prompt = String(agent.prompt);
  if (prompt.startsWith('resource:')) {
    const [resourceKey, relPath] = prompt.replace('resource:', '').split(';');
    const resource = (manifest.resources || []).find((r) => r.key === resourceKey);
    assert.ok(resource, `agent prompt resource ${resourceKey} missing`);
    assert.ok(exists(`${resource.path}/${relPath}`), `agent prompt file ${relPath} missing`);
  }

  const rovo = manifest.app.rovo;
  // Optional today, mandatory from 2027-01-05 for rovo:mcp / rovo:skill apps.
  if (rovo) {
    assert.ok(rovo.tag.length <= 8);
    assert.ok(rovo.description.length <= 100);
    assert.ok(rovo.keywords.join('').length <= 50);
  }
  assert.ok((manifest.modules['rovo:mcp'] || []).length > 0);
  assert.ok((manifest.modules['rovo:skill'] || []).length > 0);
  assert.ok(/rovo:/.test(fs.readFileSync(path.join(ROOT, 'manifest.yml'), 'utf8')));
});

test('permissions cover Jira read/write and storage', () => {
  const scopes = manifest.permissions.scopes;
  for (const scope of ['read:jira-work', 'write:jira-work', 'storage:app']) {
    assert.ok(scopes.includes(scope), `missing scope ${scope}`);
  }
});

test('issue panel and project page both point at the shared bundle', () => {
  const panelResource = manifest.modules['jira:issuePanel'][0].resource;
  const pageResource = manifest.modules['jira:projectPage'][0].resource;
  assert.equal(panelResource, pageResource);
  const resource = manifest.resources.find((r) => r.key === panelResource);
  assert.equal(resource.path, 'src/frontend/index.jsx');
});

test('the icon resource used by modules exists', () => {
  const panel = manifest.modules['jira:issuePanel'][0];
  const [resourceKey, relPath] = String(panel.icon).replace('resource:', '').split(';');
  const resource = manifest.resources.find((r) => r.key === resourceKey);
  assert.ok(resource);
  assert.ok(exists(`${resource.path}/${relPath}`));
});

test('every JSX and JS file parses', () => {
  const parser = require('@babel/parser');
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx)$/.test(entry.name)) files.push(full);
    }
  };
  ['src', 'test', 'scripts'].forEach((dir) => {
    if (exists(dir)) walk(path.join(ROOT, dir));
  });
  assert.ok(files.length >= 15);
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    assert.doesNotThrow(() => {
      parser.parse(code, {
        sourceType: 'unambiguous',
        plugins: ['jsx'],
        allowReturnOutsideFunction: true
      });
    }, `syntax error in ${path.relative(ROOT, file)}`);
  }
});

test('frontend only imports components that @forge/react actually exports', () => {
  // The package itself pulls the Custom UI bridge, so read the component list
  // straight from the published module instead of requiring it.
  const source = fs.readFileSync(
    path.join(ROOT, 'node_modules', '@forge', 'react', 'out', 'components', 'ui-kit-components.js'),
    'utf8'
  );
  const exported = new Set();
  const pattern = /exports\.([A-Za-z0-9]+)\s*=\s*/g;
  let match = pattern.exec(source);
  while (match) {
    exported.add(match[1]);
    match = pattern.exec(source);
  }
  assert.ok(exported.has('Lozenge') && exported.has('SectionMessage'), 'component list parsed');
  const frontendDir = path.join(ROOT, 'src', 'frontend');
  const jsxFiles = fs.readdirSync(frontendDir).filter((file) => file.endsWith('.jsx'));
  assert.ok(jsxFiles.length >= 4);
  for (const file of jsxFiles) {
    const code = fs.readFileSync(path.join(frontendDir, file), 'utf8');
    const importBlock = code.match(/import\s*\{([^}]+)\}\s*from\s*'@forge\/react'/);
    if (!importBlock) continue;
    const names = importBlock[1]
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);
    for (const name of names) {
      const isHook = ['useProductContext', 'useAction', 'useForm', 'useConfig', 'useTheme', 'xcss'].includes(name);
      assert.ok(
        exported.has(name) || isHook,
        `${file} imports ${name}, which @forge/react does not export`
      );
    }
  }
});

test('package.json dependencies match the imports used in code', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const sources = ['src/index.js', 'src/triggers.js', 'src/actions.js', 'src/lib/store.js', 'src/lib/jira.js', 'src/frontend/api.js'];
  for (const file of sources) {
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const matches = code.match(/require\('(@forge\/[^']+)'\)|from '@forge\/([^']+)'/g) || [];
    for (const match of matches) {
      const name = match.includes("require(")
        ? match.replace(/require\('|'\)/g, '')
        : `@forge/${match.replace(/from '@forge\/|'/g, '')}`;
      assert.ok(pkg.dependencies[name], `${name} missing from package.json dependencies`);
    }
  }
});
