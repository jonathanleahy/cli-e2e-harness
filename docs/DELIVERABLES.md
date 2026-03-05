# DELIVERABLES - P036 CLI E2E Test Harness

## Summary

Built a CLI E2E test harness that runs YAML-defined test scenarios against CLI programs. Produces TAP13-compliant output. All 19 FRs implemented including nice-to-haves (FR-16 Snapshot Testing, FR-17 Parallel Execution).

## Test Results (from `node --test` output)

```
# tests 120
# suites 40
# pass 120
# fail 0
```

## E2E Self-Test Results (from `node dist/cli.js run tests/e2e/`)

```
TAP version 13
1..10
ok 1 - echo basic output
ok 2 - exit code nonzero
ok 3 - stdin piping
ok 4 - fast process under timeout
ok 5 - multi-step workflow
ok 6 - environment variables
ok 7 - json output assertions
ok 8 - stderr assertions
ok 9 - setup and teardown
ok 10 - regex matching
# passed: 10, failed: 0, total: 10
```

**Total tests: 130** (120 unit + 10 E2E self-tests)

## File Layout

```
src/
  types.ts          # Shared TypeScript types
  cli.ts            # CLI argument parsing and entry point
  runner.ts         # Orchestrates scenario execution
  executor.ts       # Spawns child processes, captures output
  assertions.ts     # All assertion logic
  discovery.ts      # Finds and parses YAML test files
  reporter.ts       # TAP output formatter
  snapshot.ts       # Snapshot comparison and update logic
tests/
  unit/
    assertions.test.js   # 35 tests
    cli.test.js          # 14 tests
    discovery.test.js    # 18 tests
    executor.test.js     # 11 tests
    reporter.test.js     # 8 tests
    runner.test.js        # 27 tests
    snapshot.test.js     # 7 tests
  fixtures/
    echo.js              # Echoes args to stdout
    exit-code.js         # Exits with specified code
    stdin-reader.js      # Reads stdin and outputs it
    slow-process.js      # Sleeps for configurable duration
    env-printer.js       # Prints environment variables
    json-output.js       # Outputs JSON to stdout
    stderr-writer.js     # Writes to stderr
  e2e/
    01-echo-basic.e2e.yaml
    02-exit-code.e2e.yaml
    03-stdin-piping.e2e.yaml
    04-timeout.e2e.yaml
    05-multi-step.e2e.yaml
    06-env-vars.e2e.yaml
    07-json-output.e2e.yaml
    08-stderr.e2e.yaml
    09-setup-teardown.e2e.yaml
    10-regex-match.e2e.yaml
docs/
  README.md
  DELIVERABLES.md
  lint-output.txt
```

## Implemented Features

| FR | Feature | Status |
|----|---------|--------|
| FR-1 | YAML Test File Parsing | Implemented |
| FR-2 | Process Spawning | Implemented |
| FR-3 | Stdin Injection | Implemented |
| FR-4 | Stdout/Stderr Assertions | Implemented |
| FR-5 | Exit Code Assertions | Implemented |
| FR-6 | Timeout Handling | Implemented |
| FR-7 | Multi-Step Scenarios | Implemented |
| FR-8 | YAML Test Discovery | Implemented |
| FR-9 | TAP Output | Implemented |
| FR-10 | Glob-Based Test Filtering | Implemented |
| FR-11 | Temp Directory Management | Implemented |
| FR-12 | Environment Variable Injection | Implemented |
| FR-13 | Setup/Teardown Commands | Implemented |
| FR-14 | Output Capture to File | Implemented |
| FR-15 | JSON Path Assertions | Implemented |
| FR-16 | Snapshot Testing (nice-to-have) | Implemented |
| FR-17 | Parallel Execution (nice-to-have) | Implemented |
| FR-18 | CLI Argument Parsing | Implemented |
| FR-19 | Self-Test Meta-Scenario | Implemented |

## Nice-to-Have Features

### Implemented
- FR-16: Snapshot Testing — full snapshot create/update/match/diff
- FR-17: Parallel Execution — concurrent scenarios with file-order output

## FR Criterion Coverage

