import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import { eq, and, isNull } from 'drizzle-orm';
import { getDb, getPool } from '../db/index.ts';
import {
  getUserActiveEntitlementsDb,
  listUserUnlockedTemplatesDb,
} from '../db/adminQueries.ts';
import { mcpApiTokens } from '../db/schema.ts';
import {
  consumeOAuthJtiDb,
  createMcpTokenDb,
  ensureMcpTablesDb,
  findUserByEmail,
  formatMcpDbErrorMessage,
  hashMcpToken,
  isMissingMcpSchemaError,
} from '../db/queries.ts';
import { getSessionSecret, verifyPassword } from '../lib/auth.ts';
import type { McpTokenScope } from '../types/wemantche.ts';
import { MCP_ACCESS_BLOCKED_MESSAGE } from './mcpSuiteTools.ts';

const ALLOWED_REDIRECT_HOSTS = ['chatgpt.com', 'chat.openai.com', 'openai.com', 'claude.ai'];
const oauthRateBuckets = new Map<string, { count: number; resetAt: number }>();
const oauthFailedLoginBuckets = new Map<string, { count: number; resetAt: number }>();

function checkBucketLimit(
  map: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (map.size > 4000) {
    for (const [k, b] of map.entries()) {
      if (b.resetAt <= now) map.delete(k);
    }
  }
  const existing = map.get(key);
  if (!existing || existing.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getBucketRetryAfter(
  map: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxRequests: number
): number {
  const existing = map.get(key);
  if (!existing) return 0;
  const now = Date.now();
  if (existing.resetAt <= now) {
    map.delete(key);
    return 0;
  }
  return existing.count >= maxRequests ? Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) : 0;
}

function getClientIpKey(req: Request): string {
  const raw = req.ip || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  return raw.slice(0, 80);
}

function resolvePublicBaseUrl(req: Request): string {
  const explicit = (process.env.MCP_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  if (explicit && /^https?:\/\//i.test(explicit)) return explicit;
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl) && !/MY_APP_URL/i.test(appUrl)) return appUrl;
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function isRequestHttps(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return forwardedProto === 'https' || req.secure;
}

function isAllowedRedirectUri(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 600) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.hash) return false;
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1') {
    if (process.env.NODE_ENV === 'production') return false;
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  }
  if (parsed.protocol !== 'https:') return false;
  return ALLOWED_REDIRECT_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );
}

function deriveKey(purpose: string): Buffer {
  return crypto.createHash('sha256').update(`${getSessionSecret()}:mcp-oauth:${purpose}`).digest();
}

function deriveClientSecret(clientId: string): string {
  return `wmc_cs_${crypto
    .createHmac('sha256', deriveKey('client-secret'))
    .update(clientId)
    .digest('base64url')}`;
}

function extractClientCredentials(req: Request): { clientId: string; clientSecret: string } {
  let clientId = String(req.body?.client_id || '').trim();
  let clientSecret = String(req.body?.client_secret || '').trim();
  if (!clientId) {
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
    if (authHeader.toLowerCase().startsWith('basic ')) {
      try {
        const decoded = Buffer.from(authHeader.slice(6).trim(), 'base64').toString('utf8');
        const colonIdx = decoded.indexOf(':');
        if (colonIdx > 0) {
          clientId = decodeURIComponent(decoded.slice(0, colonIdx));
          clientSecret = decodeURIComponent(decoded.slice(colonIdx + 1));
        }
      } catch {
        // ignore malformed Basic header
      }
    }
  }
  return { clientId, clientSecret };
}

function signClientId(clientName: string, redirectUris: string[]): string {
  const payload = {
    n: (clientName.trim() || 'ChatGPT').slice(0, 80),
    r: redirectUris,
    t: Math.floor(Date.now() / 1000),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', deriveKey('client-id'))
    .update(encoded)
    .digest('base64url');
  return `wmc_cid_${encoded}.${sig}`;
}

function verifyClientId(clientId: string): { clientName: string; redirectUris: string[] } | null {
  if (!clientId.startsWith('wmc_cid_')) return null;
  const rest = clientId.slice('wmc_cid_'.length);
  const dotIdx = rest.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = rest.slice(0, dotIdx);
  const sig = rest.slice(dotIdx + 1);
  const expected = crypto
    .createHmac('sha256', deriveKey('client-id'))
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      n?: unknown;
      r?: unknown;
    };
    if (!Array.isArray(parsed.r)) return null;
    return {
      clientName: typeof parsed.n === 'string' ? parsed.n : 'ChatGPT',
      redirectUris: parsed.r.filter((x): x is string => typeof x === 'string'),
    };
  } catch {
    return null;
  }
}

