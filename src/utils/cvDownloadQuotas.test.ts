import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_DISTINCT_TEMPLATES,
  MAX_DOWNLOADS_PER_TEMPLATE,
  MAX_TOTAL_CV_DOWNLOADS,
  canDownloadWithQuota,
  getDistinctTemplatesUsed,
  getDownloadQuotaStorageKey,
  getTemplateDownloadsRemaining,
  getTemplateDownloadsUsed,
  getTotalDownloadsRemaining,
  getTotalDownloadsUsed,
  incrementTemplateDownload,
  resetTemplateDownloads,
  sanitizeDownloadQuotas,
} from './cvDownloadQuotas';

test('constants enforce 4 per template, 4 distinct models, and 16 total downloads', () => {
  assert.equal(MAX_DOWNLOADS_PER_TEMPLATE, 4);
  assert.equal(MAX_DISTINCT_TEMPLATES, 4);
  assert.equal(MAX_TOTAL_CV_DOWNLOADS, 16);
});

test('fresh quota map allows downloading with full remaining counts', () => {
  const status = canDownloadWithQuota({ templateId: 'mathew-gold', quotas: {} });
  assert.equal(status.ok, true);
  assert.equal(status.reason, undefined);
  assert.equal(status.bypassed, false);
  assert.equal(status.templateUsed, 0);
  assert.equal(status.templateRemaining, 4);
  assert.equal(status.totalUsed, 0);
  assert.equal(status.totalRemaining, 16);
});

test('blocks a single template after exactly 4 downloads while other templates remain usable', () => {
  let quotas = {};
  for (let i = 0; i < 4; i++) {
    assert.equal(canDownloadWithQuota({ templateId: 'mathew-gold', quotas }).ok, true);
    quotas = incrementTemplateDownload(quotas, 'mathew-gold');
  }

  const blocked = canDownloadWithQuota({ templateId: 'mathew-gold', quotas });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'template_limit');
  assert.equal(blocked.templateUsed, 4);
  assert.equal(blocked.templateRemaining, 0);
  assert.equal(blocked.totalUsed, 4);
  assert.equal(blocked.totalRemaining, 12);

  const other = canDownloadWithQuota({ templateId: 'jonathan-navy', quotas });
  assert.equal(other.ok, true);
  assert.equal(other.templateRemaining, 4);
  assert.equal(other.totalRemaining, 12);
});

test('blocks all templates once 16 total downloads are reached', () => {
  const quotas = {
    'mathew-gold': 4,
    'jonathan-navy': 4,
    'jon-waves': 4,
    'hanif-amber': 4,
  };

  assert.equal(getTotalDownloadsUsed(quotas), 16);
  assert.equal(getTotalDownloadsRemaining(quotas), 0);

  const blockedNew = canDownloadWithQuota({ templateId: 'crimson-tabs', quotas });
  assert.equal(blockedNew.ok, false);
  assert.equal(blockedNew.reason, 'total_limit');
  assert.equal(blockedNew.templateRemaining, 4);
  assert.equal(blockedNew.totalRemaining, 0);
});

test('blocks a 5th distinct template while allowing up to 4 downloads on each of the 4 started models', () => {
  const quotas = {
    'mathew-gold': 1,
    'jonathan-navy': 1,
    'jon-waves': 1,
    'hanif-amber': 1,
  };

  assert.equal(getDistinctTemplatesUsed(quotas), 4);
  assert.equal(getTotalDownloadsUsed(quotas), 4);

  const fifth = canDownloadWithQuota({ templateId: 'crimson-tabs', quotas });
  assert.equal(fifth.ok, false);
  assert.equal(fifth.reason, 'model_limit');
  assert.equal(fifth.distinctUsed, 4);
  assert.equal(fifth.maxModels, 4);

  const existing = canDownloadWithQuota({ templateId: 'mathew-gold', quotas });
  assert.equal(existing.ok, true);
  assert.equal(existing.templateRemaining, 3);
  assert.equal(existing.totalRemaining, 12);
});

test('admin bypasses both per-template and total download caps', () => {
  const quotas = {
    'mathew-gold': 4,
    'jonathan-navy': 4,
    'jon-waves': 4,
    'hanif-amber': 4,
  };

  const adminStatus = canDownloadWithQuota({
    templateId: 'mathew-gold',
    quotas,
    isAdmin: true,
  });
  assert.equal(adminStatus.ok, true);
  assert.equal(adminStatus.bypassed, true);
});

test('incrementTemplateDownload and resetTemplateDownloads are immutable', () => {
  const initial = { 'mathew-gold': 2 };
  const incremented = incrementTemplateDownload(initial, 'mathew-gold');
  assert.equal(getTemplateDownloadsUsed(initial, 'mathew-gold'), 2);
  assert.equal(getTemplateDownloadsUsed(incremented, 'mathew-gold'), 3);
  assert.equal(getTemplateDownloadsRemaining(incremented, 'mathew-gold'), 1);

  const reset = resetTemplateDownloads(incremented, 'mathew-gold');
  assert.equal(getTemplateDownloadsUsed(incremented, 'mathew-gold'), 3);
  assert.equal(getTemplateDownloadsUsed(reset, 'mathew-gold'), 0);
  assert.equal(getTemplateDownloadsRemaining(reset, 'mathew-gold'), 4);
});

test('sanitizeDownloadQuotas ignores invalid, negative, and non-finite entries', () => {
  assert.deepEqual(sanitizeDownloadQuotas(null), {});
  assert.deepEqual(sanitizeDownloadQuotas(['bad']), {});
  assert.deepEqual(
    sanitizeDownloadQuotas({
      'mathew-gold': 2.9,
      'bad-neg': -3,
      'bad-zero': 0,
      'bad-nan': Number.NaN,
      'bad-str': 'abc',
      '': 2,
    }),
    { 'mathew-gold': 2 }
  );
});

test('storage key scopes cleanly per user or guest', () => {
  assert.equal(getDownloadQuotaStorageKey(null), 'wmcv.cv_download_quotas.guest');
  assert.equal(getDownloadQuotaStorageKey('  '), 'wmcv.cv_download_quotas.guest');
  assert.equal(getDownloadQuotaStorageKey('usr_42'), 'wmcv.cv_download_quotas.usr_42');
});
