import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

// ---------- independent reference implementation (spec-follower, string based) ----------
function refAnswer(rawLine) {
  // strip only U+0020, upper-case a-z only
  let s = '';
  for (let i = 0; i < rawLine.length; i++) {
    const ch = rawLine[i];
    if (ch === ' ') continue;
    s += ch >= 'a' && ch <= 'z' ? String.fromCharCode(ch.charCodeAt(0) - 32) : ch;
  }
  let cc;
  if (s.length >= 2 && s[0] >= 'A' && s[0] <= 'Z' && s[1] >= 'A' && s[1] <= 'Z') {
    cc = s.slice(0, 2);
  } else {
    return 'XX INVALID';
  }
  const ok =
    s.length >= 15 && s.length <= 34 && /^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(s);
  if (!ok) return cc + ' INVALID';
  const rot = s.slice(4) + s.slice(0, 4);
  let r = 0;
  for (let i = 0; i < rot.length; i++) {
    const ch = rot[i];
    if (ch >= '0' && ch <= '9') {
      r = (r * 10 + (ch.charCodeAt(0) - 48)) % 97;
    } else {
      const v = ch.charCodeAt(0) - 55;
      r = (r * 10 + ((v / 10) | 0)) % 97;
      r = (r * 10 + (v % 10)) % 97;
    }
  }
  return cc + (r === 1 ? ' VALID' : ' INVALID');
}

// ---------- generator helpers ----------
let seed = 0xC0FFEE;
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
function ri(n) {
  return Math.floor(rnd() * n);
}
function pick(arr) {
  return arr[ri(arr.length)];
}
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const ALNUM = LETTERS + DIGITS;
const PUNCT = Array.from({ length: 33 }, (_, i) => String.fromCharCode(33 + i)).filter(
  (c) => c !== ' '
);
const NONASCII = ['é', 'É', 'ß', 'İ', 'ø', 'Ω', 'ω', 'Ж', 'ж', 'ñ', 'ü'];

function mapDigits(s) {
  let r = '';
  for (const ch of s) {
    if (ch >= '0' && ch <= '9') r += ch;
    else {
      const v = ch.charCodeAt(0) - 55;
      r += String((v / 10) | 0) + String(v % 10);
    }
  }
  return r;
}
function mod97(digitStr) {
  let r = 0;
  for (let i = 0; i < digitStr.length; i++) r = (r * 10 + (digitStr.charCodeAt(i) - 48)) % 97;
  return r;
}
// Build a string cc + dd + body whose rearranged number is 1 mod 97 (or forced otherwise).
function makeChecksumLine(cc, body, wantValid, ddForced) {
  if (ddForced) return cc + ddForced + body;
  const head = cc + '00' + body;
  const rot = mapDigits(head.slice(4) + head.slice(0, 4));
  const r0 = mod97(rot.slice(0, -2)); // rot without the two check digits
  for (let c = 0; c < 100; c++) {
    if (((r0 * 100 + c) % 97 === 1) === wantValid) {
      return cc + String(c).padStart(2, '0') + body;
    }
  }
  throw new Error('no check digits found');
}
function randomBody(len, alpha) {
  let s = '';
  for (let i = 0; i < len; i++) s += alpha ? pick(LETTERS) : pick(ALNUM);
  return s;
}
function randomCC() {
  if (rnd() < 0.1) return 'XX';
  if (rnd() < 0.1) {
    // random letter pair, sometimes unusual
    return pick(LETTERS) + pick(LETTERS);
  }
  return pick(['GB', 'DE', 'FR', 'NO', 'PL', 'AL', 'RS', 'IL', 'VA', 'BH', 'KW', 'ST', 'LC', 'MU', 'GE', 'LI', 'CZ', 'MK', 'VG', 'SE', 'LB', 'PS', 'FI']);
}
function sprinkleSpaces(s) {
  // groups of four
  let out = '';
  for (let i = 0; i < s.length; i++) {
    out += s[i];
    if (i % 4 === 3 && i !== s.length - 1) out += ' ';
  }
  return out;
}
function randomSpaces(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (rnd() < 0.25) out += ' ';
    out += s[i];
    if (rnd() < 0.25) out += ' ';
  }
  if (rnd() < 0.3) out = '  ' + out;
  if (rnd() < 0.3) out = out + ' ';
  return out;
}
function changeCase(s) {
  let out = '';
  for (const ch of s) {
    if (rnd() < 0.5 && ch >= 'a' && ch <= 'z') out += ch.toUpperCase();
    else if (rnd() < 0.5 && ch >= 'A' && ch <= 'Z') out += ch.toLowerCase();
    else out += ch;
  }
  return out;
}
function oneError(s) {
  const t = s.split('');
  const kind = ri(3);
  if (kind === 0) {
    const i = ri(t.length);
    t[i] = pick(ALNUM.split(''));
  } else if (kind === 1 && t.length > 1) {
    const i = ri(t.length - 1);
    [t[i], t[i + 1]] = [t[i + 1], t[i]];
  } else {
    t[2] = pick(DIGITS);
    t[3] = pick(DIGITS);
  }
  return t.join('');
}

