import zlib from 'node:zlib';

const MAX_INFLATED_BYTES = 2 * 1024 * 1024; // 2 MB cap per stream (zip-bomb protection)
const MAX_TOTAL_TEXT_CHARS = 180_000;

function decodePdfLiteralString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') {
        out += '\n';
        i += 1;
      } else if (next === 'r') {
        out += '\r';
        i += 1;
      } else if (next === 't') {
        out += '\t';
        i += 1;
      } else if (next === '(' || next === ')' || next === '\\') {
        out += next;
        i += 1;
      } else if (/[0-7]/.test(next)) {
        const oct = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)?.[0] || next;
        out += String.fromCharCode(parseInt(oct, 8));
        i += oct.length;
      } else {
        out += next;
        i += 1;
      }
      continue;
    }
    out += ch;
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length < 2) return '';
  // UTF-16BE BOM check (FEFF)
  if (/^feff/i.test(clean)) {
    let out = '';
    for (let i = 4; i + 3 < clean.length; i += 4) {
      out += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16));
    }
    return out;
  }
  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 || code === 10 || code === 9) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

function extractTextOperators(content: string): string {
  const lines: string[] = [];
  const btBlocks = content.match(/BT[\s\S]*?ET/g) || [];
  for (const block of btBlocks) {
    let line = '';
    // Match TJ arrays: [(hello) -20 (world)] TJ
    const opRe = /(\[(?:[^\]\\]|\\.)*\]\s*TJ)|(\((?:[^()\\]|\\.)*\)\s*Tj)|(<[0-9a-fA-F\s]+>\s*Tj)|(T\*|TD|Td)/g;
    let m: RegExpExecArray | null;
    while ((m = opRe.exec(block)) !== null) {
      if (m[1]) {
        const inner = m[1];
        const parts = inner.match(/\((?:[^()\\]|\\.)*\)|<[0-9a-fA-F\s]+>|-?\d+(?:\.\d+)?/g) || [];
        for (const p of parts) {
          if (p.startsWith('(')) line += decodePdfLiteralString(p.slice(1, -1));
          else if (p.startsWith('<')) line += decodePdfHexString(p.slice(1, -1));
          else if (Number(p) < -180) line += ' ';
        }
      } else if (m[2]) {
        line += decodePdfLiteralString(m[2].replace(/\s*Tj$/, '').slice(1, -1));
      } else if (m[3]) {
        line += decodePdfHexString(m[3].replace(/\s*Tj$/, '').slice(1, -1));
      } else if (m[4]) {
        if (line.trim()) lines.push(line.replace(/\s+/g, ' ').trim());
        line = '';
      }
    }
    if (line.trim()) lines.push(line.replace(/\s+/g, ' ').trim());
  }
  return lines.join('\n');
}

/**
 * Pure Node.js text extractor for non-scanned (text-based) PDFs.
 * Zero AI calls, zero external binaries, bounded zlib inflation.
 */
export function extractTextFromPdfBuffer(buffer: Buffer): string {
  const latin1 = buffer.toString('latin1');
  const chunks: string[] = [];
  let totalChars = 0;

  // 1. Inspect every stream ... endstream object
  const streamRe = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = streamRe.exec(latin1)) !== null) {
    if (totalChars >= MAX_TOTAL_TEXT_CHARS) break;
    const start = match.index + match[0].length;
    const end = latin1.indexOf('endstream', start);
    if (end === -1) break;
    let rawEnd = end;
    while (rawEnd > start && (latin1[rawEnd - 1] === '\n' || latin1[rawEnd - 1] === '\r')) {
      rawEnd -= 1;
    }

    const headerSlice = latin1.slice(Math.max(0, match.index - 256), match.index);
    const isFlate = /\/FlateDecode\b/.test(headerSlice);
    const slice = buffer.subarray(start, rawEnd);
    let content = '';
    if (isFlate) {
      try {
        const inflated = zlib.inflateSync(slice, { maxOutputLength: MAX_INFLATED_BYTES });
        content = inflated.toString('latin1');
      } catch {
        continue;
      }
    } else {
      content = slice.toString('latin1');
    }

    if (content.includes('BT') && content.includes('ET')) {
      const text = extractTextOperators(content);
      if (text.trim()) {
        chunks.push(text.trim());
        totalChars += text.length;
      }
    }
    streamRe.lastIndex = end + 9;
  }

  return chunks.join('\n').replace(/\u0000/g, '').trim();
}
