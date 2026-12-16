'use strict';

const API = 'https://api.github.com';
const RAW = 'https://raw.githubusercontent.com';
const TIMEOUT_MS = 60_000;

const form = document.getElementById('link-form');
const linkInput = document.getElementById('link');
const csvInput = document.getElementById('csv');
const statusLine = document.getElementById('status');
const results = document.getElementById('results');
const retryButton = document.getElementById('retry');

/* ---------- Reading the input ---------- */

// Returns { owner, repo } or { error }.
function parseLink(text) {
  const expected = 'Expected format: https://github.com/<username>/<repo-name>';
  const invalid = (reason) => ({ error: `${reason} ${expected}` });

  if (!text) return invalid('No link was entered.');
  const start = /^https:\/\/github\.com(?=\/|$)/i.exec(text);
  if (!start) return invalid('The link does not start with https://github.com/.');

  const [owner, name, ...rest] = text.slice(start[0].length + 1).split('/');
  if (!owner || !name) return invalid('The link needs both a username and a repo name.');
  // A single trailing slash is fine; anything else after the repo name is not.
  if (rest.length > 1 || rest[0] || /[?#]/.test(name)) {
    return invalid('The link has something extra after the repo name.');
  }

  const repo = name.replace(/\.git$/i, '');
  const ownerOk = /^[a-z0-9][a-z0-9_-]{0,38}$/i.test(owner);
  const repoOk = /^[a-z0-9._-]{1,100}$/i.test(repo) && repo !== '.' && repo !== '..';
  if (!ownerOk || !repoOk) {
    return invalid('The username or repo name is not one GitHub allows.');
  }
  return { owner, repo };
}

// A first row made up only of these words is a column title, not a link.
const HEADER_ROW = /^(?:(?:github|git|repo|repos|repository|repositories|project|link|links|url|urls)[\s_-]*)+$/i;

// Returns { header, items }. A link can't contain a comma or a line break, so
// each line is one row and quotes only need stripping.
function parseCsv(text) {
  let header = null;
  const items = [];
  text.replace(/^﻿/, '').split(/\r\n|\r|\n/).forEach((line, index) => {
    const cells = line.split(',').map((cell) => cell.trim().replace(/^"(.*)"$/, '$1').trim());
    if (cells.every((cell) => !cell)) return;
    if (!header && !items.length && HEADER_ROW.test(cells[0])) {
      header = cells[0];
      return;
    }
    const oneColumn = cells.slice(1).every((cell) => !cell);
    items.push({
      line: index + 1,
      text: oneColumn ? cells[0] : line.trim(),
      link: oneColumn
        ? parseLink(cells[0])
        : { error: 'This row has more than one column. The CSV should have one column, holding only the links.' },
    });
  });
  return { header, items };
}

/* ---------- Talking to GitHub ---------- */

// Carries an outcome out of the fetch helpers when GitHub could not answer.
class NotChecked extends Error {
  constructor(outcome) {
    super(outcome.title);
    this.outcome = outcome;
  }
}

// Runs a request and reads its body, turning failures into NotChecked.
async function request(url, signal, readBody) {
  const host = new URL(url).host;
  let response;
  let body;
  try {
    response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) });
    body = response.ok ? await readBody(response) : await response.text();
  } catch (error) {
    if (signal.aborted) throw error;
    throw new NotChecked({
      kind: 'network',
      title: 'Could not reach GitHub',
      message: `No answer from ${host}, so this repo was not checked. Check your internet connection, and whether a browser extension or firewall is blocking that address.`,
      retry: true,
    });
  }
  if (!response.ok) {
    const limited = rateLimit(response, body);
    if (limited) throw new NotChecked(limited);
  }
  return { response, body };
}

