# CLI E2E Test Harness

A command-line tool for running end-to-end tests against CLI programs, defined in YAML test scenario files.

## Quick Start

```bash
npm install
npx tsc
node dist/cli.js run tests/e2e/
```

## Installation

Requires Node.js 18+.

```bash
npm install
npx tsc
```

Verify:
```bash
node dist/cli.js --version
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

## Examples

### Run all tests in a directory
```bash
node dist/cli.js run tests/e2e/
```

Output:
```
TAP version 13
1..10
ok 1 - echo basic output
ok 2 - exit code nonzero
ok 3 - stdin piping
...
# passed: 10, failed: 0, total: 10
```

### Run with glob filter
```bash
node dist/cli.js run tests/e2e/ --include "*stdin*"
```

### Run with timeout and parallel
```bash
node dist/cli.js run tests/e2e/ --timeout 5000 --parallel
```

## YAML Test File Format

### Single-Command Scenario
```yaml
name: "echo basic output"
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

### Multi-Step Scenario
```yaml
name: "write then read"
setup: "echo init > state.txt"
teardown: "rm -f state.txt"
steps:
  - command: "cat"
    args: ["state.txt"]
    assertions:
      exitCode: 0
      stdout:
        contains: ["init"]
  - command: "echo"
    args: ["done"]
    assertions:
      exitCode: 0
```

### JSON Path Assertions
```yaml
name: "json deep check"
command: "my-api"
assertions:
  stdout:
    json:
      status: "ok"
      data.count: 3
      data.items.0.name: "alpha"
```

### Snapshot Testing
```yaml
name: "help output snapshot"
command: "my-cli"
args: ["--help"]
assertions:
  stdout:
    snapshot: true
```

## Assertion Types

| Type | Description | Example |
|------|-------------|---------|
| `contains` | Array of substrings that must all appear | `contains: ["hello", "world"]` |
| `matches` | Regex pattern (full string match) | `matches: "count: \\d+"` |
| `equals` | Exact string match (trailing newline trimmed) | `equals: "hello world"` |
| `empty` | Stream must be empty/whitespace-only | `empty: true` |
| `json` | Deep equal JSON comparison; supports dot-path notation | `json: { status: "ok" }` |
| `snapshot` | Compare against saved snapshot file | `snapshot: true` |

## Error Messages

| Message | Cause | Resolution |
|---------|-------|------------|
| `error: subcommand required` | No subcommand provided | Use `run` subcommand |
| `error: path argument required` | Missing path after `run` | Provide a path |
| `error: unknown option '<flag>'` | Unrecognized CLI flag | Check supported options |
| `no test files found` | No `.e2e.yaml` files in path | Check path and filters |
| `process timed out after <N>ms` | Process exceeded timeout | Increase timeout or fix slow process |
| `snapshot file not found` | No snapshot exists | Run with `--update-snapshots` |
