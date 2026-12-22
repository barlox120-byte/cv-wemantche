import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
let cachedFallbackSecret: string | null = null;

function resolveFallbackSecret(): string {
  if (cachedFallbackSecret) {
    return cachedFallbackSecret;
  }

  const secretKeyHash = crypto
    .createHash('sha256')
    .update(process.cwd())
    .digest('hex')
    .slice(0, 24);
  const secretFile = path.join(os.tmpdir(), `wemantche_session_secret_${secretKeyHash}.key`);

  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) {
        cachedFallbackSecret = existing;
        return existing;
      }
    }
  } catch {
    // ignore read error and attempt creation below
  }

  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    cachedFallbackSecret = generated;
    return generated;
  } catch (err: any) {
    if (err?.code === 'EEXIST') {
      try {
        const existing = fs.readFileSync(secretFile, 'utf8').trim();
        if (existing.length >= 32) {
          cachedFallbackSecret = existing;
          return existing;
        }
      } catch {
        // fallback to in-memory secret
      }
    }
  }

  cachedFallbackSecret = EPHEMERAL_SECRET;
  return EPHEMERAL_SECRET;
}

export function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : resolveFallbackSecret();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;

  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;

  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export interface SessionTokenPayload {
  uid: string;
  email: string;
  role: 'utilisateur' | 'administrateur';
  iat?: number;
  exp?: number;
}

export function signSessionToken(
  payload: Omit<SessionTokenPayload, 'exp' | 'iat'>,
  ttlSeconds: number | null = null
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionTokenPayload = {
    ...payload,
    iat: now,
    ...(typeof ttlSeconds === 'number' && ttlSeconds > 0
      ? { exp: now + ttlSeconds }
      : {}),
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionTokenPayload;

    if (!parsed.uid || !parsed.email) {
      return null;
    }
    if (parsed.exp !== undefined && parsed.exp !== null) {
      if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  session?: SessionTokenPayload;
}

export function requireSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expirée ou jeton invalide.' });
    return;
  }

  req.session = payload;
  next();
}

export function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtpCode(
  email: string,
  purpose: 'signup' | 'reset',
  code: string
): string {
  const normalized = `${purpose}:${email.trim().toLowerCase()}:${code.trim()}`;
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(normalized)
    .digest('hex');
}

export function verifyOtpHash(
  email: string,
  purpose: 'signup' | 'reset',
  code: string,
  expectedHash: string
): boolean {
  const candidate = hashOtpCode(email, purpose, code);
  const candidateBuf = Buffer.from(candidate, 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (candidateBuf.length === 0 || candidateBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

