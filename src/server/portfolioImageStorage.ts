import crypto from 'crypto';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PORTFOLIO_UPLOADS_DIR = path.resolve(__dirname, '..', '..', 'uploads', 'portfolio');
export const MAX_PORTFOLIO_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_REMOTE_REDIRECTS = 3;
const REMOTE_FETCH_TIMEOUT_MS = 10_000;

export class PortfolioImageUploadError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface StoredPortfolioImage {
  url: string;
  storage: 'upload';
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
  sizeBytes: number;
  filename: string;
}

export function detectImageExtensionFromBuffer(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function extToMimeType(ext: 'jpg' | 'png' | 'webp'): 'image/jpeg' | 'image/png' | 'image/webp' {
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const zoneIdx = ip.indexOf('%');
  const cleanIp = zoneIdx >= 0 ? ip.slice(0, zoneIdx) : ip;
  const family = net.isIP(cleanIp);
  if (family === 0) return true;

  if (family === 4) {
    const parts = cleanIp.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  // IPv6
  if (cleanIp === '::' || cleanIp === '::1') return true;
  if (cleanIp.startsWith('fc') || cleanIp.startsWith('fd')) return true; // ULA fc00::/7
  if (/^fe[89ab]/.test(cleanIp)) return true; // link-local fe80::/10
  if (cleanIp.startsWith('ff')) return true; // multicast ff00::/8

  const v4MappedMatch = cleanIp.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4MappedMatch) {
    return isPrivateOrReservedIp(v4MappedMatch[1]);
  }
  const v4MappedHex = cleanIp.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (v4MappedHex) {
    const hi = parseInt(v4MappedHex[1], 16);
    const lo = parseInt(v4MappedHex[2], 16);
    const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    return isPrivateOrReservedIp(v4);
  }

  return false;
}

export async function assertSafeRemoteImageUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new PortfolioImageUploadError('URL d’image invalide.');
  }

  if (parsed.protocol !== 'https:') {
    throw new PortfolioImageUploadError('Seules les URL publiques en HTTPS sont autorisées pour le téléversement distant.');
  }
  if (parsed.username || parsed.password) {
    throw new PortfolioImageUploadError('Les URL contenant des identifiants ne sont pas autorisées.');
  }

  const hostname = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new PortfolioImageUploadError('Hôte distant non autorisé.');
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new PortfolioImageUploadError('Adresse IP privée ou réservée interdite.');
    }
    return parsed;
  }

  let resolved: Array<{ address: string; family: number }>;
  try {
    resolved = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new PortfolioImageUploadError('Impossible de résoudre le domaine de l’image distante.');
  }
  if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
    throw new PortfolioImageUploadError('Domaine résolu vers une adresse privée ou réservée interdite.');
  }

  return parsed;
}

export function decodeBase64ImageInput(input: {
  dataUrl?: string;
  base64?: string;
}): Buffer {
  const rawDataUrl = typeof input.dataUrl === 'string' ? input.dataUrl.trim() : '';
  const rawBase64Input = typeof input.base64 === 'string' ? input.base64.trim() : '';

  let base64Clean = '';
  if (rawDataUrl) {
    const match = rawDataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/i);
    if (!match) {
      throw new PortfolioImageUploadError(
        'Format non autorisé. Seuls JPG, PNG et WebP sont acceptés.'
      );
    }
    base64Clean = match[2].replace(/\s+/g, '');
  } else if (rawBase64Input) {
    if (rawBase64Input.startsWith('data:')) {
      return decodeBase64ImageInput({ dataUrl: rawBase64Input });
    }
    if (!/^[A-Za-z0-9+/=\r\n]+$/.test(rawBase64Input)) {
      throw new PortfolioImageUploadError('Encodage base64 invalide.');
    }
    base64Clean = rawBase64Input.replace(/\s+/g, '');
  } else {
    throw new PortfolioImageUploadError('Aucune image fournie (dataUrl, base64 ou sourceUrl requis).');
  }

  // Quick pre-decode guard to avoid allocating huge buffers
  if (base64Clean.length > Math.ceil((MAX_PORTFOLIO_IMAGE_BYTES * 4) / 3) + 64) {
    throw new PortfolioImageUploadError('Image trop volumineuse (2 Mo maximum).', 413);
  }

  const buffer = Buffer.from(base64Clean, 'base64');
  if (buffer.length === 0) {
    throw new PortfolioImageUploadError('Contenu image vide ou invalide.');
  }
  if (buffer.length > MAX_PORTFOLIO_IMAGE_BYTES) {
    throw new PortfolioImageUploadError('Image trop volumineuse (2 Mo maximum).', 413);
  }
  return buffer;
}