| FR | Criterion | Test |
|----|-----------|------|
| FR-1 | Single-command parsing | discovery.test.js: "parses single-command scenario (TS-1)" |
| FR-1 | Multi-step parsing | discovery.test.js: "parses multi-step scenario (TS-2)" |
| FR-1 | Default values | discovery.test.js: "applies defaults for omitted fields (TS-3)" |
| FR-1 | Invalid YAML error | discovery.test.js: "throws on invalid YAML (TS-4)" |
| FR-1 | Missing required fields | discovery.test.js: "throws on missing name field (TS-5)" |
| FR-2 | Spawn with args | executor.test.js: "spawns process and captures stdout" |
| FR-2 | Custom cwd | executor.test.js: "runs process in specified cwd" |
| FR-2 | Env vars | executor.test.js: "passes env vars to process (TS-47)" |
| FR-2 | Captures stdout/stderr | executor.test.js: "captures stderr output" |
| FR-2 | Returns exit code | executor.test.js: "captures nonzero exit code" |
| FR-3 | String stdin | executor.test.js: "pipes stdin to process (TS-8)" |
| FR-3 | Empty stdin | executor.test.js: "handles empty stdin (TS-9)" |
| FR-4 | contains | assertions.test.js: "passes when all substrings found (TS-10)" |
| FR-4 | matches | assertions.test.js: "passes when regex matches (TS-12)" |
| FR-4 | equals | assertions.test.js: "passes with exact match after trimming (TS-14)" |
| FR-4 | empty | assertions.test.js: "passes when stderr is empty (TS-16)" |
| FR-4 | json | assertions.test.js: "passes on deep equal (TS-18)" |
| FR-4 | Multiple ANDed | assertions.test.js: "all pass when stdout satisfies all assertions" |
| FR-4 | Truncation | assertions.test.js: "truncates actual output to 200 chars" |
| FR-5 | Exit code match | assertions.test.js: "passes when exit code matches (TS-22)" |
| FR-5 | Nonzero match | assertions.test.js: "passes for nonzero exit code match (TS-23)" |
| FR-5 | Timeout kill | assertions.test.js: "fails with timeout diagnostic (TS-25)" |
| FR-6 | Process killed | executor.test.js: "kills process on timeout" |
| FR-6 | CLI default | runner.test.js: "uses CLI default timeout (TS-27)" |
| FR-7 | Sequential | runner.test.js: "runs steps sequentially sharing temp dir" |
| FR-7 | Skip on failure | runner.test.js: "skips remaining steps on failure (TS-30)" |
| FR-7 | Shared temp | runner.test.js: "runs steps sequentially sharing temp dir" |
| FR-7 | Subtests | reporter.test.js: "outputs subtests for multi-step scenarios" |
| FR-8 | Recursive walk | discovery.test.js: "finds files recursively" |
| FR-8 | Single file | discovery.test.js: "handles single file path (TS-34)" |
| FR-8 | No files found | discovery.test.js: "returns empty for no files found (TS-35)" |
| FR-9 | TAP version 13 | reporter.test.js: "outputs TAP version header (TS-36)" |
| FR-9 | Plan line | reporter.test.js: "outputs plan line (TS-37)" |
| FR-9 | ok/not ok | reporter.test.js: "outputs ok for passing test (TS-38)" |
| FR-9 | YAML diagnostics | reporter.test.js: "outputs not ok with diagnostics (TS-39)" |
| FR-9 | Summary on stderr | reporter.test.js: "outputs summary on stderr (TS-40)" |
| FR-10 | Include filter | discovery.test.js: "applies include filter (TS-41)" |
| FR-10 | Exclude filter | discovery.test.js: "applies exclude filter (TS-42)" |
| FR-10 | Include then exclude | discovery.test.js: "applies include then exclude (TS-43)" |
| FR-11 | Fresh temp dir | runner.test.js: "creates and cleans up temp dir (TS-44)" |
| FR-12 | Scenario env | runner.test.js: "injects scenario-level env vars (TS-47)" |
| FR-12 | Step override | runner.test.js: "step-level env overrides scenario-level (TS-48)" |
| FR-13 | Setup runs | runner.test.js: "runs setup before command (TS-50)" |
| FR-13 | Teardown after fail | runner.test.js: "runs teardown even after failure (TS-51)" |
| FR-13 | Setup failure | runner.test.js: "fails scenario when setup fails (TS-52)" |
| FR-15 | Nested dot path | assertions.test.js: "resolves nested dot path (TS-54)" |
| FR-15 | Array index | assertions.test.js: "resolves array index (TS-55)" |
| FR-15 | Path not found | assertions.test.js: "fails when path not found (TS-56)" |
| FR-15 | Deep equal at path | assertions.test.js: "deep equals at path for arrays (TS-57)" |
| FR-16 | Create snapshot | snapshot.test.js: "creates new snapshot (TS-58)" |
| FR-16 | Match existing | snapshot.test.js: "matches existing snapshot (TS-59)" |
| FR-16 | Mismatch | snapshot.test.js: "fails on snapshot mismatch (TS-60)" |
| FR-16 | Missing file | snapshot.test.js: "fails when snapshot file missing (TS-61)" |
| FR-16 | Update existing | snapshot.test.js: "updates existing snapshot (TS-62)" |
| FR-17 | Parallel isolation | runner.test.js: "runs scenarios in parallel with isolation (TS-63)" |
| FR-17 | File order output | runner.test.js: "maintains file order in output (TS-64)" |
| FR-18 | No subcommand | cli.test.js: "returns error when no subcommand (TS-66)" |
| FR-18 | Missing path | cli.test.js: "returns error when missing path (TS-67)" |
| FR-18 | Help flag | cli.test.js: "returns help flag (TS-68)" |
| FR-18 | Version flag | cli.test.js: "returns version flag (TS-69)" |
| FR-18 | Unknown option | cli.test.js: "returns error on unknown option (TS-70)" |
| FR-18 | Timeout flag | cli.test.js: "parses --timeout flag (TS-71)" |
| FR-19 | Self-test | 10 E2E scenarios in tests/e2e/ |

## Edge Cases Covered

| EC | Description | Test |
|----|-------------|------|
| EC-3 | Empty YAML file | discovery.test.js: "throws on empty file" |
| EC-4 | Special chars in name | snapshot.test.js: "removes special characters" |
| EC-7 | Empty steps array | runner.test.js: "passes trivially with empty steps" |
| EC-8 | Numeric keys on objects | assertions.test.js: "handles numeric keys on objects" |
| EC-10 | No assertions | runner.test.js: "passes when no assertions specified" |
| EC-11 | Multiline stdin | executor.test.js: "handles multiline stdin" |
| EC-12 | Trailing newline in equals | assertions.test.js: "passes with exact match after trimming" |
| EC-13 | Multiple include patterns | discovery.test.js: "handles multiple include patterns ORed" |
| EC-14 | Teardown after setup fail | runner.test.js: "runs teardown even when setup fails" |
| EC-15 | Nonexistent path | discovery.test.js: "returns empty for nonexistent path" |

## Dependencies

- **Runtime**: `js-yaml` (4.1.0) — YAML parsing
- **Dev**: `typescript` (5.3.3), `@types/node` (20.11.0), `@types/js-yaml` (4.0.9)
