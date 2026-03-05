# CLI E2E Test Harness

A standalone test runner for end-to-end testing of CLI tools. Define test scenarios in YAML, run them against any command-line program, and get TAP13-compliant output.

Spawn CLI tools as child processes, feed them input, and assert on their stdout, stderr, and exit codes — no test framework required.

## Features

- **YAML test scenarios** — declarative `.e2e.yaml` files define commands, inputs, and assertions
- **Rich assertions** — `contains`, `matches` (regex), `equals`, `empty`, `json` (deep equal), and `snapshot`
- **JSON path assertions** — assert on nested JSON fields using dot notation (`data.items.0.name`)
- **Multi-step scenarios** — sequential commands sharing a temp directory
- **Stdin injection** — pipe string content to child process stdin
- **Snapshot testing** — compare stdout against saved snapshots, update with `--update-snapshots`
- **Parallel execution** — run independent scenarios concurrently with `--parallel`
- **Glob filtering** — `--include` and `--exclude` patterns for selective test runs
- **Setup/teardown** — run shell commands before and after each scenario
- **Environment variables** — per-scenario and per-step env injection
- **TAP13 output** — standard format for easy CI integration
- **Temp directory isolation** — each scenario gets a fresh temp dir, cleaned up automatically

## Installation

Requires **Node.js 18+**.

```bash
git clone <repo-url>
cd e2e-harness
npm install
npx tsc
```

Verify the installation:

```bash
node dist/cli.js --version
# 1.0.0
```

## Quick Start

Create a test file `my-tests/hello.e2e.yaml`:

```yaml
name: "echo hello"
command: "echo"
args: ["hello", "world"]
assertions:
  exitCode: 0
  stdout:
    contains: ["hello", "world"]
    equals: "hello world"
  stderr:
    empty: true
```

Run it:

```bash
node dist/cli.js run my-tests/
```

Output:

```
TAP version 13
1..1
ok 1 - echo hello
# passed: 1, failed: 0, total: 1
```

## Usage

```
Usage: e2e-harness run <path> [options]

Run E2E test scenarios from YAML files.

Arguments:
  path                  Directory or file containing .e2e.yaml test scenarios

Options:
  --include <glob>      Only run scenarios from matching files (repeatable)
  --exclude <glob>      Skip scenarios from matching files (repeatable)
  --timeout <ms>        Default timeout per step in milliseconds (default: 10000)
  --parallel            Run independent scenarios concurrently
  --update-snapshots    Create or update snapshot files
  --verbose             Show stdout/stderr for passing tests; preserve temp dirs on failure
  --cwd <dir>           Base working directory for commands (default: cwd)
  --help                Show this help message
  --version             Show version number
```

### Run all tests in a directory

```bash
node dist/cli.js run tests/e2e/
```

### Filter with globs

```bash
node dist/cli.js run tests/e2e/ --include "**/*stdin*" --exclude "*slow*"
```

### Set timeout and run in parallel

```bash
node dist/cli.js run tests/e2e/ --timeout 5000 --parallel
```

### Update snapshots

```bash
node dist/cli.js run tests/e2e/ --update-snapshots
```

## YAML Test File Format

### Single-Command Scenario

```yaml
name: "grep version output"
command: "node"
args: ["my-cli.js", "--version"]
timeout: 5000
env:
  NODE_ENV: "test"
assertions:
  exitCode: 0
  stdout:
    matches: "^\\d+\\.\\d+\\.\\d+"
  stderr:
    empty: true
```

### Multi-Step Scenario

Steps run sequentially and share a temp directory:

```yaml
name: "init then check status"
setup: "echo '{}' > config.json"
teardown: "rm -f config.json"
steps:
  - command: "node"
    args: ["my-cli.js", "init", "--name", "test-project"]
    assertions:
      exitCode: 0
      stdout:
        contains: ["initialized"]
  - command: "node"
    args: ["my-cli.js", "status"]
    assertions:
      exitCode: 0
      stdout:
        json:
          name: "test-project"
          status: "ready"
```

