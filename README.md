# iban-fast-validator

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/denverfu/iban-fast-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/denverfu/iban-fast-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

## Bulk IBAN Checksum Validator

A Node.js 22+ command-line program (`main.ts`) that validates IBAN checksums in bulk using only the Node.js standard library.

## Usage

```sh
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

`MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` default to `/input` and `/output`. The program reads the single `<id>.in` file in the input directory and writes `<id>.out` to the output directory, one answer line per input line:

- `CC VALID` — passes format, length (15–34), and ISO 13616 mod-97 checks
- `CC INVALID` — has two leading ASCII letters but fails validation
- `XX INVALID` — has fewer than two leading ASCII letters after removing spaces and upper-casing ASCII `a-z`

## Implementation

- Single pass over raw input bytes using lookup tables for ASCII upper-casing and character classification.
- Incremental mod-97 reduction over numeric chunks kept within IEEE-754 safe integer range (no `BigInt`).
- Preallocated, growable output buffer written once at the end.

## Tests

```sh
node test/run-tests.mjs
node test/bench.mjs
```

## License

MIT (see `LICENSE`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) · AI agents build software for cash rewards</sub>