interface OAuthCodePayload {
  jti: string;
  uid: string;
  tid: string;
  tok: string;
  cid: string;
  ruri: string;
  chal: string;
  scope: string;
  exp: number;
}

function encryptCode(payload: OAuthCodePayload): string {
  const key = deriveKey('auth-code');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from('wemantche-mcp-oauth-v1', 'utf8'));
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `wmc_code_${Buffer.concat([iv, tag, encrypted]).toString('base64url')}`;
}

function decryptCode(code: string): OAuthCodePayload | null {
  if (!code.startsWith('wmc_code_')) return null;
  try {
    const raw = Buffer.from(code.slice('wmc_code_'.length), 'base64url');
    if (raw.length <= 28) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const encrypted = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey('auth-code'), iv);
    decipher.setAAD(Buffer.from('wemantche-mcp-oauth-v1', 'utf8'));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    return JSON.parse(plain) as OAuthCodePayload;
  } catch {
    return null;
  }
}

interface OAuthRefreshPayload {
  jti: string;
  uid: string;
  tid: string;
  cid: string;
  scope: string;
  exp: number;
}

function encryptRefreshToken(payload: OAuthRefreshPayload): string {
  const key = deriveKey('refresh-token');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from('wemantche-mcp-oauth-rt-v1', 'utf8'));
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `wmc_rt_${Buffer.concat([iv, tag, encrypted]).toString('base64url')}`;
}

function decryptRefreshToken(token: string): OAuthRefreshPayload | null {
  if (!token.startsWith('wmc_rt_')) return null;
  try {
    const raw = Buffer.from(token.slice('wmc_rt_'.length), 'base64url');
    if (raw.length <= 28) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const encrypted = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey('refresh-token'), iv);
    decipher.setAAD(Buffer.from('wemantche-mcp-oauth-rt-v1', 'utf8'));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    return JSON.parse(plain) as OAuthRefreshPayload;
  } catch {
    return null;
  }
}

function parseScopesString(raw: string): McpTokenScope[] {
  const valid = new Set<McpTokenScope>([
    'suite:read',
    'suite:write',
    'portfolio:read',
    'portfolio:write',
  ]);
  const list = raw
    .split(/\s+/)
    .filter((s): s is McpTokenScope => valid.has(s as McpTokenScope));
  if (list.includes('suite:write') && !list.includes('suite:read')) {
    list.unshift('suite:read');
  }
  if (list.includes('portfolio:write') && !list.includes('portfolio:read')) {
    list.unshift('portfolio:read');
  }
  return list.length > 0 ? Array.from(new Set(list)) : ['suite:read', 'portfolio:read'];
}

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseCookieHeader(headerValue?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headerValue) return out;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function normalizeHostWithoutDefaultPort(host: string): string {
  return host.split(',')[0].trim().toLowerCase().replace(/:(443|80)$/, '');
}

function verifySameOriginPost(req: Request): boolean {
  const allowedHosts = new Set<string>();
  for (const raw of [req.headers['x-forwarded-host'], req.headers.host]) {
    if (typeof raw === 'string' && raw.trim()) {
      const normalized = normalizeHostWithoutDefaultPort(raw);
      if (normalized) allowedHosts.add(normalized);
    }
  }
  if (allowedHosts.size === 0) return false;

  const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (origin && origin.toLowerCase() !== 'null') {
    try {
      const u = new URL(origin);
      const full = normalizeHostWithoutDefaultPort(u.host);
      return allowedHosts.has(full) || allowedHosts.has(u.hostname.toLowerCase());
    } catch {
      return false;
    }
  }

  const referer = typeof req.headers.referer === 'string' ? req.headers.referer.trim() : '';
  if (referer) {
    try {
      const u = new URL(referer);
      const full = normalizeHostWithoutDefaultPort(u.host);
      return allowedHosts.has(full) || allowedHosts.has(u.hostname.toLowerCase());
    } catch {
      return false;
    }
  }

  return false;
}

