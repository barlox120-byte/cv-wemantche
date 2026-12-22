import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCreditAdjustmentLabel,
  computeCreditDelta,
  CREDIT_VALUE_XOF,
  projectCreditBalance,
} from './adminCredits';

test('computeCreditDelta converts FCFA sums accurately using 1 credit = 10 FCFA', () => {
  assert.equal(CREDIT_VALUE_XOF, 10);

  const exact = computeCreditDelta({ mode: 'add', unit: 'xof', rawInput: '2 500' });
  assert.equal(exact.ok, true);
  if (exact.ok) {
    assert.equal(exact.credits, 250);
    assert.equal(exact.delta, 250);
    assert.equal(exact.amountXof, 2500);
    assert.equal(exact.remainderXof, 0);
  }

  const withRemainder = computeCreditDelta({ mode: 'remove', unit: 'xof', rawInput: '255' });
  assert.equal(withRemainder.ok, true);
  if (withRemainder.ok) {
    assert.equal(withRemainder.credits, 25);
    assert.equal(withRemainder.delta, -25);
    assert.equal(withRemainder.amountXof, 250);
    assert.equal(withRemainder.remainderXof, 5);
  }
});

test('computeCreditDelta validates credit integers, minimums, and maximum bounds', () => {
  assert.equal(computeCreditDelta({ mode: 'add', unit: 'credits', rawInput: '100' }).ok, true);
  assert.equal(computeCreditDelta({ mode: 'add', unit: 'credits', rawInput: '12.5' }).ok, false);
  assert.equal(computeCreditDelta({ mode: 'add', unit: 'credits', rawInput: '0' }).ok, false);
  assert.equal(computeCreditDelta({ mode: 'add', unit: 'xof', rawInput: '5' }).ok, false);
  assert.equal(computeCreditDelta({ mode: 'add', unit: 'credits', rawInput: '150000' }).ok, false);
  assert.equal(computeCreditDelta({ mode: 'add', unit: 'xof', rawInput: '2000000' }).ok, false);
});

test('projectCreditBalance never drops below zero', () => {
  assert.equal(projectCreditBalance(100, 50), 150);
  assert.equal(projectCreditBalance(40, -100), 0);
  assert.equal(projectCreditBalance(25, -10), 15);
});

test('buildCreditAdjustmentLabel appends FCFA amount without duplicating it', () => {
  const withXof = buildCreditAdjustmentLabel({
    mode: 'add',
    unit: 'xof',
    credits: 200,
    amountXof: 2000,
    customLabel: 'Prime client',
  });
  assert.match(withXof, /Prime client/);
  assert.match(withXof, /2\s?000 FCFA/);

  const alreadyHasXof = buildCreditAdjustmentLabel({
    mode: 'add',
    unit: 'xof',
    credits: 200,
    amountXof: 2000,
    customLabel: 'Rechargement 2 000 FCFA',
  });
  assert.equal(alreadyHasXof, 'Rechargement 2 000 FCFA');

  const removeDefault = buildCreditAdjustmentLabel({
    mode: 'remove',
    unit: 'credits',
    credits: 30,
    amountXof: 300,
    customLabel: '   ',
  });
  assert.equal(removeDefault, 'Retrait administrateur');
});
