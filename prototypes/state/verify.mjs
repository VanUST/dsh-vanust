import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from '../../.tools/node_modules/playwright-core/index.mjs';
const require = createRequire(new URL('../../.tools/package.json', import.meta.url));
const axe = require('axe-core');

const artifactPath = process.env.PROTOTYPE_ARTIFACT || fileURLToPath(new URL('../../.dsh/artifacts/state-prototype/state.html', import.meta.url));
const artifact = new URL('file://' + artifactPath);
const dir = new URL('./', artifact);
const html = await readFile(artifact);
await mkdir(dir, { recursive: true });
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const evidence = { axe: axe.version, tags, states: [], audits: [], keyboard: [], requests: [], errors: [], artifacts: [] };
const local = createServer((q, r) => q.url.startsWith('/') ? r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html) : r.writeHead(404).end());
await new Promise(r => local.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + local.address().port + '/state.html';

async function save(name, payload) { await writeFile(new URL(name, dir), payload); evidence.artifacts.push(name); }
async function shot(p, n, fullPage = false) { await save(n, await p.screenshot({ fullPage, animations: 'disabled' })); }
async function ax(p, n, match) { const s = await p.locator('body').ariaSnapshot(); assert.match(s, match); await save(n, s + '\n'); }
async function audit(p, state, negative = false) {
  await p.evaluate(axe.source);
  const a = await p.evaluate(tags => window.axe.run({ iframes: false, runOnly: { type: 'tag', values: tags } }), tags);
  const issues = a.violations.map(v => ({ rule: v.id, impact: v.impact, targets: v.nodes.map(n => n.target) }));
  evidence.audits.push({ state, negative, issues });
  if (negative) assert(issues.some(i => i.rule === 'button-name'), 'Negative control must catch the unnamed button');
  else assert.equal(issues.length, 0, JSON.stringify({ state, issues }));
}
const b = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const h = (p, name) => p.getByRole('heading', { name, exact: typeof name === 'string' });
const txt = (p, t) => p.getByText(t, { exact: typeof t === 'string' }).first();
const d = (p, name) => p.getByRole('dialog', { name, exact: true });
const visible = l => l.waitFor({ state: 'visible', timeout: 6000 });
const gone = l => l.waitFor({ state: 'hidden', timeout: 6000 });
async function noOverflow(p) { const dims = await p.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]); assert.equal(...dims); }
function watch(p) {
  p.setDefaultTimeout(6000);
  p.on('pageerror', e => evidence.errors.push(String(e)));
  p.on('console', m => { if (['warning', 'error'].includes(m.type())) evidence.errors.push(m.type() + ': ' + m.text()); });
  p.on('requestfailed', r => evidence.errors.push(r.url() + ' ' + r.failure()?.errorText));
  p.on('request', r => { if (!r.url().startsWith(base.slice(0, base.lastIndexOf('/') + 1))) evidence.errors.push('Unexpected request: ' + r.url()); });
}
async function focus(p) {
  return p.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e), r = e.getBoundingClientRect(); return { name: e.getAttribute('aria-label') || e.innerText?.trim().replace(/\s+/g, ' '), tag: e.localName, visible: e.matches(':focus-visible') && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 && r.bottom > 0 && r.top < innerHeight }; });
}
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ['--force-renderer-accessibility', '--disable-features=Translate'] });
  evidence.browser = browser.version();
  const options = { deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/Moscow', reducedMotion: 'reduce' };
  const p = await browser.newPage({ ...options, viewport: { width: 1440, height: 960 } });
  watch(p);
  await p.goto(base);
  await visible(h(p, 'Plan')); await noOverflow(p);
  assert.equal(await p.locator('#scenario, #role').count(), 0);
  assert.equal(await p.getByRole('combobox').count(), 1, 'Only the theme selector remains');
  assert.equal(await p.getByRole('combobox').getAttribute('id'), 'theme');
  assert.equal(await b(p, /Show run|Run case/).count(), 0);
  const chrome = await p.locator('body').innerText();
  assert.equal(/[А-Яа-яЁё]/.test(chrome), false, 'Visible page text is English');
  await shot(p, 'plan-desktop.png');
  await audit(p, 'Plan');
  await ax(p, 'plan.accessibility.yml', /button "Plan"[\s\S]*button "Design map"/);

  // Skip link and keyboard path.
  await p.keyboard.press('Tab');
  const skip = await focus(p);
  assert.match(skip.name, /Skip to content/); assert(skip.visible, JSON.stringify(skip));
  await p.keyboard.press('Enter');
  await p.keyboard.press('Tab');
  const nav = await focus(p);
  assert.match(nav.name, /Accept document/); assert(nav.visible, JSON.stringify(nav));
  evidence.keyboard.push(skip, nav);

  // Plan -> initiative -> requirement -> case dialog.
  await b(p, /Owner panel/).click(); await visible(h(p, 'Owner panel'));
  await b(p, /The owner sees what covers a criterion/).click(); await visible(h(p, 'The owner sees what covers a criterion'));
  await visible(txt(p, 'Criteria and coverage')); await shot(p, 'requirement.png'); await audit(p, 'Requirement');
  await b(p, 'Open case C-01').first().click();
  const caseDialog = d(p, 'From criterion to run'); await visible(caseDialog); await audit(p, 'Case dialog');
  assert.equal(await caseDialog.getByRole('button', { name: /run/i }).count(), 0, 'No run control on a case');
  assert.equal(await caseDialog.getByText('Show run').count(), 0);
  await ax(p, 'case.accessibility.yml', /dialog "From criterion to run"/);
  await shot(p, 'case-dialog.png');
  for (let i = 0; i < 8; i++) { await p.keyboard.press('Tab'); assert(await p.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('dialog[open]')), 'Focus stays in the dialog'); }
  await p.keyboard.press('Escape'); await gone(caseDialog);
  const restored = await focus(p); assert.match(restored.name, /Open case C-01/); evidence.keyboard.push(restored);

  // Documents: the injected text equals the loose file.
  await b(p, 'Documents').click(); await visible(h(p, 'Documents'));
  await b(p, /Boundaries and contracts/).click();
  const reader = d(p, 'Boundaries and contracts'); await visible(reader);
  assert.equal(await reader.locator('pre').textContent(), await readFile(new URL('../../docs/ARCHITECTURE.md', import.meta.url), 'utf8'));
  await audit(p, 'Document'); await shot(p, 'document.png');
  let docFocus = null;
  for (let i = 0; i < 6; i++) { await p.keyboard.press('Tab'); docFocus = await focus(p); if (docFocus.name === 'Document text') break; }
  assert.equal(docFocus.name, 'Document text'); assert(docFocus.visible, JSON.stringify(docFocus)); evidence.keyboard.push(docFocus);
  await p.keyboard.press('Escape'); await gone(reader);

  // Design map: the stage shows the owner's pages and does not edit them.
  await b(p, 'Design map').click(); await visible(h(p, 'Design map'));
  await visible(txt(p, 'Read-only'));
  const frame = () => p.frames().find(f => f.parentFrame() === p.mainFrame());
  for (let i = 0; i < 60; i++) { try { const f = frame(); if (f) { const s = await f.evaluate(() => window.__designMapApi ? { view: window.__designMapApi.getAppState().viewModeEnabled, size: window.__designMapApi.getSceneElements().length } : null); if (s?.view && s.size > 0) break; } } catch {} await p.waitForTimeout(250); }
  const inspect = () => frame().evaluate(() => { const api = window.__designMapApi, scene = api.getSceneElements(); return { size: scene.length, view: api.getAppState().viewModeEnabled, labels: scene.filter(e => e.type === 'text').map(e => e.text), arrows: scene.filter(e => e.type === 'arrow').length }; });
  const initial = await inspect();
  assert.equal(initial.view, true, 'The map stage is read-only');
  assert(initial.labels.includes('Criterion')); assert.equal(initial.arrows, 3);
  const surface = await p.locator('#map-frame').boundingBox();
  await p.mouse.click(surface.x + surface.width - 190, surface.y + 140); await p.keyboard.press('r');
  await p.mouse.move(surface.x + surface.width - 180, surface.y + 126); await p.mouse.down();
  await p.mouse.move(surface.x + surface.width - 100, surface.y + 198, { steps: 8 }); await p.mouse.up();
  assert.equal((await inspect()).size, initial.size, 'A read-only map gains no elements');
  await p.locator('#map-page').selectOption('state-owners');
  for (let i = 0; i < 40; i++) { try { const f = frame(); const s = f ? await f.evaluate(() => window.__designMapApi?.getSceneElements().filter(e => e.type === 'text').map(e => e.text)) : null; if (s?.includes('State panel')) break; } catch {} await p.waitForTimeout(250); }
  assert((await inspect()).labels.includes('State panel'));
  await b(p, 'Fit').click(); await b(p, 'Full screen').click();
  await p.waitForFunction(() => document.fullscreenElement?.id === 'mapstage'); await shot(p, 'map-fullscreen.png');
  await b(p, 'Exit full screen').click(); await p.waitForFunction(() => !document.fullscreenElement);
  await shot(p, 'map-desktop.png'); await audit(p, 'Design map');
  await ax(p, 'map.accessibility.yml', /combobox "Page"/);
  evidence.map = { elements: initial.size, viewModeEnabled: initial.view, labels: initial.labels.length };

  // Every surface keeps its empty state.
  await p.goto(base + '?state=empty');
  const surfaces = [['Plan', 'No analysis record yet', 'Initiatives'], ['Board', 'The board is empty', 'Tasks'], ['Requirements', 'No requirements', 'Find requirement'], ['Cases', 'No cases', 'Find case'], ['Documents', 'The registry is empty', 'Documents'], ['Design map', 'No pages to view', 'Design map'], ['Journal', 'No events to view', 'Journal']];
  for (const [name, empty, ready] of surfaces) {
    await b(p, name).click(); await visible(h(p, name));
    if (name === 'Journal') await visible(txt(p, empty)); else await visible(txt(p, empty));
    await noOverflow(p);
    assert.equal(/[А-Яа-яЁё]/.test(await p.locator('body').innerText()), false, 'Empty state is English');
    evidence.states.push({ name, state: 'empty' });
  }
  await audit(p, 'Empty state');
  await shot(p, 'empty.png');
  // The error state and its retry path.
  await p.goto(base + '?state=error'); await visible(txt(p, 'Could not open the section'));
  assert.equal(await b(p, 'Read again').count(), 1);
  assert.equal(/[А-Яа-яЁё]/.test(await p.locator('body').innerText()), false, 'Error state is English');
  await audit(p, 'Error state'); await shot(p, 'error.png');
  await b(p, 'Read again').click(); await visible(h(p, 'Plan')); evidence.states.push({ name: 'Plan', state: 'error->retry' });
  // The loading state.
  await p.goto(base + '?state=loading'); await visible(h(p, 'Loading data'));
  assert.equal(await p.locator('#view').getAttribute('aria-busy'), 'true');
  assert.equal(/[А-Яа-яЁё]/.test(await p.locator('body').innerText()), false, 'Loading state is English');
  await audit(p, 'Loading state'); await shot(p, 'loading.png'); evidence.states.push({ name: 'Plan', state: 'loading' });

  // Owner actions are available without a role switch.
  await p.goto(base); await visible(h(p, 'Plan'));
  await b(p, 'Accept document').click(); const intake = d(p, 'Accept document'); await visible(intake);
  await visible(txt(p, 'Drop a file or choose one')); await p.keyboard.press('Escape'); await gone(intake);
  evidence.ownerActions = true;

  // The routing explainer stays reachable.
  await b(p, 'How this fits together').click(); await visible(txt(p, 'The prototype does not write to the project'));
  for (const cmd of ['/analysis', '/taskboard', '/state', '/test-cases']) await visible(txt(p, cmd));
  await audit(p, 'How this fits together'); evidence.states.push({ name: 'How this fits together', state: 'default' });

  // Theme switch.
  await b(p, 'Plan').click(); await visible(h(p, 'Plan'));
  await p.getByRole('combobox', { name: 'Theme' }).selectOption('dark');
  await audit(p, 'Plan · dark'); await shot(p, 'plan-dark.png');

  // Negative control: the audit catches an unnamed button.
  await p.evaluate(() => { const x = document.createElement('button'); x.id = 'negative-control'; document.body.append(x); });
  await audit(p, 'negative', true);
  await p.evaluate(() => document.getElementById('negative-control').remove());

  // Phone width.
  const phone = await browser.newPage({ ...options, viewport: { width: 390, height: 844 } }); watch(phone);
  await phone.goto(base); await visible(h(phone, 'Plan')); await noOverflow(phone); await shot(phone, 'plan-phone.png', true);

  assert.deepEqual(evidence.errors, []);
  console.log(JSON.stringify({ browser: evidence.browser, axe: evidence.axe, states: evidence.states.length, audits: evidence.audits.filter(a => !a.negative).length, checkedNegative: evidence.audits.some(a => a.negative), map: evidence.map, ownerActions: evidence.ownerActions, errors: evidence.errors }));
} finally {
  await writeFile(new URL('verification.json', dir), JSON.stringify(evidence, null, 2) + '\n');
  await browser?.close(); local.closeAllConnections(); local.close();
}
