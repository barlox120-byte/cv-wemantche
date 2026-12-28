import test from 'node:test';
import assert from 'node:assert/strict';
import { formatNavHash, parseNavHash } from './navPersistence';

test('parseNavHash ignores non-route in-page anchors', () => {
  assert.equal(parseNavHash(''), null);
  assert.equal(parseNavHash('#accueil'), null);
  assert.equal(parseNavHash('#pf-hero'), null);
  assert.equal(parseNavHash('#pf-contact'), null);
  assert.equal(parseNavHash('#/unknown-route'), null);
});

test('parseNavHash and formatNavHash round-trip public routes and legal tabs', () => {
  assert.deepEqual(parseNavHash('#/'), { route: 'home' });
  assert.equal(
    formatNavHash({ route: 'home', dashboardTab: 'overview', studioSubTab: 'editor' }),
    ''
  );

  assert.deepEqual(parseNavHash('#/templates'), { route: 'templates' });
  assert.equal(
    formatNavHash({ route: 'templates', dashboardTab: 'overview', studioSubTab: 'editor' }),
    '#/templates'
  );

  assert.deepEqual(parseNavHash('#/talents'), { route: 'talents' });
  assert.equal(
    formatNavHash({ route: 'talents', dashboardTab: 'overview', studioSubTab: 'editor' }),
    '#/talents'
  );

  assert.deepEqual(parseNavHash('#/login'), { route: 'login' });
  assert.deepEqual(parseNavHash('#/legal'), { route: 'legal', legalTab: 'mentions' });
  assert.deepEqual(parseNavHash('#/legal/cgv'), { route: 'legal', legalTab: 'cgv' });
  assert.equal(
    formatNavHash({
      route: 'legal',
      dashboardTab: 'overview',
      studioSubTab: 'editor',
      legalTab: 'confidentialite',
    }),
    '#/legal/confidentialite'
  );
});

test('parseNavHash and formatNavHash round-trip all workspace tabs and studio sub-tabs', () => {
  assert.deepEqual(parseNavHash('#/workspace/letter'), {
    route: 'workspace',
    dashboardTab: 'letter',
    studioSubTab: 'editor',
  });
  assert.equal(
    formatNavHash({ route: 'workspace', dashboardTab: 'letter', studioSubTab: 'editor' }),
    '#/workspace/letter'
  );

  assert.deepEqual(parseNavHash('#/workspace/studio/interview'), {
    route: 'workspace',
    dashboardTab: 'studio',
    studioSubTab: 'interview',
  });
  assert.equal(
    formatNavHash({ route: 'workspace', dashboardTab: 'studio', studioSubTab: 'interview' }),
    '#/workspace/studio/interview'
  );

  assert.deepEqual(parseNavHash('#/workspace/credits'), {
    route: 'workspace',
    dashboardTab: 'credits',
    studioSubTab: 'editor',
  });
  assert.deepEqual(parseNavHash('#/workspace/online-cv'), {
    route: 'workspace',
    dashboardTab: 'online-cv',
    studioSubTab: 'editor',
  });
});
