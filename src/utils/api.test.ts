import assert from 'node:assert/strict';
import test from 'node:test';
import { SilentApiError, parseApiJson } from './api.ts';

function makeHtmlResponse(status: number, body = '<html><body>Rate limited</body></html>'): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

function makeJsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('parseApiJson returns silentFallback on HTML 429/502/200 responses without throwing', async () => {
  const res429 = makeHtmlResponse(429);
  const out = await parseApiJson(res429, 'Fallback', { silentFallback: { items: [] } });
  assert.deepEqual(out, { items: [] });

  const res502 = makeHtmlResponse(502);
  const out502 = await parseApiJson(res502, 'Fallback', { silentFallback: null });
  assert.equal(out502, null);

  const resSpa = makeHtmlResponse(200);
  const outSpa = await parseApiJson(resSpa, 'Fallback', { silentFallback: { onlineCvs: [] } });
  assert.deepEqual(outSpa, { onlineCvs: [] });
});

test('parseApiJson never throws static-hosting/HTML/VITE_API_BASE_URL/server.ts jargon', async () => {
  const res = makeHtmlResponse(429);
  await assert.rejects(
    () => parseApiJson(res, 'Action temporairement indisponible.'),
    (err: unknown) => {
      assert.ok(err instanceof SilentApiError);
      assert.equal(err.silent, true);
      assert.equal(err.status, 429);
      assert.equal(err.message, 'Action temporairement indisponible.');
      assert.doesNotMatch(err.message, /HTML|VITE_API_BASE_URL|server\.ts|429/i);
      return true;
    }
  );
});

test('parseApiJson handles malformed JSON and HTTP 429 JSON safely', async () => {
  const badJson = new Response('<html>oops', {
    status: 503,
    headers: { 'content-type': 'application/json' },
  });
  const out = await parseApiJson(badJson, 'Fallback', { silentFallback: [] });
  assert.deepEqual(out, []);

  const json429 = makeJsonResponse(429, { error: 'Too many requests' });
  const out429 = await parseApiJson(json429, 'Fallback', { silentFallback: { ok: false } });
  assert.deepEqual(out429, { ok: false });
});

test('parseApiJson sanitizes internal technical JSON errors', async () => {
  const res = makeJsonResponse(500, { error: 'Base PostgreSQL non configurée.' });
  await assert.rejects(
    () => parseApiJson(res, 'Service momentanément indisponible.'),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.equal(err.message, 'Service momentanément indisponible.');
      return true;
    }
  );
});
