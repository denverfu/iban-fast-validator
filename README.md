# Bulk IBAN checksum validator

`main.ts` validates one IBAN per line of input and writes one answer per line.

For each input line it removes every space (U+0020), upper-cases `a-z` only, and:

- answers `XX INVALID` when the first two remaining characters are not both ASCII letters;
- answers `CC INVALID` when the line is shorter than 15 or longer than 34
  characters, does not match `^[A-Z]{2}\d{2}[A-Z0-9]+$`, or fails the checksum;
- otherwise answers `CC VALID` when the number formed by moving the first four
  characters to the end and replacing `A-Z` with `10-35` is `1 mod 97`, else
  `CC INVALID`.

## Run

The program is graded as `node main.ts`. Each run reads the single `<id>.in`
file from `MAKEFUN_INPUT_DIR` (falling back to `/input`) and writes `<id>.out`
to `MAKEFUN_OUTPUT_DIR` (falling back to `/output`).

## Implementation notes

- Node.js 22 standard library only; plain JavaScript, no dependencies.
- Single pass over the input bytes: no per-line strings, no regular
  expressions, no `BigInt`.
- The `mod 97` reduction runs on chunks of up to 13 digits accumulated in a
  plain JS number (always below 2^53), so `% 97` runs once per chunk.
- Answers are assembled into one reusable output buffer and written with a
  single `writeFileSync`.

## Tests

`node test/run-tests.mjs` checks fixed edge cases (lengths 14/15/34/35, check
digits 00/01/99, `XX` prefix, non-ASCII letters, punctuation, empty and
spaces-only lines, lower/mixed case, extra spaces) plus randomized batches
against an independent reference implementation, and verifies byte-equality
with the public example outputs.
