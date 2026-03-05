import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { run } from '../../dist/runner.js';

const fixturesDir = path.resolve('tests/fixtures');
let tmpDir;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function makeConfig(overrides = {}) {
  return {
    subcommand: 'run',
    path: tmpDir,
    include: [],
    exclude: [],
    timeout: 10000,
    parallel: false,
    updateSnapshots: false,
    verbose: false,
    cwd: process.cwd(),
    ...overrides,
  };
}

function writeScenario(filename, content) {
  fs.writeFileSync(path.join(tmpDir, filename), content);
}

describe('runner - basic execution', () => {
  it('runs a passing scenario', async () => {
    writeScenario('pass.e2e.yaml', `
name: "echo pass"
command: "node"
args: ["${fixturesDir}/echo.js", "hello"]
assertions:
  exitCode: 0
  stdout:
    contains: ["hello"]
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes('TAP version 13'));
    assert.ok(result.stdout.includes('ok 1'));
  });

  it('runs a failing scenario', async () => {
    writeScenario('fail.e2e.yaml', `
name: "exit code fail"
command: "node"
args: ["${fixturesDir}/exit-code.js", "1"]
assertions:
  exitCode: 0
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 1);
    assert.ok(result.stdout.includes('not ok 1'));
  });

  it('returns error when no test files found (TS-35)', async () => {
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 1);
    assert.ok(result.stderr.includes('no test files found'));
  });
});

describe('runner - stdin (TS-8)', () => {
  it('pipes stdin to process', async () => {
    writeScenario('stdin.e2e.yaml', `
name: "stdin test"
command: "node"
args: ["${fixturesDir}/stdin-reader.js"]
stdin: "hello from stdin"
assertions:
  exitCode: 0
  stdout:
    contains: ["hello from stdin"]
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes('ok 1'));
  });
});

describe('runner - timeout (TS-26)', () => {
  it('kills slow process', async () => {
    writeScenario('timeout.e2e.yaml', `
name: "timeout test"
command: "node"
args: ["${fixturesDir}/slow-process.js", "30000"]
timeout: 200
assertions:
  exitCode: 0
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 1);
    assert.ok(result.stdout.includes('not ok 1'));
  });

  it('uses CLI default timeout (TS-27)', async () => {
    writeScenario('timeout2.e2e.yaml', `
name: "cli timeout"
command: "node"
args: ["${fixturesDir}/slow-process.js", "30000"]
assertions:
  exitCode: 0
`);
    const result = await run(makeConfig({ timeout: 200 }));
    assert.equal(result.exitCode, 1);
  });
});

describe('runner - multi-step (TS-29)', () => {
  it('runs steps sequentially sharing temp dir (TS-31)', async () => {
    writeScenario('multi.e2e.yaml', `
name: "multi step"
steps:
  - command: "sh"
    args: ["-c", "echo step1 > step1.txt && echo step1"]
    assertions:
      exitCode: 0
      stdout:
        contains: ["step1"]
  - command: "sh"
    args: ["-c", "cat step1.txt"]
    assertions:
      exitCode: 0
      stdout:
        contains: ["step1"]
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes('ok 1'));
  });

  it('skips remaining steps on failure (TS-30)', async () => {
    writeScenario('skip.e2e.yaml', `
name: "skip steps"
steps:
  - command: "node"
    args: ["${fixturesDir}/exit-code.js", "1"]
    assertions:
      exitCode: 0
  - command: "node"
    args: ["${fixturesDir}/echo.js", "should not run"]
    assertions:
      exitCode: 0
  - command: "node"
    args: ["${fixturesDir}/echo.js", "also skipped"]
    assertions:
      exitCode: 0
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 1);
    assert.ok(result.stdout.includes('# SKIP'));
  });
});

