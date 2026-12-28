import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CV_DOCUMENT } from '../data/defaultData';
import type { CVDocument, OnlineCVRecord } from '../types/wemantche';
import {
  canUseOnlineTheme,
  getOnlineThemeUnlockId,
  getOnlineThemeUsageMap,
  isOnlineThemeUnlockedForUser,
  MAX_ONLINE_CVS_PER_THEME,
} from './onlineCvTemplates';

function makeCv(overrides: Partial<CVDocument>): CVDocument {
  return {
    ...INITIAL_CV_DOCUMENT,
    id: overrides.id || 'cv_1',
    docTitle: overrides.docTitle || 'CV Test',
    ...overrides,
  };
}

function makeOnlineRecord(cvId: string, slug: string): OnlineCVRecord {
  return {
    id: `ocv_${cvId}`,
    cvId,
    slug,
    title: slug,
    isPublic: true,
    showContact: true,
    allowPdfDownload: true,
    isOpenToWork: false,
    availabilityStatus: 'immediate',
    preferredWorkModes: [],
    experienceYears: null,
    targetSector: null,
    salaryExpectation: null,
    viewsCount: 0,
    publishedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

test('single-use rule constant is strictly 1 online CV per theme', () => {
  assert.equal(MAX_ONLINE_CVS_PER_THEME, 1);
  assert.equal(getOnlineThemeUnlockId('agency-yellow'), 'online-agency-yellow');
});

test('untouched print-only CVs without portfolioTheme or OnlineCVRecord do not block default theme', () => {
  const cv = makeCv({ id: 'cv_paper', portfolioTheme: undefined });
  const usage = getOnlineThemeUsageMap([cv], new Map());
  assert.equal(usage.get('agency-yellow')?.length, 0);
  assert.equal(
    canUseOnlineTheme({
      themeId: 'agency-yellow',
      cvList: [cv],
      onlineByCvId: new Map(),
      isAdmin: false,
    }).ok,
    true
  );
});

test('published or explicitly themed CVs occupy their theme and block reuse for non-admins', () => {
  const cv1 = makeCv({ id: 'cv_1', docTitle: 'Mon Portfolio', portfolioTheme: 'designer-amber' });
  const cv2 = makeCv({ id: 'cv_2', docTitle: 'CV Publié' }); // no explicit portfolioTheme -> resolves to agency-yellow
  const onlineMap = new Map<string, OnlineCVRecord>([['cv_2', makeOnlineRecord('cv_2', 'cv-publie')]]);

  const amberCheck = canUseOnlineTheme({
    themeId: 'designer-amber',
    cvList: [cv1, cv2],
    onlineByCvId: onlineMap,
    isAdmin: false,
  });
  assert.equal(amberCheck.ok, false);
  assert.equal(amberCheck.usedBy[0].id, 'cv_1');

  const yellowCheck = canUseOnlineTheme({
    themeId: 'agency-yellow',
    cvList: [cv1, cv2],
    onlineByCvId: onlineMap,
    isAdmin: false,
  });
  assert.equal(yellowCheck.ok, false);
  assert.equal(yellowCheck.usedBy[0].id, 'cv_2');

  // Excluding the same CV allows keeping its own theme while editing
  const selfCheck = canUseOnlineTheme({
    themeId: 'designer-amber',
    cvList: [cv1, cv2],
    onlineByCvId: onlineMap,
    isAdmin: false,
    excludeCvId: 'cv_1',
  });
  assert.equal(selfCheck.ok, true);

  // Admins bypass the 1-use restriction
  const adminCheck = canUseOnlineTheme({
    themeId: 'designer-amber',
    cvList: [cv1, cv2],
    onlineByCvId: onlineMap,
    isAdmin: true,
  });
  assert.equal(adminCheck.ok, true);
});

test('unlock logic supports admin, free, purchased credits, and Pass Portfolio starter theme', () => {
  assert.equal(
    isOnlineThemeUnlockedForUser({
      themeId: 'designer-amber',
      priceCredits: 100,
      unlockedIds: [],
      isAdmin: false,
      hasActiveOnlineCvPass: true,
    }),
    false
  );

  assert.equal(
    isOnlineThemeUnlockedForUser({
      themeId: 'agency-yellow',
      priceCredits: 100,
      unlockedIds: [],
      isAdmin: false,
      hasActiveOnlineCvPass: true,
    }),
    true
  );

  assert.equal(
    isOnlineThemeUnlockedForUser({
      themeId: 'designer-amber',
      priceCredits: 100,
      unlockedIds: ['online-designer-amber'],
      isAdmin: false,
      hasActiveOnlineCvPass: false,
    }),
    true
  );

  assert.equal(
    isOnlineThemeUnlockedForUser({
      themeId: 'uiux-sunny',
      priceCredits: 100,
      unlockedIds: [],
      isAdmin: true,
      hasActiveOnlineCvPass: false,
    }),
    true
  );
});