function genLine(kindBias) {
  const r = rnd();
  const cc = randomCC();
  if (r < kindBias.junk) {
    const kind = ri(8);
    if (kind === 0) return '';
    if (kind === 1) return '   ';
    if (kind === 2) return pick(DIGITS.split('')) + randomBody(ri(20), false);
    if (kind === 3) return pick(LETTERS.split(''));
    if (kind === 4) return pick(PUNCT) + randomBody(ri(18), false);
    if (kind === 5) return pick(NONASCII) + randomBody(ri(18), false);
    if (kind === 6) return cc[0] + pick(PUNCT) + randomBody(ri(18), false);
    return randomBody(ri(25), false); // digits/letters junk, maybe starts 2 letters
  }
  // base valid line of chosen length class
  let total;
  const lr = rnd();
  if (lr < 0.12) total = 15;
  else if (lr < 0.2) total = 34;
  else if (lr < 0.3) total = 14; // passes checksum but too short
  else if (lr < 0.4) total = 35; // passes checksum but too long
  else if (lr < 0.5) total = 13 + ri(4); // 13-16
  else if (lr < 0.6) total = 33 + ri(4); // 33-36
  else if (lr < 0.75) total = 35 + ri(36); // 35-70
  else total = 15 + ri(20); // 15-34
  const alpha = rnd() < kindBias.alpha;
  const body = randomBody(total - 4, alpha);
  const ddSpecial = rnd() < 0.25 ? pick(['00', '01', '02', '97', '98', '99']) : null;
  let line = makeChecksumLine(cc, body, rnd() >= kindBias.errorRate, ddSpecial);

  // sometimes inject one error
  if (rnd() < kindBias.errorRate && line.length >= 15 && line.length <= 34) {
    line = oneError(line);
  }
  // sometimes inject odd chars
  if (rnd() < kindBias.odd) {
    const t = line.split('');
    const posKind = ri(3);
    if (posKind === 0) t[ri(t.length)] = pick(PUNCT);
    else if (posKind === 1) t[2 + ri(2)] = pick(LETTERS.split('')); // letter in check digits
    else t[ri(t.length)] = pick(NONASCII);
    line = t.join('');
  }

  // layout
  const lr2 = rnd();
  if (lr2 < 0.35) line = sprinkleSpaces(line);
  else if (lr2 < 0.7) line = randomSpaces(line);
  if (rnd() < kindBias.lower) line = changeCase(line);
  return line;
}

// ---------- test harness ----------
function runMain(inputText) {
  const dir = mkdtempSync(join(tmpdir(), 'iban-test-'));
  const inDir = join(dir, 'in');
  const outDir = join(dir, 'out');
  mkdirSync(inDir);
  mkdirSync(outDir);
  writeFileSync(join(inDir, 'case.in'), inputText, 'utf8');
  execFileSync(
    process.execPath,
    ['/mnt/agents/.tmp/iban-entry/main.ts'],
    { env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir }, stdio: 'pipe' }
  );
  return readFileSync(join(outDir, 'case.out'), 'utf8');
}