export async function savePortfolioImageBuffer(buffer: Buffer): Promise<StoredPortfolioImage> {
  if (buffer.length === 0 || buffer.length > MAX_PORTFOLIO_IMAGE_BYTES) {
    throw new PortfolioImageUploadError('Image invalide ou trop volumineuse (2 Mo maximum).', 413);
  }
  const ext = detectImageExtensionFromBuffer(buffer);
  if (!ext) {
    throw new PortfolioImageUploadError(
      'Le contenu réel du fichier ne correspond pas à une image JPG, PNG ou WebP valide.'
    );
  }

  try {
    await fs.promises.mkdir(PORTFOLIO_UPLOADS_DIR, { recursive: true });
    const filename = `pf-${crypto.randomUUID().replace(/-/g, '')}.${ext}`;
    const dest = path.join(PORTFOLIO_UPLOADS_DIR, filename);
    await fs.promises.writeFile(dest, buffer, { mode: 0o644 });
    return {
      url: `/uploads/portfolio/${filename}`,
      storage: 'upload',
      mimeType: extToMimeType(ext),
      ext,
      sizeBytes: buffer.length,
      filename,
    };
  } catch (err) {
    if (err instanceof PortfolioImageUploadError) throw err;
    throw new PortfolioImageUploadError('Impossible d’enregistrer l’image sur le serveur.', 500);
  }
}

export async function savePortfolioImageFromDataUrlOrBase64(input: {
  dataUrl?: string;
  base64?: string;
}): Promise<StoredPortfolioImage> {
  const buffer = decodeBase64ImageInput(input);
  return savePortfolioImageBuffer(buffer);
}

export async function downloadAndSaveRemotePortfolioImage(
  sourceUrl: string
): Promise<StoredPortfolioImage> {
  let currentUrl = await assertSafeRemoteImageUrl(sourceUrl);

  for (let attempt = 0; attempt <= MAX_REMOTE_REDIRECTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REMOTE_FETCH_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8',
          'User-Agent': 'WemantchePortfolioFetcher/1.0',
        },
      });
    } catch (err: any) {
      clearTimeout(timer);
      if (err?.name === 'AbortError') {
        throw new PortfolioImageUploadError('Délai dépassé lors du téléchargement de l’image distante.', 408);
      }
      throw new PortfolioImageUploadError('Impossible de télécharger l’image distante.', 502);
    }

    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timer);
      const location = response.headers.get('location');
      if (!location || attempt >= MAX_REMOTE_REDIRECTS) {
        throw new PortfolioImageUploadError('Trop de redirections ou redirection invalide pour l’image distante.');
      }
      const nextUrl = new URL(location, currentUrl);
      currentUrl = await assertSafeRemoteImageUrl(nextUrl.toString());
      continue;
    }

    if (!response.ok) {
      clearTimeout(timer);
      throw new PortfolioImageUploadError(
        `Impossible de récupérer l’image distante (HTTP ${response.status}).`,
        502
      );
    }

    const declaredLength = Number(response.headers.get('content-length') || '0');
    if (Number.isFinite(declaredLength) && declaredLength > MAX_PORTFOLIO_IMAGE_BYTES) {
      clearTimeout(timer);
      await response.body?.cancel().catch(() => {});
      throw new PortfolioImageUploadError('Image distante trop volumineuse (2 Mo maximum).', 413);
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    try {
      if (!response.body) {
        const arrBuf = await response.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        if (buf.length > MAX_PORTFOLIO_IMAGE_BYTES) {
          throw new PortfolioImageUploadError('Image distante trop volumineuse (2 Mo maximum).', 413);
        }
        return savePortfolioImageBuffer(buf);
      }
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_PORTFOLIO_IMAGE_BYTES) {
          await reader.cancel().catch(() => {});
          throw new PortfolioImageUploadError('Image distante trop volumineuse (2 Mo maximum).', 413);
        }
        chunks.push(Buffer.from(value));
      }
    } finally {
      clearTimeout(timer);
    }

    const buffer = Buffer.concat(chunks, totalBytes);
    return savePortfolioImageBuffer(buffer);
  }

  throw new PortfolioImageUploadError('Trop de redirections lors du téléchargement de l’image.');
}

export async function savePortfolioImageFromInput(input: {
  dataUrl?: string;
  base64?: string;
  sourceUrl?: string;
}): Promise<StoredPortfolioImage> {
  const hasDataUrl = typeof input.dataUrl === 'string' && input.dataUrl.trim().length > 0;
  const hasBase64 = typeof input.base64 === 'string' && input.base64.trim().length > 0;
  const hasSourceUrl = typeof input.sourceUrl === 'string' && input.sourceUrl.trim().length > 0;

  if (hasDataUrl || hasBase64) {
    return savePortfolioImageFromDataUrlOrBase64({
      dataUrl: input.dataUrl,
      base64: input.base64,
    });
  }
  if (hasSourceUrl) {
    return downloadAndSaveRemotePortfolioImage(input.sourceUrl!.trim());
  }
  throw new PortfolioImageUploadError(
    'Fournissez une image via `dataUrl` (data:image/...;base64,...), `base64` ou `sourceUrl` (https://...).'
  );
}
