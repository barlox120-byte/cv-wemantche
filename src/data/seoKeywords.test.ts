import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_SEO_KEYWORDS,
  COMPETITOR_PROFILES,
  SEO_KEYWORD_CLUSTERS,
  SEO_KEYWORD_COUNT,
  getRouteKeywords,
} from './seoKeywords.ts';

test('SEO keyword matrix reaches 1000 unique deduplicated keywords', () => {
  assert.equal(SEO_KEYWORD_COUNT, 1000);
  assert.equal(ALL_SEO_KEYWORDS.length, 1000);
  const uniqueLower = new Set(ALL_SEO_KEYWORDS.map((k) => k.toLowerCase()));
  assert.equal(uniqueLower.size, 1000);
  assert.ok(ALL_SEO_KEYWORDS.every((k) => k.trim().length >= 5));
});

test('SEO matrix covers all 21 researched competitors and major clusters', () => {
  assert.equal(COMPETITOR_PROFILES.length, 21);
  for (const name of [
    'CVDesignR',
    'Canva',
    'Zety',
    'MonCVParfait',
    'DoYouBuzz',
    'CV.fr',
    'LiveCareer',
    'Novoresume',
    'Resume.io',
    'Kickresume',
    'Enhancv',
    'FlowCV',
    'Europass',
    'Jobscan',
    'Resume Worded',
    'SkillSyncer',
    'Rezi',
    'Teal',
    'ChapChapCV',
    'CVKadia',
    'MonCeve',
  ]) {
    assert.ok(
      SEO_KEYWORD_CLUSTERS.competitors.some((k) => k.includes(name)),
      `Concurrent manquant : ${name}`
    );
  }
  assert.ok(getRouteKeywords('home').includes('alternative CVDesignR'));
  assert.ok(getRouteKeywords('templates').includes('modèle CV ATS'));
  assert.ok(getRouteKeywords('talents').includes('portfolio'));
});