let failures = 0;
function checkLine(raw, expected) {
  const got = runMain(raw + '\n').trimEnd('\n');
  if (got !== expected) {
    failures++;
    console.error(`FAIL: ${JSON.stringify(raw)} -> got ${JSON.stringify(got)}, want ${JSON.stringify(expected)}`);
  }
}
function checkBatch(lines) {
  const input = lines.join('\n') + '\n';
  const got = runMain(input);
  const want = lines.map((l) => refAnswer(l)).join('\n') + '\n';
  if (got !== want) {
    const gotLines = got.split('\n');
    const wantLines = want.split('\n');
    for (let i = 0; i < wantLines.length; i++) {
      if (gotLines[i] !== wantLines[i]) {
        failures++;
        console.error(
          `FAIL batch line ${i}: ${JSON.stringify(lines[i])} -> got ${JSON.stringify(gotLines[i])}, want ${JSON.stringify(wantLines[i])}`
        );
      }
    }
    if (gotLines.length !== wantLines.length) {
      failures++;
      console.error(`FAIL batch length: got ${gotLines.length}, want ${wantLines.length}`);
    }
  }
}

// ---------- 1. fixed edge cases (expectations pinned by hand from the rules) ----------
const fixed = [
  ['GB82 WEST 1234 5698 7654 32', 'GB VALID'],
  ['DE89 3704 0044 0532 0130 01', 'DE INVALID'],
  ['12345', 'XX INVALID'],
  ['', 'XX INVALID'],
  ['   ', 'XX INVALID'],
  ['A', 'XX INVALID'],
  ['AB', 'AB INVALID'],
  ['gb82 west 1234 5698 7654 32', 'GB VALID'],
  ['  GB82  WEST 1234 5698 7654 32  ', 'GB VALID'],
  ['GB82-WEST-1234-5698-7654-32', 'GB INVALID'],
  ['GB8A WEST 1234 5698 7654 32', 'GB INVALID'],
  ['ÍB363604407884533003', 'XX INVALID'],
  ['GÍB82540050944221304033634906526', 'XX INVALID'],
  ['GI811427Û393U9019L7W', 'GI INVALID'],
  ['g{b82west12345698765432', 'XX INVALID'],
  ['`GB82WEST12345698765432', 'XX INVALID'],
  ['GB82WEST1234569876543@', 'GB INVALID'],
  ['NO71Q1223811277', 'NO VALID'],
  ['VA005729125735O2340', 'VA VALID'],
  ['RS01W904999B58R535IJ490L756', 'RS VALID'],
  ['IL9997128536H0L0OD3097218XA133605', 'IL VALID'],
  ['XX831234567890123456', 'XX VALID'],
  ['AZ17206969X829', 'AZ INVALID'],
  ['AL273010411261D26162815820287B11031', 'AL INVALID'],
  ['ΩΩ12', 'XX INVALID'],
  ['ß1AB', 'XX INVALID'],
  ['Aß12ABCDEFGHIJKLM', 'XX INVALID'],
];
for (const [raw, want] of fixed) checkLine(raw, want);

// fixed cases must also match the reference implementation
for (const [raw] of fixed) {
  const want = refAnswer(raw);
  const got = runMain(raw + '\n').trimEnd('\n');
  if (got !== want) {
    failures++;
    console.error(`FAIL ref-cross ${JSON.stringify(raw)}: got ${JSON.stringify(got)}, ref ${JSON.stringify(want)}`);
  }
}

// ---------- 2. batch of generated fuzz across all kinds ----------
const biases = [
  { junk: 0.4, alpha: 0.3, errorRate: 0.1, odd: 0.05, lower: 0.3 }, // fewer-than-2-letters heavy
  { junk: 0.1, alpha: 0.3, errorRate: 0.1, odd: 0.05, lower: 0.7 }, // layouts, lower/mixed
  { junk: 0.15, alpha: 0.5, errorRate: 0.3, odd: 0.15, lower: 0.3 }, // single errors + odd chars
  { junk: 0.05, alpha: 0.8, errorRate: 0.05, odd: 0.1, lower: 0.3 }, // letters heavy
  { junk: 0.3, alpha: 0.3, errorRate: 0.2, odd: 0.2, lower: 0.4 }, // mixed
];
for (const b of biases) {
  const lines = [];
  for (let i = 0; i < 4000; i++) lines.push(genLine(b));
  checkBatch(lines);
}

