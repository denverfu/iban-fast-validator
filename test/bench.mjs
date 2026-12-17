import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';

// bench a main.ts variant against the practice input; verify output matches reference
const kit = '/mnt/agents/.tmp/iban-task/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9-kit/examples';
const inputFile = process.argv[2] || join(kit, 'input/p1-practice.in');
const expected = readFileSync(join(kit, 'reference/p1-practice.out'), 'utf8');
const src = process.argv[3] || '/mnt/agents/.tmp/iban-entry/main.ts';

const dir = mkdtempSync(join(tmpdir(), 'iban-bench-'));
const inDir = join(dir, 'in');
const outDir = join(dir, 'out');
mkdirSync(inDir);
mkdirSync(outDir);
const inName = 'case.in';
// copy input as case.in
writeFileSync(join(inDir, inName), readFileSync(inputFile));

function once() {
  const t0 = process.hrtime.bigint();
  execFileSync(process.execPath, [src], {
    env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir },
    stdio: 'pipe',
  });
  const t1 = process.hrtime.bigint();
  const got = readFileSync(join(outDir, 'case.out'), 'utf8');
  if (got !== expected) {
    console.error('OUTPUT MISMATCH');
    process.exit(1);
  }
  return Number(t1 - t0) / 1e6;
}

once(); // warm
const times = [];
for (let i = 0; i < 9; i++) times.push(once());
times.sort((a, b) => a - b);
console.log(`${src}`);
console.log(`  min ${times[0].toFixed(1)} ms  median ${times[4].toFixed(1)} ms  max ${times[8].toFixed(1)} ms`);
