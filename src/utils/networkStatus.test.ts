import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OFFLINE_MESSAGE,
  formatApiErrorMessage,
  isNetworkOfflineError,
} from './networkStatus.ts';

test('OFFLINE_MESSAGE matches required French wording', () => {
  assert.equal(OFFLINE_MESSAGE, 'Environnement déconnecté');
});

test('isNetworkOfflineError detects common browser disconnect errors', () => {
  assert.equal(isNetworkOfflineError(new TypeError('Failed to fetch')), true);
  assert.equal(
    isNetworkOfflineError(new Error('net::ERR_INTERNET_DISCONNECTED')),
    true
  );
  assert.equal(
    isNetworkOfflineError(new Error('NetworkError when attempting to fetch resource.')),
    true
  );
  assert.equal(isNetworkOfflineError(new Error('Load failed')), true);
  assert.equal(isNetworkOfflineError(new Error('Network request failed')), true);
  assert.equal(isNetworkOfflineError('ERR_INTERNET_DISCONNECTED'), true);
  assert.equal(isNetworkOfflineError(new Error(OFFLINE_MESSAGE)), true);
});

test('isNetworkOfflineError ignores regular application errors', () => {
  assert.equal(isNetworkOfflineError(new Error('Mot de passe invalide')), false);
  assert.equal(isNetworkOfflineError(new Error('HTTP 500')), false);
  assert.equal(isNetworkOfflineError(null), false);
});

test('formatApiErrorMessage returns Environnement déconnecté for network errors', () => {
  assert.equal(
    formatApiErrorMessage(new TypeError('Failed to fetch'), 'Erreur par défaut'),
    OFFLINE_MESSAGE
  );
  assert.equal(
    formatApiErrorMessage(new Error('Slug déjà utilisé'), 'Erreur par défaut'),
    'Slug déjà utilisé'
  );
  assert.equal(formatApiErrorMessage(undefined, 'Erreur par défaut'), 'Erreur par défaut');
});
