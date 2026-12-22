'use strict';

/**
 * Atlassian Document Format helpers.
 *
 * Jira Cloud REST v3 speaks ADF for rich text fields, so the app needs to read
 * issue descriptions and comments as plain text (for the matching engine) and
 * write comments back as valid ADF documents.
 */

function adfToText(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join('');
  if (typeof node !== 'object') return '';

  let out = '';
  if (node.type === 'text' && typeof node.text === 'string') {
    out += node.text;
  } else if (node.type === 'hardBreak') {
    out += '\n';
  } else if (node.type === 'mention') {
    out += node.attrs && node.attrs.text ? node.attrs.text : '@user';
  } else if (node.type === 'emoji') {
    out += (node.attrs && node.attrs.text) || '';
  } else if (node.type === 'inlineCard') {
    out += (node.attrs && node.attrs.url) || '';
  } else if (node.content) {
    out += node.content.map(adfToText).join('');
    if (['paragraph', 'heading', 'listItem', 'codeBlock', 'blockquote', 'tableRow'].includes(node.type)) {
      out += '\n';
    }
  }
  return out;
}

function isValidAdf(value) {
  return Boolean(value && typeof value === 'object' && value.type === 'doc' && Array.isArray(value.content));
}

module.exports = { adfToText, isValidAdf };
