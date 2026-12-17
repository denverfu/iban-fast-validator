import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const inName = readdirSync(inputDir).find((f) => f.endsWith('.in'));
const id = inName.slice(0, inName.length - 3);
const buf = readFileSync(inputDir + '/' + inName);

const n = buf.length;

// UPPER table for the head scan
const UPPER = new Uint8Array(256);
for (let i = 0; i < 256; i++) UPPER[i] = i;
for (let i = 97; i <= 122; i++) UPPER[i] = i - 32;

// packed tail table, keyed by raw byte: (mul | add<<8 | kd<<16); 0 = invalid, -1 = space
const T = new Int32Array(256);
T[32] = -1;
for (let i = 48; i <= 57; i++) T[i] = 10 | ((i - 48) << 8) | (1 << 16);
for (let i = 65; i <= 90; i++) T[i] = 100 | ((i - 55) << 8) | (2 << 16);
for (let i = 97; i <= 122; i++) T[i] = 100 | ((i - 87) << 8) | (2 << 16);

// POW[k] = 10^k % 97
const POW = new Int32Array(15);
POW[0] = 1;
for (let i = 1; i < 15; i++) POW[i] = (POW[i - 1] * 10) % 97;

// output templates
const SUF_VALID = Buffer.from(' VALID\n');
const SUF_INVALID = Buffer.from(' INVALID\n');
const XX_LINE = Buffer.from('XX INVALID\n');

let out = Buffer.allocUnsafe(1 << 20);
let off = 0;

let pos = 0;
while (pos < n) {
  let end = buf.indexOf(10, pos);
  if (end === -1) end = n;

  let j = pos;
  let b = 32;
  while (b === 32 && j < end) b = UPPER[buf[j++]];
  const c0 = b;
  if (b === 32 || b < 65 || b > 90) {
    if (off + 12 > out.length) {
      const g = Buffer.allocUnsafe(out.length * 2);
      out.copy(g, 0, 0, off);
      out = g;
    }
    out.set(XX_LINE, off);
    off += 11;
    pos = end + 1;
    continue;
  }
  b = 32;
  while (b === 32 && j < end) b = UPPER[buf[j++]];
  const c1 = b;
  if (b === 32 || b < 65 || b > 90) {
    if (off + 12 > out.length) {
      const g = Buffer.allocUnsafe(out.length * 2);
      out.copy(g, 0, 0, off);
      out = g;
    }
    out.set(XX_LINE, off);
    off += 11;
    pos = end + 1;
    continue;
  }
  b = 32;
  while (b === 32 && j < end) b = UPPER[buf[j++]];
  if (b < 48 || b > 57) {
    if (off + 12 > out.length) {
      const g = Buffer.allocUnsafe(out.length * 2);
      out.copy(g, 0, 0, off);
      out = g;
    }
    out[off] = c0;
    out[off + 1] = c1;
    out.set(SUF_INVALID, off + 2);
    off += 11;
    pos = end + 1;
    continue;
  }
  const d2 = b - 48;
  b = 32;
  while (b === 32 && j < end) b = UPPER[buf[j++]];
  if (b < 48 || b > 57) {
    if (off + 12 > out.length) {
      const g = Buffer.allocUnsafe(out.length * 2);
      out.copy(g, 0, 0, off);
      out = g;
    }
    out[off] = c0;
    out[off + 1] = c1;
    out.set(SUF_INVALID, off + 2);
    off += 11;
    pos = end + 1;
    continue;
  }
  const d3 = b - 48;

  let rem = 0;
  let acc = 0;
  let k = 0;
  let count = 4;
  let bad = false;
  for (; j < end; j++) {
    const t = T[buf[j]];
    if (t <= 0) {
      if (t === -1) continue;
      bad = true;
      break;
    }
    acc = acc * (t & 255) + ((t >> 8) & 255);
    k += t >>> 16;
    count++;
    if (k >= 13) {
      rem = (rem * POW[k] + acc) % 97;
      acc = 0;
      k = 0;
    }
  }

  if (off + 12 > out.length) {
    const g = Buffer.allocUnsafe(out.length * 2);
    out.copy(g, 0, 0, off);
    out = g;
  }
  if (bad || count < 15 || count > 34) {
    out[off] = c0;
    out[off + 1] = c1;
    out.set(SUF_INVALID, off + 2);
    off += 11;
  } else {
    rem = (rem * POW[k] + acc) % 97;
    const v0 = c0 - 55;
    const v1 = c1 - 55;
    const m =
      ((v0 / 10) | 0) * 100000 +
      (v0 % 10) * 10000 +
      ((v1 / 10) | 0) * 1000 +
      (v1 % 10) * 100 +
      d2 * 10 +
      d3;
    rem = (rem * POW[6] + m) % 97;
    out[off] = c0;
    out[off + 1] = c1;
    out.set(rem === 1 ? SUF_VALID : SUF_INVALID, off + 2);
    off += rem === 1 ? 9 : 11;
  }
  pos = end + 1;
}

writeFileSync(outputDir + '/' + id + '.out', out.subarray(0, off));