describe('runner - environment variables', () => {
  it('injects scenario-level env vars (TS-47)', async () => {
    writeScenario('env.e2e.yaml', `
name: "env test"
command: "node"
args: ["${fixturesDir}/env-printer.js", "MY_VAR"]
env:
  MY_VAR: "hello"
assertions:
  exitCode: 0
  stdout:
    contains: ["MY_VAR=hello"]
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
  });

  it('step-level env overrides scenario-level (TS-48)', async () => {
    writeScenario('env-override.e2e.yaml', `
name: "env override"
env:
  X: "a"
steps:
  - command: "node"
    args: ["${fixturesDir}/env-printer.js", "X"]
    env:
      X: "b"
    assertions:
      exitCode: 0
      stdout:
        contains: ["X=b"]
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
  });
});

describe('runner - setup/teardown', () => {
  it('runs setup before command (TS-50)', async () => {
    writeScenario('setup.e2e.yaml', `
name: "setup test"
command: "cat"
args: ["setup.txt"]
setup: "echo init > setup.txt"
assertions:
  exitCode: 0
  stdout:
    contains: ["init"]
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
  });

  it('runs teardown even after failure (TS-51)', async () => {
    writeScenario('teardown.e2e.yaml', `
name: "teardown test"
command: "node"
args: ["${fixturesDir}/exit-code.js", "1"]
teardown: "echo done"
assertions:
  exitCode: 0
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 1);
    // Teardown should have run (no crash)
  });

  it('fails scenario when setup fails (TS-52)', async () => {
    writeScenario('setup-fail.e2e.yaml', `
name: "setup fail"
command: "echo"
args: ["hello"]
setup: "exit 1"
assertions:
  exitCode: 0
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 1);
    assert.ok(result.stdout.includes('not ok 1'));
  });

  it('runs teardown even when setup fails (EC-14)', async () => {
    writeScenario('setup-fail-teardown.e2e.yaml', `
name: "setup fail teardown"
command: "echo"
args: ["hello"]
setup: "exit 1"
teardown: "echo cleanup"
`);
    const result = await run(makeConfig());
    // Should not crash - teardown runs even after setup failure
    assert.equal(result.exitCode, 1);
  });
});

describe('runner - json assertions', () => {
  it('validates json output (TS-18)', async () => {
    writeScenario('json.e2e.yaml', `
name: "json test"
command: "node"
args: ["${fixturesDir}/json-output.js"]
assertions:
  exitCode: 0
  stdout:
    json:
      status: "ok"
      data.count: 3
      data.items.0.name: "alpha"
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
  });
});

describe('runner - temp directory', () => {
  it('creates and cleans up temp dir (TS-44, TS-45)', async () => {
    writeScenario('temp.e2e.yaml', `
name: "temp test"
command: "sh"
args: ["-c", "echo $$PWD"]
assertions:
  exitCode: 0
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
  });
});

describe('runner - parallel execution', () => {
  it('runs scenarios in parallel with isolation (TS-63)', async () => {
    for (let i = 1; i <= 4; i++) {
      writeScenario(`par${i}.e2e.yaml`, `
name: "parallel ${i}"
command: "sh"
args: ["-c", "echo file${i} > file${i}.txt && cat file${i}.txt"]
assertions:
  exitCode: 0
  stdout:
    contains: ["file${i}"]
`);
    }
    const result = await run(makeConfig({ parallel: true }));
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes('ok 1'));
    assert.ok(result.stdout.includes('ok 4'));
  });

  it('maintains file order in output (TS-64)', async () => {
    writeScenario('a.e2e.yaml', `
name: "alpha"
command: "node"
args: ["${fixturesDir}/echo.js", "a"]
assertions:
  exitCode: 0
`);
    writeScenario('b.e2e.yaml', `
name: "beta"
command: "node"
args: ["${fixturesDir}/echo.js", "b"]
assertions:
  exitCode: 0
`);
    const result = await run(makeConfig({ parallel: true }));
    const aIdx = result.stdout.indexOf('alpha');
    const bIdx = result.stdout.indexOf('beta');
    assert.ok(aIdx < bIdx, 'alpha should appear before beta in output');
  });
});

describe('runner - empty steps (EC-7)', () => {
  it('passes trivially with empty steps array', async () => {
    writeScenario('empty-steps.e2e.yaml', `
name: "empty steps"
steps: []
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
  });
});

describe('runner - no assertions (EC-10)', () => {
  it('passes when no assertions specified', async () => {
    writeScenario('no-assert.e2e.yaml', `
name: "no assertions"
command: "node"
args: ["${fixturesDir}/echo.js", "hello"]
`);
    const result = await run(makeConfig());
    assert.equal(result.exitCode, 0);
  });
});

describe('runner - summary format', () => {
  it('outputs correct summary format (TS-40)', async () => {
    writeScenario('summary.e2e.yaml', `
name: "summary test"
command: "node"
args: ["${fixturesDir}/echo.js", "hello"]
assertions:
  exitCode: 0
`);
    const result = await run(makeConfig());
    assert.ok(result.stderr.includes('# passed: 1, failed: 0, total: 1'));
  });
});