// GitHub uses 403 for rate limits and for real refusals, so look closer.
function rateLimit(response, body) {
  if (response.status !== 403 && response.status !== 429) return null;
  const { headers } = response;
  const usedUp = headers.get('x-ratelimit-remaining') === '0';
  const wait = Number(headers.get('retry-after'));
  if (!usedUp && !wait && response.status !== 429 && !/rate limit/i.test(body)) return null;

  let until = 'in a few minutes';
  const resetAt = wait ? Date.now() + wait * 1000 : usedUp && Number(headers.get('x-ratelimit-reset')) * 1000;
  if (resetAt) {
    until = `after ${new Date(resetAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  const allowance = usedUp
    ? `GitHub allows ${headers.get('x-ratelimit-limit')} checks an hour from one internet connection, and they are used up.`
    : 'GitHub is temporarily refusing requests from this internet connection.';
  return {
    kind: 'limit',
    title: 'GitHub rate limit reached',
    message: `${allowance} This repo was not checked. Try again ${until}.`,
    retry: true,
  };
}

function unexpected({ status }, name) {
  return {
    kind: 'error',
    title: `GitHub returned an error (${status})`,
    message: `${name} was not checked, so it may or may not have a main.py.`,
    retry: status >= 500,
  };
}

const isMainPy = (entry) => entry.type === 'blob' && /(^|\/)main\.py$/i.test(entry.path);
const depth = (path) => path.split('/').length;

// Finds every main.py in the repo. One API call covers all folders.
async function checkRepo({ owner, repo }, signal) {
  const name = `${owner}/${repo}`;
  const treeUrl = `${API}/repos/${name}/git/trees/HEAD`;
  const { response, body: tree } = await request(`${treeUrl}?recursive=1`, signal, (r) => r.json());

  if (response.status === 404) {
    return {
      kind: 'missing',
      title: 'GitHub returned 404',
      message: `The link is valid, but GitHub has no public repo at ${name}. It may not exist, or it may be private: GitHub gives the same answer for both.`,
    };
  }
  if (response.status === 409) {
    return {
      kind: 'nofile',
      title: 'No main.py in this repo',
      message: 'The repo exists, but it is empty.',
    };
  }
  if (!response.ok) return unexpected(response, name);

  const paths = new Set(tree.tree.filter(isMainPy).map((entry) => entry.path));
  if (tree.truncated) {
    // GitHub cuts off very long listings, which can drop even top-level files.
    const top = await request(treeUrl, signal, (r) => r.json());
    if (!top.response.ok) return unexpected(top.response, name);
    top.body.tree.filter(isMainPy).forEach((entry) => paths.add(entry.path));
  }

  if (!paths.size) {
    return tree.truncated
      ? {
          kind: 'partial',
          title: 'No main.py found, but the search is incomplete',
          message: 'The repo exists and has no main.py at the top level. It is too large for GitHub to list in full, so there may be one in a subfolder.',
        }
      : {
          kind: 'nofile',
          title: 'No main.py in this repo',
          message: 'The repo exists, but none of its folders has a file named main.py, in any capitalization.',
        };
  }

  // After a rename GitHub redirects to the new name, which only the reply shows.
  const current = /\/repos\/([^/]+)\/([^/]+)\//.exec(tree.url);
  return {
    kind: 'found',
    title: 'main.py found',
    owner: current?.[1] ?? owner,
    repo: current?.[2] ?? repo,
    incomplete: tree.truncated,
    paths: [...paths].sort((a, b) => depth(a) - depth(b) || a.localeCompare(b)),
  };
}

const encodePath = (path) => path.split('/').map(encodeURIComponent).join('/');

// Downloads don't count towards the API's hourly limit.
async function loadFile({ owner, repo }, path, signal) {
  const url = `${RAW}/${owner}/${repo}/HEAD/${encodePath(path)}`;
  const { response, body } = await request(url, signal, (r) => r.text());
  if (!response.ok) {
    throw new NotChecked({
      kind: 'error',
      title: 'File found, but it could not be downloaded',
      message: `The repo has ${path}, but GitHub answered the download with status ${response.status}.`,
      retry: true,
    });
  }
  return body;
}

/* ---------- Showing results ---------- */

// Text always goes in as text nodes, so nothing from a repo is read as HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function externalLink(href, text) {
  return el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
}

function showItem(item, ...content) {
  const { owner, repo } = item.link;
  const heading = el('h2');
  if (item.line) heading.append(el('span', { className: 'line' }, `Line ${item.line}`), ' ');
  const text = item.text || '(empty)';
  heading.append(owner ? externalLink(`https://github.com/${owner}/${repo}`, text) : text);

  if (!item.section) {
    item.section = el('section');
    results.append(item.section);
  }
  item.section.className = item.outcome?.kind ?? 'checking';
  item.section.replaceChildren(heading, ...content);
}

function messageNodes({ title, message }) {
  return [el('p', { className: 'outcome' }, title), el('p', { className: 'message' }, message)];
}

function codeView(path, text) {
  if (!text) return el('p', { className: 'message' }, 'This file is empty.');
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
  const numbers = el('pre', { className: 'numbers', ariaHidden: 'true' }, lines.map((_, i) => i + 1).join('\n'));
  const code = el('pre', { className: 'code' }, lines.join('\n'));
  return el('div', { className: 'file', tabIndex: 0, role: 'region', ariaLabel: `Contents of ${path}` }, numbers, code);
}

function showFound(item, text) {
  const { owner, repo, paths, incomplete } = item.outcome;
  const bar = el('div', { className: 'bar' });
  const body = el('div');

  const show = (path, content) => {
    const href = `https://github.com/${owner}/${repo}/blob/HEAD/${encodePath(path)}`;
    link.replaceChildren(externalLink(href, 'Open on GitHub'));
    body.replaceChildren(content);
  };
  const link = el('span', { className: 'open' });

  if (paths.length === 1) {
    bar.append(el('span', { className: 'path' }, paths[0]));
  } else {
    const select = el('select', { ariaLabel: 'Which main.py to show' }, ...paths.map((path) => el('option', {}, path)));
    select.addEventListener('change', async () => {
      const path = select.value;
      let content;
      show(path, el('p', { className: 'message' }, 'Loading…'));
      try {
        content = codeView(path, await loadFile(item.outcome, path, batch.controller.signal));
      } catch (error) {
        if (!(error instanceof NotChecked)) return;
        content = el('div', {}, ...messageNodes(error.outcome));
      }
      if (select.value === path) show(path, content);
    });
    bar.append(select, el('span', { className: 'count' }, `${incomplete ? 'At least ' : ''}${paths.length} files with this name`));
  }
  bar.append(link);
  show(paths[0], codeView(paths[0], text));

  const notes = [];
  const { owner: askedOwner, repo: askedRepo } = item.link;
  if (`${owner}/${repo}`.toLowerCase() !== `${askedOwner}/${askedRepo}`.toLowerCase()) {
    notes.push(el('p', { className: 'message' }, `This repo has moved to ${owner}/${repo}.`));
  }
  showItem(item, ...notes, bar, body);
}

/* ---------- Running a batch ---------- */

// The links on screen. Starting a new batch abandons the previous one.
let batch = { items: [], source: '', controller: new AbortController() };

const LABELS = {
  found: 'found',
  nofile: 'without main.py',
  missing: '404',
  invalid: 'invalid',
  partial: 'incomplete',
  limit: 'stopped by the rate limit',
  network: 'could not be reached',
  error: 'failed',
};

function startBatch(items, source) {
  batch.controller.abort();
  batch = { items, source, controller: new AbortController() };
  results.replaceChildren();
  // A single link needs no summary on screen, only for screen readers.
  statusLine.classList.toggle('visually-hidden', !source);
  run(items);
}

// Checks links strictly in order, so each result appears after the one before it.
async function run(items) {
  const current = batch;
  const { signal } = current.controller;
  let limit = null;
  retryButton.hidden = true;

  for (const [index, item] of items.entries()) {
    item.outcome = null;
    statusLine.textContent = `${current.source}Checking ${index + 1} of ${items.length}…`;
    showItem(item, el('p', { className: 'message' }, 'Checking…'));

    let text;
    try {
      if (item.link.error) {
        item.outcome = { kind: 'invalid', title: 'Invalid link', message: item.link.error };
      } else if (limit) {
        item.outcome = limit;
      } else {
        const outcome = await checkRepo(item.link, signal);
        if (outcome.kind === 'found') text = await loadFile(outcome, outcome.paths[0], signal);
        item.outcome = outcome;
      }
    } catch (error) {
      if (signal.aborted) return;
      if (!(error instanceof NotChecked)) throw error;
      item.outcome = error.outcome;
      if (error.outcome.kind === 'limit') limit = error.outcome;
    }
    if (signal.aborted) return;

    if (item.outcome.kind === 'found') showFound(item, text);
    else showItem(item, ...messageNodes(item.outcome));
  }

  finish(current);
}

function finish({ items, source }) {
  const counts = {};
  for (const { outcome } of items) counts[outcome.kind] = (counts[outcome.kind] ?? 0) + 1;
  const parts = Object.keys(LABELS).filter((kind) => counts[kind]).map((kind) => `${counts[kind]} ${LABELS[kind]}`);
  const total = `${items.length} ${items.length === 1 ? 'link' : 'links'}`;
  statusLine.textContent = source ? `${source}${total}: ${parts.join(', ')}.` : items[0].outcome.title;

  const unfinished = items.filter((item) => item.outcome.retry).length;
  retryButton.hidden = !unfinished;
  retryButton.textContent = items.length > 1 ? `Check the unfinished links again (${unfinished})` : 'Try again';
}

/* ---------- Events ---------- */

form.addEventListener('submit', (event) => {
  event.preventDefault();
  csvInput.value = '';
  const text = linkInput.value.trim();
  startBatch([{ text, link: parseLink(text) }], '');
});

// Clearing first lets the same file be chosen again after it was edited.
csvInput.addEventListener('click', () => { csvInput.value = ''; });

csvInput.addEventListener('change', async () => {
  const [file] = csvInput.files;
  if (!file) return;
  const reject = (message) => {
    batch.controller.abort();
    results.replaceChildren();
    retryButton.hidden = true;
    statusLine.classList.remove('visually-hidden');
    statusLine.textContent = `${file.name}: ${message}`;
  };

  let text;
  try {
    text = await file.text();
  } catch {
    reject('the browser could not read this file. Choose it again.');
    return;
  }
  // Excel workbooks and UTF-16 text contain NUL characters; a plain CSV doesn't.
  if (text.includes('\0')) {
    reject('this is not a plain CSV file. In Excel, use Save As and pick "CSV UTF-8".');
    return;
  }
  const { header, items } = parseCsv(text);
  if (!items.length) {
    reject('no links found in this file.');
    return;
  }
  startBatch(items, `${file.name}: ${header ? `header row "${header}" skipped. ` : ''}`);
});

retryButton.addEventListener('click', () => run(batch.items.filter((item) => item.outcome.retry)));