### JSON Path Assertions

Use dot notation to assert on nested fields. Array indices are numeric segments:

```yaml
name: "api response structure"
command: "node"
args: ["api-client.js", "list"]
assertions:
  exitCode: 0
  stdout:
    json:
      status: "ok"
      data.count: 3
      data.items.0.name: "alpha"
      meta.tags: ["a", "b"]
```

### Snapshot Testing

Compare stdout against a saved snapshot file stored in `__snapshots__/`:

```yaml
name: "help output snapshot"
command: "node"
args: ["my-cli.js", "--help"]
assertions:
  exitCode: 0
  stdout:
    snapshot: true
```

Run with `--update-snapshots` to create or refresh snapshots.

## Assertion Reference

| Type | Stream | Description |
|------|--------|-------------|
| `contains` | stdout/stderr | Array of substrings; all must be present |
| `matches` | stdout/stderr | Regex pattern tested against full output |
| `equals` | stdout/stderr | Exact match (trailing newline trimmed) |
| `empty` | stdout/stderr | Must be empty or whitespace-only |
| `json` | stdout/stderr | Deep-equal JSON; supports dot-path keys |
| `snapshot` | stdout/stderr | Compare against saved `.snap` file |
| `exitCode` | — | Exact integer match on process exit code |

Multiple assertions on the same stream are ANDed — all must pass.

## Tech Stack

- **Language**: TypeScript (strict mode)
- **Runtime**: Node.js 18+
- **Dependencies**: [js-yaml](https://github.com/nodeca/js-yaml) (YAML parsing) — sole runtime dependency
- **Test runner**: `node --test` (built-in)
- **Output format**: TAP version 13

## Architecture

```
src/
  cli.ts            CLI argument parsing and entry point
  runner.ts         Orchestrates scenario execution
  executor.ts       Spawns child processes via child_process.spawn
  assertions.ts     All assertion logic (contains, matches, json, etc.)
  discovery.ts      Finds and parses .e2e.yaml files, glob matching
  reporter.ts       TAP13 output formatter
  snapshot.ts       Snapshot comparison and update logic
  types.ts          Shared TypeScript interfaces
```

**Data flow**: `cli` parses args and calls `runner`, which uses `discovery` to find and parse YAML files. For each scenario, `runner` creates a temp directory, runs setup, passes steps to `executor` (which spawns child processes), evaluates results with `assertions`, runs teardown, and cleans up. Finally, `reporter` formats all results as TAP13.

## Testing

### Unit tests

```bash
node --test tests/unit/*.test.js
```

120 unit tests across 7 test files covering all modules.

### E2E self-tests

The harness tests itself — 10 YAML scenarios in `tests/e2e/` exercise the harness CLI against fixture scripts:

```bash
node dist/cli.js run tests/e2e/
```

### Test fixtures

Simple scripts in `tests/fixtures/` used by both unit and E2E tests:

| Fixture | Purpose |
|---------|---------|
| `echo.js` | Echoes arguments to stdout |
| `exit-code.js` | Exits with specified code |
| `stdin-reader.js` | Reads stdin and outputs it |
| `slow-process.js` | Sleeps for configurable duration |
| `env-printer.js` | Prints environment variables |
| `json-output.js` | Outputs a JSON object |
| `stderr-writer.js` | Writes to stderr |

## Error Messages

| Message | Cause |
|---------|-------|
| `error: subcommand required` | No subcommand provided — use `run` |
| `error: path argument required` | Missing path after `run` |
| `error: unknown option '<flag>'` | Unrecognized CLI flag |
| `no test files found` | No `.e2e.yaml` files at the given path |
| `process timed out after <N>ms` | Process exceeded its timeout |
| `snapshot file not found; run with --update-snapshots to create` | No snapshot exists yet |

## License

MIT
