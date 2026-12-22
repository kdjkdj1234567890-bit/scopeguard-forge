'use strict';

const ResolverModule = require('@forge/resolver');
const { markdownToAdf } = require('./lib/engine/documents');
const service = require('./lib/service');
const store = require('./lib/store');
const jira = require('./lib/jira');

const Resolver = ResolverModule.default || ResolverModule;
const resolver = new Resolver();

function extensionOf(req) {
  return (req && req.context && req.context.extension) || {};
}

function projectFrom(req) {
  const payload = (req && req.payload) || {};
  const ext = extensionOf(req);
  return payload.projectKey || (ext.project && ext.project.key) || null;
}

function issueFrom(req) {
  const payload = (req && req.payload) || {};
  const ext = extensionOf(req);
  return payload.issueKey || (ext.issue && ext.issue.key) || null;
}

function fail(error) {
  return { ok: false, error: error && error.message ? error.message : String(error) };
}

function requireProject(req) {
  const projectKey = projectFrom(req);
  if (!projectKey) {
    const error = new Error('Project key is missing from the app context.');
    error.status = 400;
    throw error;
  }
  return projectKey;
}

/* ------------------------------- issue panel ------------------------------ */

resolver.define('getPanelData', async (req) => {
  try {
    const projectKey = requireProject(req);
    const issueKey = issueFrom(req);
    const [sow, detection, config] = await Promise.all([
      store.getSow(projectKey),
      issueKey ? store.getDetection(projectKey, issueKey) : Promise.resolve(null),
      store.getConfig(projectKey)
    ]);
    return {
      ok: true,
      projectKey,
      issueKey,
      moduleKey: extensionOf(req).moduleKey || null,
      hasSow: Boolean(sow),
      sow: sow
        ? {
            client: sow.client,
            version: sow.version,
            deliverables: sow.deliverables.length,
            exclusions: sow.exclusions.length,
            updatedAt: sow.updatedAt
          }
        : null,
      detection,
      config
    };
  } catch (error) {
    return fail(error);
  }
});

resolver.define('analyzeIssue', async (req) => {
  try {
    const projectKey = requireProject(req);
    const issueKey = issueFrom(req);
    if (!issueKey) throw new Error('Issue key is missing from the app context.');

    const payload = req.payload || {};
    const issue = await jira.getIssue(issueKey);
    const request = jira.issueToRequest(issue);

    let comments = [];
    if (payload.useComments !== false) {
      comments = await jira.getComments(issueKey, 5);
    }
    const commentText = comments.map((comment) => comment.text).join('\n').slice(0, 2000);
    const description = [request.description, commentText].filter(Boolean).join('\n\n').slice(0, 6000);

    const analysis = await service.analyzeAndStore({
      projectKey,
      issueKey,
      request: { ...request, description },
      source: 'manual',
      persist: true
    });

    if (analysis.ok && payload.applyLabel && analysis.verdict !== 'IN_SCOPE') {
      const config = await store.getConfig(projectKey);
      try {
        await jira.addLabel(issueKey, config.label || 'scope-creep');
      } catch (labelError) {
        analysis.labelWarning = labelError.message;
      }
    }

    return analysis;
  } catch (error) {
    return fail(error);
  }
});

resolver.define('analyzeText', async (req) => {
  try {
    const projectKey = requireProject(req);
    const text = ((req.payload || {}).text || '').trim();
    if (text.length < 5) throw new Error('Describe the request in a few words first.');
    return await service.analyzeAndStore({
      projectKey,
      issueKey: null,
      request: { summary: text.slice(0, 200), description: text },
      source: 'what-if',
      persist: false
    });
  } catch (error) {
    return fail(error);
  }
});

resolver.define('setDecision', async (req) => {
  try {
    const projectKey = requireProject(req);
    const issueKey = issueFrom(req);
    const payload = req.payload || {};
    if (!issueKey) throw new Error('Issue key is required.');
    const record = await store.setDecision(projectKey, issueKey, payload.decision, payload.note);
    return { ok: true, detection: record };
  } catch (error) {
    return fail(error);
  }
});

/* ------------------------------ project page ------------------------------ */

resolver.define('getDashboard', async (req) => {
  try {
    const projectKey = requireProject(req);
    const dashboard = await service.buildDashboard(projectKey);
    return { ...dashboard, projectKey, moduleKey: extensionOf(req).moduleKey || null };
  } catch (error) {
    return fail(error);
  }
});

resolver.define('previewSow', async (req) => {
  try {
    const projectKey = requireProject(req);
    const text = ((req.payload || {}).text || '').trim();
    if (!text) throw new Error('Paste the SOW text first.');
    return await service.previewSowFromText({ projectKey, text });
  } catch (error) {
    return fail(error);
  }
});

resolver.define('saveSow', async (req) => {
  try {
    const projectKey = requireProject(req);
    const payload = req.payload || {};
    const text = (payload.text || '').trim();
    if (!text) throw new Error('Paste the SOW text first.');
    const result = await service.saveSowFromText({
      projectKey,
      text,
      client: payload.client,
      currency: payload.currency
    });
    return { ...result, sow: undefined };
  } catch (error) {
    return fail(error);
  }
});

resolver.define('loadDemo', async (req) => {
  try {
    const projectKey = requireProject(req);
    const result = await service.seedDemoProject(projectKey);
    const dashboard = await service.buildDashboard(projectKey);
    return { ...result, dashboard };
  } catch (error) {
    return fail(error);
  }
});

resolver.define('updateConfig', async (req) => {
  try {
    const projectKey = requireProject(req);
    const patch = (req.payload || {}).config || {};
    const config = await store.putConfig(projectKey, patch);
    return { ok: true, config };
  } catch (error) {
    return fail(error);
  }
});

/* --------------------------------- documents ------------------------------ */

resolver.define('generateDocs', async (req) => {
  try {
    const projectKey = requireProject(req);
    const payload = req.payload || {};
    const issueKey = issueFrom(req);
    const result = await service.generateDocuments({
      projectKey,
      issueKey,
      request: payload.text ? { summary: payload.text.slice(0, 200), description: payload.text, issueKey } : null,
      senderName: payload.senderName,
      contactName: payload.contactName
    });
    return result;
  } catch (error) {
    return fail(error);
  }
});

resolver.define('postCrComment', async (req) => {
  try {
    const projectKey = requireProject(req);
    const issueKey = issueFrom(req);
    const payload = req.payload || {};
    if (!issueKey) throw new Error('Issue key is required to post a comment.');
    const markdown = (payload.markdown || '').trim();
    if (!markdown) throw new Error('The change request is empty.');

    const adf = markdownToAdf(markdown);
    await jira.addComment(issueKey, adf);

    const config = await store.getConfig(projectKey);
    if (payload.applyLabel !== false) {
      try {
        await jira.addLabel(issueKey, config.label || 'scope-creep');
      } catch (labelError) {
        return { ok: true, warning: `Comment posted, but the label failed: ${labelError.message}` };
      }
    }
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
});

resolver.define('applyLabel', async (req) => {
  try {
    const projectKey = requireProject(req);
    const issueKey = issueFrom(req);
    if (!issueKey) throw new Error('Issue key is required.');
    const config = await store.getConfig(projectKey);
    const ok = await jira.addLabel(issueKey, (req.payload || {}).label || config.label || 'scope-creep');
    return { ok };
  } catch (error) {
    return fail(error);
  }
});

exports.handler = resolver.getDefinitions();
