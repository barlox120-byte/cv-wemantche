import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAdminActivitySeries,
  isValidAdminRole,
  parseCreditAdjustment,
  sanitizeForExport,
  validateAdminSelfAction,
} from './adminQueries.ts';

test('isValidAdminRole accepts only utilisateur or administrateur', () => {
  assert.equal(isValidAdminRole('utilisateur'), true);
  assert.equal(isValidAdminRole('administrateur'), true);
  assert.equal(isValidAdminRole('superadmin'), false);
  assert.equal(isValidAdminRole(''), false);
  assert.equal(isValidAdminRole(null), false);
});

test('validateAdminSelfAction blocks self-demote, self-suspend, and self-delete', () => {
  const adminId = 'admin-uuid-1';
  assert.equal(
    validateAdminSelfAction({ actorId: adminId, targetUserId: adminId, isDelete: true }).ok,
    false
  );
  assert.equal(
    validateAdminSelfAction({ actorId: adminId, targetUserId: adminId, nextSuspended: true }).ok,
    false
  );
  assert.equal(
    validateAdminSelfAction({ actorId: adminId, targetUserId: adminId, nextRole: 'utilisateur' }).ok,
    false
  );
  // Safe self update (e.g. name change) or acting on another user is allowed
  assert.equal(
    validateAdminSelfAction({ actorId: adminId, targetUserId: adminId, nextRole: 'administrateur' }).ok,
    true
  );
  assert.equal(
    validateAdminSelfAction({ actorId: adminId, targetUserId: 'other-user-2', isDelete: true }).ok,
    true
  );
});

test('parseCreditAdjustment enforces non-zero bounded integers', () => {
  assert.deepEqual(parseCreditAdjustment(250), { ok: true, amount: 250 });
  assert.deepEqual(parseCreditAdjustment(-50), { ok: true, amount: -50 });
  assert.equal(parseCreditAdjustment(0).ok, false);
  assert.equal(parseCreditAdjustment(12.5).ok, false);
  assert.equal(parseCreditAdjustment(200000).ok, false);
  assert.equal(parseCreditAdjustment('abc').ok, false);
});

test('sanitizeForExport strips password, token, otp, and ip hashes recursively', () => {
  const input = {
    users: [
      {
        id: 'u1',
        email: 'admincv@wemantche.com',
        password_hash: '$2y$10$secret',
        passwordHash: 'scrypt:secret',
        nested: {
          tokenHash: 'tok',
          ip_hash: 'ip',
          safeField: 'visible',
        },
      },
    ],
    secret: 'top-secret',
  };
  const cleaned = sanitizeForExport(input) as any;
  assert.equal(cleaned.secret, undefined);
  assert.equal(cleaned.users[0].password_hash, undefined);
  assert.equal(cleaned.users[0].passwordHash, undefined);
  assert.equal(cleaned.users[0].nested.tokenHash, undefined);
  assert.equal(cleaned.users[0].nested.ip_hash, undefined);
  assert.equal(cleaned.users[0].nested.safeField, 'visible');
});

test('buildAdminActivitySeries aggregates users, CVs, and revenue over UTC day buckets', () => {
  const now = new Date('2026-12-22T12:00:00.000Z');
  const series = buildAdminActivitySeries(
    3,
    ['2026-12-20T08:00:00Z', '2026-12-22T01:00:00Z', '2026-12-22T09:00:00Z'],
    ['2026-12-21T10:00:00Z'],
    [{ date: '2026-12-22T10:00:00Z', amountXof: 2500 }],
    now
  );
  assert.equal(series.length, 3);
  assert.deepEqual(series[0], { date: '2026-12-20', users: 1, cvs: 0, revenueXof: 0 });
  assert.deepEqual(series[1], { date: '2026-12-21', users: 0, cvs: 1, revenueXof: 0 });
  assert.deepEqual(series[2], { date: '2026-12-22', users: 2, cvs: 0, revenueXof: 2500 });
});
