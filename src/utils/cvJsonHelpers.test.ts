import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CV_DOCUMENT } from '../data/defaultData';
import {
  applyStructuredJsonToCv,
  cvDocumentToStructuredJson,
  parseStructuredJsonString,
  validateAndNormalizeStructuredJson,
} from './cvJsonHelpers';

test('cvDocumentToStructuredJson strips internal IDs and template metadata', () => {
  const payload = cvDocumentToStructuredJson(INITIAL_CV_DOCUMENT);
  assert.equal(payload.personal.fullName, INITIAL_CV_DOCUMENT.personal.fullName);
  assert.equal('templateId' in (payload as object), false);
  assert.equal('sectionOrder' in (payload as object), false);
  assert.equal(
    payload.experiences.every((e) => !('id' in (e as object))),
    true
  );
});

test('validateAndNormalizeStructuredJson clamps skill levels and rejects missing personal', () => {
  const bad = validateAndNormalizeStructuredJson({ docTitle: 'X' });
  assert.equal(bad.ok, false);

  const ok = validateAndNormalizeStructuredJson({
    docTitle: 'CV Dev',
    personal: { fullName: 'Amina Koné', title: 'Ingénieure Data' },
    skills: [{ name: 'Python', level: 9 }, { name: 'SQL', level: 0 }],
    achievements: ['Prix Data 2025', '   '],
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.payload.skills[0].level, 5);
    assert.equal(ok.payload.skills[1].level, 4);
    assert.deepEqual(ok.payload.achievements, ['Prix Data 2025']);
  }
});

test('parseStructuredJsonString reports syntax error cleanly', () => {
  const res = parseStructuredJsonString('{ invalid');
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.match(res.error, /JSON invalide/i);
  }
});

test('applyStructuredJsonToCv preserves visual settings and unhides populated sections', () => {
  const base = {
    ...INITIAL_CV_DOCUMENT,
    templateId: 'jonathan-navy',
    accentOverride: '#12395B',
    hiddenSections: ['certifications' as const],
  };
  const updated = applyStructuredJsonToCv(base, {
    ...cvDocumentToStructuredJson(base),
    certifications: [{ title: 'AWS Solutions Architect', issuer: 'Amazon', year: '2025' }],
  });

  assert.equal(updated.id, base.id);
  assert.equal(updated.templateId, 'jonathan-navy');
  assert.equal(updated.accentOverride, '#12395B');
  assert.equal(updated.hiddenSections.includes('certifications'), false);
  assert.equal(updated.certifications.length, 1);
  assert.ok(updated.certifications[0].id.startsWith('cert_'));
});
