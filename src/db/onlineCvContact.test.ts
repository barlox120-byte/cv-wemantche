import test from 'node:test';
import assert from 'node:assert/strict';
import { getPgErrorCode } from './queries';
import { createPublicContactMessageDb, ensureOnlineCvEngagementTablesDb } from './queries';
import type { WemantcheDatabase } from './index';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function makeSelectChain(rows: unknown[]) {
  const chain: Record<string, unknown> = {
    from: () => chain,
    where: () => chain,
    limit: async () => rows,
    then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
      Promise.resolve(rows).then(resolve, reject),
  };
  return chain;
}

test('getPgErrorCode extracts direct and nested cause PostgreSQL codes', () => {
  assert.equal(getPgErrorCode({ code: '23502' }), '23502');
  assert.equal(getPgErrorCode({ cause: { code: '42883' } }), '42883');
  assert.equal(getPgErrorCode(new Error('plain error')), null);
});

test('ensureOnlineCvEngagementTablesDb retries without gen_random_uuid on 42883 and succeeds', async () => {
  const executedSql: string[] = [];
  const fakeDb = {
    execute: async (query: { queryChunks?: Array<{ value?: string[] | string }> } | string) => {
      const sqlText =
        typeof query === 'string'
          ? query
          : JSON.stringify(query);
      executedSql.push(sqlText);
      if (sqlText.includes('to_regclass')) {
        return { rows: [{ reg: null }] };
      }
      if (sqlText.includes('format_type')) {
        return { rows: [{ col_type: 'uuid' }] };
      }
      if (sqlText.includes('DEFAULT gen_random_uuid()')) {
        const err = new Error('function gen_random_uuid() does not exist') as Error & { code: string };
        err.code = '42883';
        throw err;
      }
      return { rows: [] };
    },
  } as unknown as WemantcheDatabase;

  await ensureOnlineCvEngagementTablesDb(fakeDb);
  const msgCreateWithoutDefault = executedSql.some(
    (s) => s.includes('CREATE TABLE IF NOT EXISTS online_cv_messages') && !s.includes('DEFAULT gen_random_uuid()')
  );
  const evCreateWithoutDefault = executedSql.some(
    (s) => s.includes('CREATE TABLE IF NOT EXISTS online_cv_events') && !s.includes('DEFAULT gen_random_uuid()')
  );
  assert.equal(msgCreateWithoutDefault, true);
  assert.equal(evCreateWithoutDefault, true);
});

test('createPublicContactMessageDb passes explicit UUIDs and survives online_cv_events insert failure', async () => {
  const insertedPayloads: Array<{ table: string; values: Record<string, unknown> }> = [];
  let selectCall = 0;

  const fakeDb = {
    execute: async () => ({ rows: [{ reg: 'exists' }] }),
    select: () => {
      selectCall += 1;
      if (selectCall === 1) {
        return makeSelectChain([
          {
            id: '11111111-1111-4111-8111-111111111111',
            userId: '22222222-2222-4222-8222-222222222222',
            title: 'Portfolio Mevi',
            isPublic: true,
            showContact: true,
            snapshot: { personal: { email: 'owner@example.com', fullName: 'Mevi' } },
          },
        ]);
      }
      if (selectCall === 2) {
        return makeSelectChain([{ count: 0 }]);
      }
      return makeSelectChain([{ email: 'owner@example.com', fullName: 'Mevi Jean Benoise' }]);
    },
    insert: () => ({
      values: async (vals: Record<string, unknown>) => {
        if ('eventType' in vals) {
          insertedPayloads.push({ table: 'online_cv_events', values: vals });
          throw Object.assign(new Error('permission denied for table online_cv_events'), { code: '42501' });
        }
        insertedPayloads.push({ table: 'online_cv_messages', values: vals });
        return [];
      },
    }),
  } as unknown as WemantcheDatabase;

  const result = await createPublicContactMessageDb(fakeDb, 'mevi-jean-benoise', {
    senderName: 'Recruteur Test',
    senderEmail: 'recruteur@example.com',
    company: 'Acme',
    subject: 'Entretien',
    message: 'Bonjour, nous souhaitons échanger au sujet de votre profil.',
    ipHash: 'abc123',
    source: 'direct',
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.match(result.messageId, UUID_RE);
    assert.equal(result.ownerEmail, 'owner@example.com');
  }
  assert.equal(insertedPayloads.length, 2);
  assert.equal(insertedPayloads[0].table, 'online_cv_messages');
  assert.match(String(insertedPayloads[0].values.id), UUID_RE);
  assert.equal(insertedPayloads[1].table, 'online_cv_events');
  assert.match(String(insertedPayloads[1].values.id), UUID_RE);
});