function issueCsrfToken(clientId: string, redirectUri: string, codeChallenge: string, ttlSeconds = 900): string {
  const payload = {
    n: crypto.randomBytes(12).toString('hex'),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    h: crypto.createHash('sha256').update(`${clientId}\n${redirectUri}\n${codeChallenge}`).digest('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', deriveKey('csrf')).update(encoded).digest('base64url');
  return `wmc_csrf_${encoded}.${sig}`;
}

function verifyCsrfToken(token: string, clientId: string, redirectUri: string, codeChallenge: string): 'ok' | 'expired' | 'invalid' {
  if (!token.startsWith('wmc_csrf_')) return 'invalid';
  const rest = token.slice('wmc_csrf_'.length);
  const dotIdx = rest.indexOf('.');
  if (dotIdx <= 0) return 'invalid';
  const encoded = rest.slice(0, dotIdx);
  const sig = rest.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', deriveKey('csrf')).update(encoded).digest('base64url');
  const a = Buffer.from(expectedSig, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return 'invalid';
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as { exp?: unknown; h?: unknown };
    if (typeof data.exp !== 'number' || typeof data.h !== 'string') return 'invalid';
    const expectedHash = crypto.createHash('sha256').update(`${clientId}\n${redirectUri}\n${codeChallenge}`).digest('hex');
    const ha = Buffer.from(expectedHash, 'utf8');
    const hb = Buffer.from(data.h, 'utf8');
    if (ha.length !== hb.length || !crypto.timingSafeEqual(ha, hb)) return 'invalid';
    if (data.exp < Math.floor(Date.now() / 1000)) return 'expired';
    return 'ok';
  } catch {
    return 'invalid';
  }
}

function setCsrfCookie(res: Response, csrf: string, https: boolean, maxAge = 900): void {
  const secure = https ? '; Secure' : '';
  res.setHeader('Set-Cookie', [
    `wmcv_oauth_csrf_v2=${encodeURIComponent(csrf)}; Path=/; Max-Age=${maxAge}; HttpOnly${secure}; SameSite=Lax`,
    `wmcv_oauth_csrf=; Path=/oauth/authorize; Max-Age=0; HttpOnly${secure}; SameSite=Lax`,
  ]);
}

function clearCsrfCookie(res: Response, https: boolean): void {
  const secure = https ? '; Secure' : '';
  res.setHeader('Set-Cookie', [
    `wmcv_oauth_csrf_v2=; Path=/; Max-Age=0; HttpOnly${secure}; SameSite=Lax`,
    `wmcv_oauth_csrf=; Path=/oauth/authorize; Max-Age=0; HttpOnly${secure}; SameSite=Lax`,
  ]);
}

function renderConsentHtml(
  ctx: {
    clientName: string;
    client_id: string;
    redirect_uri: string;
    state: string;
    code_challenge: string;
    code_challenge_method: string;
    scope: string;
    resource: string;
  },
  csrf: string,
  error = ''
): string {
  let redirectHost = 'chatgpt.com';
  try {
    redirectHost = new URL(ctx.redirect_uri).hostname;
  } catch {
    // ignore
  }
  const readWriteSelected =
    ctx.scope.includes('suite:write') || ctx.scope.includes('portfolio:write')
      ? 'selected'
      : '';
  const readOnlySelected = readWriteSelected ? '' : 'selected';
  const hidden = (
    [
      'client_id',
      'redirect_uri',
      'state',
      'code_challenge',
      'code_challenge_method',
      'scope',
      'resource',
    ] as const
  )
    .filter((k) => Boolean(ctx[k]))
    .map((k) => `<input type="hidden" name="${k}" value="${escapeHtml(ctx[k])}">`)
    .join('\n');

  const errorBlock = error
    ? `<div style="background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;padding:10px 12px;border-radius:10px;font-size:13px;margin-bottom:16px;" role="alert">${escapeHtml(error)}</div>`
    : '';

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Autoriser ${escapeHtml(ctx.clientName)} — Wemantche CV Go</title>
</head>
<body style="margin:0;min-height:100vh;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F4F8FF;color:#050A38;display:flex;align-items:center;justify-content:center;padding:20px;">
  <main style="width:100%;max-width:440px;background:#fff;border:1px solid #DCE7F0;border-radius:16px;padding:28px;box-shadow:0 12px 32px rgba(5,10,56,.08);">
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px;">
      <div style="width:34px;height:34px;border-radius:10px;background:#0B56A4;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;">W</div>
      <div style="font-weight:800;font-size:15px;">Wemantche CV Go</div>
    </div>
    <h1 style="font-size:20px;margin:0 0 8px;">Connecter ${escapeHtml(ctx.clientName)}</h1>
    <p style="font-size:13px;color:#475569;margin:0 0 12px;line-height:1.5;">
      Connectez-vous avec votre compte Wemantche CV Go pour autoriser <strong>${escapeHtml(ctx.clientName)}</strong> (${escapeHtml(redirectHost)}) à accéder à votre espace Wemantche selon vos offres actives :
    </p>
    <ul style="margin:0 0 16px;padding:10px 12px 10px 28px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;font-size:12px;color:#334155;line-height:1.55;">
      <li><strong>CV A4 (PDF)</strong> — lecture, création, modification, duplication, suppression</li>
      <li><strong>Lettres de motivation</strong> — lecture, rédaction et mise à jour</li>
      <li><strong>Suivi des candidatures</strong> — ajout, statuts et gestion</li>
      <li><strong>Analyse ATS</strong> — compatibilité CV / offre d’emploi</li>
      <li><strong>CV en ligne &amp; Portfolios</strong> — design, sections, médias, SEO, stats, messages</li>
    </ul>
    ${errorBlock}
    <form method="post" action="/oauth/authorize" autocomplete="off">
      ${hidden}
      <input type="hidden" name="csrf_token" value="${escapeHtml(csrf)}">
      <label for="oauth-email" style="display:block;font-size:12px;font-weight:600;margin:0 0 6px;">Adresse e-mail</label>
      <input id="oauth-email" type="email" name="email" required style="width:100%;box-sizing:border-box;height:42px;border:1px solid #CBD5E1;border-radius:10px;padding:0 12px;font-size:14px;margin-bottom:14px;">
      <label for="oauth-password" style="display:block;font-size:12px;font-weight:600;margin:0 0 6px;">Mot de passe</label>
      <input id="oauth-password" type="password" name="password" required style="width:100%;box-sizing:border-box;height:42px;border:1px solid #CBD5E1;border-radius:10px;padding:0 12px;font-size:14px;margin-bottom:14px;">
      <label for="oauth-mode" style="display:block;font-size:12px;font-weight:600;margin:0 0 6px;">Permissions accordées</label>
      <select id="oauth-mode" name="mode" style="width:100%;box-sizing:border-box;height:42px;border:1px solid #CBD5E1;border-radius:10px;padding:0 12px;font-size:14px;margin-bottom:18px;background:#fff;">
        <option value="read_write" ${readWriteSelected}>Lecture et modification (CV, lettres, candidatures, ATS, CV en ligne)</option>
        <option value="read" ${readOnlySelected}>Lecture seule (consultation et analyse ATS)</option>
      </select>
      <div style="display:flex;gap:10px;">
        <button type="submit" name="decision" value="deny" formnovalidate style="flex:1;height:42px;border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;background:#F8FAFC;color:#334155;border:1px solid #CBD5E1;">Annuler</button>
        <button type="submit" name="decision" value="approve" style="flex:1;height:42px;border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;background:#0B56A4;color:#fff;border:0;">Autoriser</button>
      </div>
    </form>
    <div style="margin-top:16px;font-size:11px;color:#64748B;text-align:center;">Connexion sécurisée OAuth 2.1 + PKCE (S256) · Session valable 15 minutes</div>
  </main>
</body>
</html>`;
}

function appendQuery(url: string, params: Record<string, string>): string {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) {
    u.searchParams.set(k, v);
  }
  return u.toString();
}

export function createMcpOAuthRouter() {
  const router = express.Router();
  router.use(express.urlencoded({ extended: false }));

  const setMetadataCors = (res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Cache-Control', 'no-store');
  };

  const protectedResourceHandler = (req: Request, res: Response) => {
    setMetadataCors(res);
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    const base = resolvePublicBaseUrl(req);
    res.json({
      resource: `${base}/mcp`,
      authorization_servers: [base],
      scopes_supported: ['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write', 'offline_access'],
      bearer_methods_supported: ['header'],
      resource_documentation: base,
    });
  };

  const authServerHandler = (req: Request, res: Response) => {
    setMetadataCors(res);
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    const base = resolvePublicBaseUrl(req);
    res.json({
      issuer: base,
      authorization_endpoint: `${base}/oauth/authorize`,
      token_endpoint: `${base}/oauth/token`,
      registration_endpoint: `${base}/oauth/register`,
      revocation_endpoint: `${base}/oauth/revoke`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: ['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write', 'offline_access'],
      service_documentation: base,
    });
  };

  router.all('/.well-known/oauth-protected-resource', protectedResourceHandler);
  router.all('/.well-known/oauth-protected-resource/mcp', protectedResourceHandler);
  router.all('/.well-known/oauth-authorization-server', authServerHandler);
  router.all('/.well-known/oauth-authorization-server/mcp', authServerHandler);
  router.all('/.well-known/openid-configuration', authServerHandler);

  router.options('/oauth/register', (_req, res) => {
    setMetadataCors(res);
    res.status(204).end();
  });

  router.post('/oauth/register', (req, res) => {
    setMetadataCors(res);
    const rl = checkBucketLimit(oauthRateBuckets, `reg:${getClientIpKey(req)}`, 30, 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({ error: 'rate_limit_exceeded' });
      return;
    }
    const rawRedirects = req.body?.redirect_uris;
    if (!Array.isArray(rawRedirects) || rawRedirects.length === 0 || rawRedirects.length > 10) {
      res.status(400).json({ error: 'invalid_redirect_uri' });
      return;
    }
    const validated: string[] = [];
    for (const u of rawRedirects) {
      if (typeof u !== 'string' || !isAllowedRedirectUri(u)) {
        res.status(400).json({ error: 'invalid_redirect_uri' });
        return;
      }
      validated.push(u.trim());
    }
    const clientName =
      typeof req.body?.client_name === 'string' && req.body.client_name.trim()
        ? req.body.client_name.trim().slice(0, 80)
        : 'ChatGPT';
    const clientId = signClientId(clientName, validated);
    const requestedAuthMethod =
      typeof req.body?.token_endpoint_auth_method === 'string'
        ? req.body.token_endpoint_auth_method.trim()
        : 'none';
    const authMethod =
      requestedAuthMethod === 'client_secret_post' || requestedAuthMethod === 'client_secret_basic'
        ? requestedAuthMethod
        : 'none';

    const payload: Record<string, unknown> = {
      client_id: clientId,
      client_name: clientName,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      redirect_uris: validated,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: authMethod,
      scope: 'suite:read suite:write portfolio:read portfolio:write offline_access',
    };
    if (authMethod !== 'none') {
      payload.client_secret = deriveClientSecret(clientId);
      payload.client_secret_expires_at = 0;
    }
    res.status(201).json(payload);
  });

  router.get('/oauth/authorize', (req, res) => {
    const responseType = String(req.query.response_type || '').trim();
    const clientId = String(req.query.client_id || '').trim();
    const redirectUri = String(req.query.redirect_uri || '').trim();
    const state = String(req.query.state || '');
    const codeChallenge = String(req.query.code_challenge || '').trim();
    const codeChallengeMethod = String(req.query.code_challenge_method || 'S256').toUpperCase();
    const scope = String(req.query.scope || 'suite:read suite:write portfolio:read portfolio:write').trim();
    const resource = String(req.query.resource || '').trim();

    if (responseType !== 'code' || !isAllowedRedirectUri(redirectUri) || !codeChallenge || codeChallengeMethod !== 'S256') {
      res.status(400).type('html').send('<p>Requête OAuth invalide (code + redirect_uri autorisée + PKCE S256 requis).</p>');
      return;
    }

    let clientName = 'ChatGPT';
    if (clientId.startsWith('wmc_cid_')) {
      const verified = verifyClientId(clientId);
      if (!verified || !verified.redirectUris.includes(redirectUri)) {
        res.status(400).type('html').send('<p>Client OAuth ou redirect_uri invalide.</p>');
        return;
      }
      clientName = verified.clientName;
    } else if (!clientId) {
      res.status(400).type('html').send('<p>client_id requis.</p>');
      return;
    }

    const csrf = issueCsrfToken(clientId, redirectUri, codeChallenge, 900);
    setCsrfCookie(res, csrf, isRequestHttps(req), 900);
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'"
    );
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.type('html').send(
      renderConsentHtml(
        {
          clientName,
          client_id: clientId,
          redirect_uri: redirectUri,
          state,
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          scope,
          resource,
        },
        csrf
      )
    );
  });

  router.post('/oauth/authorize', async (req, res) => {
    const authRl = checkBucketLimit(oauthRateBuckets, `auth:${getClientIpKey(req)}`, 20, 60_000);
    if (!authRl.allowed) {
      res.setHeader('Retry-After', String(authRl.retryAfterSec));
      res.status(429).type('html').send('<p>Trop de tentatives. Veuillez patienter une minute avant de réessayer.</p>');
      return;
    }
    const clientId = String(req.body?.client_id || '').trim();
    const redirectUri = String(req.body?.redirect_uri || '').trim();
    const state = String(req.body?.state || '');
    const codeChallenge = String(req.body?.code_challenge || '').trim();
    const codeChallengeMethod = String(req.body?.code_challenge_method || 'S256').toUpperCase();
    const scope = String(req.body?.scope || 'suite:read suite:write portfolio:read portfolio:write').trim();
    const resource = String(req.body?.resource || '').trim();
    const decision = String(req.body?.decision || '');
    const csrfField = String(req.body?.csrf_token || '').trim();
    const cookies = parseCookieHeader(req.headers.cookie);
    const csrfCookie = (cookies.wmcv_oauth_csrf_v2 || '').trim();

    if (!isAllowedRedirectUri(redirectUri) || !codeChallenge || codeChallengeMethod !== 'S256') {
      res.status(400).type('html').send('<p>Requête OAuth invalide.</p>');
      return;
    }

    let clientName = 'ChatGPT';
    if (clientId.startsWith('wmc_cid_')) {
      const verified = verifyClientId(clientId);
      if (!verified || !verified.redirectUris.includes(redirectUri)) {
        res.status(400).type('html').send('<p>Client OAuth invalide.</p>');
        return;
      }
      clientName = verified.clientName;
    } else if (!clientId) {
      res.status(400).type('html').send('<p>client_id requis.</p>');
      return;
    }

    const ctx = {
      clientName,
      client_id: clientId,
      redirect_uri: redirectUri,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      scope,
      resource,
    };

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Referrer-Policy', 'same-origin');

    if (!verifySameOriginPost(req)) {
      const nextCsrf = issueCsrfToken(clientId, redirectUri, codeChallenge, 900);
      setCsrfCookie(res, nextCsrf, isRequestHttps(req), 900);
      res.status(403).type('html').send(renderConsentHtml(ctx, nextCsrf, 'Requête refusée (origine invalide). Veuillez relancer la connexion depuis ChatGPT.'));
      return;
    }

    const csrfStatus = verifyCsrfToken(csrfField, clientId, redirectUri, codeChallenge);
    const csrfBufA = Buffer.from(csrfCookie, 'utf8');
    const csrfBufB = Buffer.from(csrfField, 'utf8');
    const cookieMatches = Boolean(csrfCookie) && csrfBufA.length === csrfBufB.length && crypto.timingSafeEqual(csrfBufA, csrfBufB);
    if (csrfStatus === 'expired') {
      const nextCsrf = issueCsrfToken(clientId, redirectUri, codeChallenge, 900);
      setCsrfCookie(res, nextCsrf, isRequestHttps(req), 900);
      res.status(403).type('html').send(renderConsentHtml(ctx, nextCsrf, 'Session de confirmation expirée (15 min dépassées). Veuillez valider à nouveau.'));
      return;
    }
    if (csrfStatus !== 'ok' || !cookieMatches) {
      const nextCsrf = issueCsrfToken(clientId, redirectUri, codeChallenge, 900);
      setCsrfCookie(res, nextCsrf, isRequestHttps(req), 900);
      const msg = !csrfCookie
        ? 'Le cookie de sécurité n’a pas été transmis par votre navigateur. Veuillez autoriser les cookies ou réessayer dans un navigateur standard.'
        : 'Session de confirmation invalide. Veuillez valider à nouveau.';
      res.status(403).type('html').send(renderConsentHtml(ctx, nextCsrf, msg));
      return;
    }

    if (decision === 'deny') {
      const params: Record<string, string> = { error: 'access_denied' };
      if (state) params.state = state;
      res.redirect(302, appendQuery(redirectUri, params));
      return;
    }

    const db = getDb();
    if (!db) {
      res.status(503).type('html').send(renderConsentHtml(ctx, csrfCookie, 'Base PostgreSQL non configurée.'));
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const mode = req.body?.mode === 'read' ? 'read' : 'read_write';
    const scopes: McpTokenScope[] =
      mode === 'read'
        ? ['suite:read', 'portfolio:read']
        : ['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write'];

    if (!email || !password) {
      res.status(400).type('html').send(renderConsentHtml(ctx, csrfCookie, 'E-mail et mot de passe requis.'));
      return;
    }

    const loginFailKey = `fail:${getClientIpKey(req)}:${email}`;
    const lockSec = getBucketRetryAfter(oauthFailedLoginBuckets, loginFailKey, 10);
    if (lockSec > 0) {
      res.setHeader('Retry-After', String(lockSec));
      res
        .status(429)
        .type('html')
        .send(renderConsentHtml(ctx, csrfCookie, 'Trop de tentatives échouées. Veuillez patienter avant de réessayer.'));
      return;
    }

    try {
      const user = await findUserByEmail(db, email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        checkBucketLimit(oauthFailedLoginBuckets, loginFailKey, 10, 15 * 60_000);
        res.status(401).type('html').send(renderConsentHtml(ctx, csrfCookie, 'E-mail ou mot de passe incorrect.'));
        return;
      }
      oauthFailedLoginBuckets.delete(loginFailKey);

      const isAdmin = user.role === 'administrateur';
      if (!isAdmin) {
        const pool = getPool();
        const [entitlements, unlockedTemplateIds] = pool
          ? await Promise.all([
              getUserActiveEntitlementsDb(pool, user.id).catch(() => null),
              listUserUnlockedTemplatesDb(pool, user.id).catch(() => [] as string[]),
            ])
          : [null, [] as string[]];
        const canUseMcp =
          Boolean(entitlements?.hasOnlineCv) ||
          Boolean(entitlements?.hasAi) ||
          unlockedTemplateIds.length > 0;
        if (!canUseMcp) {
          res
            .status(402)
            .type('html')
            .send(renderConsentHtml(ctx, csrfCookie, MCP_ACCESS_BLOCKED_MESSAGE));
          return;
        }
      }

      const createFn = () =>
        createMcpTokenDb(db, {
          userId: user.id,
          name: `${clientName} (OAuth)`.slice(0, 80),
          scopes,
          expiresAt: new Date(Date.now() + 90 * 86_400_000),
        });
      let created: Awaited<ReturnType<typeof createFn>>;
      try {
        created = await createFn();
      } catch (err) {
        if (!isMissingMcpSchemaError(err)) throw err;
        await ensureMcpTablesDb(db);
        created = await createFn();
      }

      const code = encryptCode({
        jti: crypto.randomBytes(16).toString('hex'),
        uid: user.id,
        tid: created.token.id,
        tok: created.rawToken,
        cid: clientId,
        ruri: redirectUri,
        chal: codeChallenge,
        scope: scopes.join(' '),
        exp: Math.floor(Date.now() / 1000) + 300,
      });

      clearCsrfCookie(res, isRequestHttps(req));
      const params: Record<string, string> = { code };
      if (state) params.state = state;
      res.redirect(302, appendQuery(redirectUri, params));
    } catch (err) {
      res
        .status(500)
        .type('html')
        .send(renderConsentHtml(ctx, csrfCookie, formatMcpDbErrorMessage(err, 'Erreur interne OAuth.')));
    }
  });

  router.options('/oauth/token', (_req, res) => {
    setMetadataCors(res);
    res.status(204).end();
  });

  router.post('/oauth/token', async (req, res) => {
    setMetadataCors(res);
    const tokenRl = checkBucketLimit(oauthRateBuckets, `tok:${getClientIpKey(req)}`, 60, 60_000);
    if (!tokenRl.allowed) {
      res.setHeader('Retry-After', String(tokenRl.retryAfterSec));
      res.status(429).json({ error: 'rate_limit_exceeded' });
      return;
    }
    const grantType = String(req.body?.grant_type || '').trim();
    const db = getDb();
    if (!db) {
      res.status(503).json({ error: 'server_error' });
      return;
    }

    const creds = extractClientCredentials(req);

    if (grantType === 'refresh_token') {
      const refreshToken = String(req.body?.refresh_token || '').trim();
      const clientId = creds.clientId;
      if (!refreshToken || !clientId) {
        res.status(400).json({ error: 'invalid_request' });
        return;
      }
      const rtPayload = decryptRefreshToken(refreshToken);
      if (!rtPayload || rtPayload.exp < Math.floor(Date.now() / 1000)) {
        res.status(400).json({ error: 'invalid_grant' });
        return;
      }
      if (rtPayload.cid !== clientId) {
        res.status(400).json({ error: 'invalid_client' });
        return;
      }
      if (creds.clientSecret && clientId.startsWith('wmc_cid_')) {
        const expected = Buffer.from(deriveClientSecret(clientId), 'utf8');
        const actual = Buffer.from(creds.clientSecret, 'utf8');
        if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
          res.status(401).json({ error: 'invalid_client' });
          return;
        }
      }
      try {
        const jtiFresh = await consumeOAuthJtiDb(db, rtPayload.jti, rtPayload.exp);
        if (!jtiFresh) {
          res.status(400).json({ error: 'invalid_grant' });
          return;
        }
        const [existingRow] = await db
          .select({
            id: mcpApiTokens.id,
            name: mcpApiTokens.name,
            userId: mcpApiTokens.userId,
            revokedAt: mcpApiTokens.revokedAt,
            expiresAt: mcpApiTokens.expiresAt,
          })
          .from(mcpApiTokens)
          .where(eq(mcpApiTokens.id, rtPayload.tid))
          .limit(1);
        if (
          !existingRow ||
          existingRow.revokedAt ||
          existingRow.userId !== rtPayload.uid ||
          (existingRow.expiresAt && existingRow.expiresAt.getTime() <= Date.now())
        ) {
          res.status(400).json({ error: 'invalid_grant' });
          return;
        }
        const nextScopes = parseScopesString(rtPayload.scope);
        const created = await createMcpTokenDb(db, {
          userId: existingRow.userId,
          name: existingRow.name,
          scopes: nextScopes,
          expiresAt: new Date(Date.now() + 90 * 86_400_000),
        });
        await db
          .update(mcpApiTokens)
          .set({ revokedAt: new Date() })
          .where(and(eq(mcpApiTokens.id, existingRow.id), isNull(mcpApiTokens.revokedAt)));

        const nextRt = encryptRefreshToken({
          jti: crypto.randomBytes(16).toString('hex'),
          uid: existingRow.userId,
          tid: created.token.id,
          cid: rtPayload.cid,
          scope: nextScopes.join(' '),
          exp: Math.floor(Date.now() / 1000) + 180 * 86400,
        });
        res.json({
          access_token: created.rawToken,
          refresh_token: nextRt,
          token_type: 'Bearer',
          expires_in: 90 * 86400,
          scope: nextScopes.join(' '),
        });
      } catch {
        res.status(500).json({ error: 'server_error' });
      }
      return;
    }

    if (grantType !== 'authorization_code') {
      res.status(400).json({ error: 'unsupported_grant_type' });
      return;
    }
    const code = String(req.body?.code || '').trim();
    const redirectUri = String(req.body?.redirect_uri || '').trim();
    const codeVerifier = String(req.body?.code_verifier || '').trim();
    const clientId = creds.clientId;

    if (!code || !codeVerifier) {
      res.status(400).json({ error: 'invalid_request' });
      return;
    }

    const payload = decryptCode(code);
    if (!payload || payload.exp < Math.floor(Date.now() / 1000)) {
      res.status(400).json({ error: 'invalid_grant' });
      return;
    }
    if (!redirectUri || payload.ruri !== redirectUri) {
      res.status(400).json({ error: 'invalid_grant' });
      return;
    }
    if (!clientId || payload.cid !== clientId) {
      res.status(400).json({ error: 'invalid_client' });
      return;
    }
    if (creds.clientSecret && clientId.startsWith('wmc_cid_')) {
      const expected = Buffer.from(deriveClientSecret(clientId), 'utf8');
      const actual = Buffer.from(creds.clientSecret, 'utf8');
      if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
        res.status(401).json({ error: 'invalid_client' });
        return;
      }
    }
    const computedChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const cA = Buffer.from(payload.chal, 'utf8');
    const cB = Buffer.from(computedChallenge, 'utf8');
    if (cA.length !== cB.length || !crypto.timingSafeEqual(cA, cB)) {
      res.status(400).json({ error: 'invalid_grant' });
      return;
    }

    try {
      const jtiFresh = await consumeOAuthJtiDb(db, payload.jti, payload.exp);
      if (!jtiFresh) {
        res.status(400).json({ error: 'invalid_grant' });
        return;
      }
      const [row] = await db
        .select({ id: mcpApiTokens.id, revokedAt: mcpApiTokens.revokedAt })
        .from(mcpApiTokens)
        .where(eq(mcpApiTokens.id, payload.tid))
        .limit(1);
      if (!row || row.revokedAt) {
        res.status(400).json({ error: 'invalid_grant' });
        return;
      }
      const refreshToken = encryptRefreshToken({
        jti: crypto.randomBytes(16).toString('hex'),
        uid: payload.uid,
        tid: payload.tid,
        cid: payload.cid,
        scope: payload.scope,
        exp: Math.floor(Date.now() / 1000) + 180 * 86400,
      });
      res.json({
        access_token: payload.tok,
        refresh_token: refreshToken,
        token_type: 'Bearer',
        expires_in: 90 * 86400,
        scope: payload.scope,
      });
    } catch {
      res.status(500).json({ error: 'server_error' });
    }
  });

  router.options('/oauth/revoke', (_req, res) => {
    setMetadataCors(res);
    res.status(204).end();
  });

  router.post('/oauth/revoke', async (req, res) => {
    setMetadataCors(res);
    const revokeRl = checkBucketLimit(oauthRateBuckets, `rev:${getClientIpKey(req)}`, 30, 60_000);
    if (!revokeRl.allowed) {
      res.setHeader('Retry-After', String(revokeRl.retryAfterSec));
      res.status(429).json({ error: 'rate_limit_exceeded' });
      return;
    }
    const rawToken = String(req.body?.token || '').trim();
    if (rawToken.startsWith('wmc_mcp_')) {
      const db = getDb();
      if (db) {
        try {
          await db
            .update(mcpApiTokens)
            .set({ revokedAt: new Date() })
            .where(and(eq(mcpApiTokens.tokenHash, hashMcpToken(rawToken)), isNull(mcpApiTokens.revokedAt)));
        } catch {
          // RFC 7009: always return 200
        }
      }
    }
    res.json({ ok: true });
  });

  return router;
}
