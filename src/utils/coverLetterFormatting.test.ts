import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLetterHistory,
  getZoneLabel,
  parseRichHtmlToRuns,
  pushLetterHistory,
  redoLetterHistory,
  sanitizeLetterRichHtml,
  stripHtmlToPlainText,
  transformTextCase,
  undoLetterHistory,
  updateLetterZoneContent,
  updateLetterZoneStyle,
} from './coverLetterFormatting.ts';
import { buildDefaultCoverLetter } from './coverLetterHelpers.ts';

test('sanitizeLetterRichHtml strips scripts and event handlers while keeping safe formatting', () => {
  const dirty =
    '<b onclick="alert(1)">Important</b> <script>window.evil()</script><span style="color: #0B56A4; background-image: url(x)">bleu</span><font color="#DC143C">rouge</font><img src=x onerror=alert(2)>';
  const clean = sanitizeLetterRichHtml(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean.includes('<img'), false);
  assert.equal(clean.includes('url('), false);
  assert.match(clean, /<b>Important<\/b>/);
  assert.match(clean, /<span style="color: #0B56A4">bleu<\/span>/);
  assert.match(clean, /<span style="color: #DC143C">rouge<\/span>/);
});

test('stripHtmlToPlainText normalizes formatted paragraphs and bullet lists cleanly', () => {
  const html = '<p>Bonjour <b>Madame</b>,</p><ul><li>Point un</li><li>Point deux</li></ul>';
  assert.equal(stripHtmlToPlainText(html), 'Bonjour Madame,\n- Point un\n- Point deux');
});

test('parseRichHtmlToRuns extracts bold, italic, underline, color and highlight runs', () => {
  const runs = parseRichHtmlToRuns(
    'Normal <b>gras</b> <i style="color: #0B56A4">bleu italique</i> <mark>surligné</mark>'
  );
  assert.ok(runs.some((r) => r.text === 'gras' && r.bold === true));
  assert.ok(
    runs.some(
      (r) => r.text === 'bleu italique' && r.italic === true && r.color === '#0B56A4'
    )
  );
  assert.ok(runs.some((r) => r.text === 'surligné' && r.highlight === '#FEF08A'));
});

test('transformTextCase supports French uppercase, lowercase and title case', () => {
  assert.equal(transformTextCase('école supérieure', 'upper'), 'ÉCOLE SUPÉRIEURE');
  assert.equal(transformTextCase('DIRECTEUR TECHNIQUE', 'lower'), 'directeur technique');
  assert.equal(transformTextCase('chef de projet-produit', 'title'), 'Chef De Projet-Produit');
});

test('zone content and style updates remain immutable and preserve sibling fields', () => {
  const base = buildDefaultCoverLetter(undefined, { id: 'lm-fmt-1' });
  const updated = updateLetterZoneContent(base, 'hook', 'Accroche modifiée', '<b>Accroche</b> modifiée');
  assert.equal(updated.content.hook, 'Accroche modifiée');
  assert.equal(updated.richZones?.hook, '<b>Accroche</b> modifiée');
  assert.notEqual(base.content.hook, updated.content.hook);

  const styled = updateLetterZoneStyle(updated, 'hook', { bold: true, align: 'justify' });
  assert.equal(styled.zoneStyles?.hook?.bold, true);
  assert.equal(styled.zoneStyles?.hook?.align, 'justify');

  const cleared = updateLetterZoneStyle(styled, 'hook', { bold: undefined, align: undefined });
  assert.equal(cleared.zoneStyles, undefined);
});

test('getZoneLabel maps built-in and extra paragraph keys cleanly', () => {
  assert.equal(getZoneLabel('object'), 'Objet');
  assert.equal(getZoneLabel('hook'), 'Paragraphe 1 · Accroche');
  assert.equal(getZoneLabel('extra:0'), 'Paragraphe 4');
  assert.equal(getZoneLabel('extra:2'), 'Paragraphe 6');
});

test('undo/redo history stack navigates cleanly without mutating past states', () => {
  const l0 = buildDefaultCoverLetter(undefined, { id: 'lm-h' });
  const l1 = updateLetterZoneContent(l0, 'object', 'Objet 1');
  const l2 = updateLetterZoneContent(l1, 'object', 'Objet 2');

  let history = createLetterHistory(l0);
  history = pushLetterHistory(history, l1);
  history = pushLetterHistory(history, l2);
  assert.equal(history.present.meta.objectLine, 'Objet 2');

  history = undoLetterHistory(history);
  assert.equal(history.present.meta.objectLine, 'Objet 1');

  history = undoLetterHistory(history);
  assert.equal(history.present.meta.objectLine, l0.meta.objectLine);

  history = redoLetterHistory(history);
  assert.equal(history.present.meta.objectLine, 'Objet 1');
});