// ---------- 3. all check-digit specials valid & invalid ----------
{
  const lines = [];
  for (const dd of ['00', '01', '02', '97', '98', '99']) {
    for (let i = 0; i < 50; i++) {
      const total = pick([15, 20, 34]);
      lines.push(makeChecksumLine(randomCC(), randomBody(total - 4, rnd() < 0.5), true, dd));
      lines.push(makeChecksumLine(randomCC(), randomBody(total - 4, rnd() < 0.5), false, dd));
    }
  }
  checkBatch(lines);
}

// ---------- 4. boundary lengths 13..16, 33..36 that pass checksum ----------
{
  const lines = [];
  for (const total of [13, 14, 15, 16, 33, 34, 35, 36]) {
    for (let i = 0; i < 200; i++) {
      lines.push(makeChecksumLine(randomCC(), randomBody(total - 4, rnd() < 0.5), true, null));
    }
  }
  checkBatch(lines);
}

// ---------- 5. non-ASCII letters, both cases, every position class ----------
{
  const lines = [];
  for (const ch of NONASCII) {
    lines.push(ch + 'B82WEST12345698765432');
    lines.push('G' + ch + '82WEST12345698765432');
    lines.push('GB82WEST1234' + ch + '98765432');
    lines.push('GB82' + ch + 'EST12345698765432');
    lines.push('GB82WEST1234569876543' + ch);
    lines.push(ch);
    lines.push('AB' + ch + 'CD');
    lines.push(ch.toLowerCase() + 'B82west12345698765432');
  }
  checkBatch(lines);
}

// ---------- 6. punctuation everywhere ----------
{
  const lines = [];
  for (const p of PUNCT) {
    lines.push(p + 'B82WEST12345698765432');
    lines.push('G' + p + '82WEST12345698765432');
    lines.push('GB82WEST1234' + p + '98765432');
    lines.push('GB82' + p + 'EST12345698765432');
    lines.push('GB82WEST12345698765432' + p);
    lines.push(p);
  }
  checkBatch(lines);
}

// ---------- 7. public example 2 cross-check (validates ref vs kit answers) ----------
{
  const kit = '/mnt/agents/.tmp/iban-task/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9-kit/examples';
  const inText = readFileSync(join(kit, 'input/ex2-edges.in'), 'utf8');
  const wantText = readFileSync(join(kit, 'reference/ex2-edges.out'), 'utf8');
  const lines = inText.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  const refOut = lines.map((l) => refAnswer(l)).join('\n') + '\n';
  if (refOut !== wantText) {
    failures++;
    console.error('FAIL: reference implementation disagrees with kit ex2-edges.out');
  }
  const got = runMain(inText);
  if (got !== wantText) {
    failures++;
    console.error('FAIL: main.ts disagrees with kit ex2-edges.out');
  }
}

// ---------- 8. large input: practice-size timing + memory ----------
{
  const kit = '/mnt/agents/.tmp/iban-task/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9-kit/examples';
  const inText = readFileSync(join(kit, 'input/p1-practice.in'), 'utf8');
  const wantText = readFileSync(join(kit, 'reference/p1-practice.out'), 'utf8');
  const t0 = process.hrtime.bigint();
  const got = runMain(inText);
  const t1 = process.hrtime.bigint();
  if (got !== wantText) {
    failures++;
    const gl = got.split('\n');
    const wl = wantText.split('\n');
    let shown = 0;
    for (let i = 0; i < wl.length && shown < 5; i++) {
      if (gl[i] !== wl[i]) {
        console.error(`FAIL practice line ${i}: got ${JSON.stringify(gl[i])}, want ${JSON.stringify(wl[i])}`);
        shown++;
      }
    }
  } else {
    console.log(`practice 95189 lines: OK, wall ${(Number(t1 - t0) / 1e6).toFixed(0)} ms (incl. node start)`);
  }
}

console.log(failures === 0 ? 'ALL TESTS PASSED' : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
