import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'node:path';
import { execute } from '../../dist/executor.js';

const fixturesDir = path.resolve('tests/fixtures');

describe('execute - basic spawning (TS-6)', () => {
  it('spawns process and captures stdout', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'echo.js'), 'hello'],
      timeout: 5000,
    });
    assert.equal(result.stdout.trim(), 'hello');
    assert.equal(result.exitCode, 0);
    assert.equal(result.timedOut, false);
  });
});

describe('execute - stdin injection', () => {
  it('pipes stdin to process (TS-8)', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'stdin-reader.js')],
      stdin: 'hello from stdin',
      timeout: 5000,
    });
    assert.equal(result.stdout, 'hello from stdin');
  });

  it('handles empty stdin (TS-9)', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'stdin-reader.js')],
      stdin: '',
      timeout: 5000,
    });
    assert.equal(result.stdout, '');
  });

  it('handles multiline stdin (EC-11)', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'stdin-reader.js')],
      stdin: 'line1\nline2\nline3',
      timeout: 5000,
    });
    assert.ok(result.stdout.includes('line1'));
    assert.ok(result.stdout.includes('line2'));
    assert.ok(result.stdout.includes('line3'));
  });
});

describe('execute - exit codes', () => {
  it('captures nonzero exit code', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'exit-code.js'), '42'],
      timeout: 5000,
    });
    assert.equal(result.exitCode, 42);
  });
});

describe('execute - timeout handling (TS-26)', () => {
  it('kills process on timeout', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'slow-process.js'), '10000'],
      timeout: 200,
    });
    assert.equal(result.timedOut, true);
    assert.equal(result.exitCode, null);
  });
});

describe('execute - environment variables', () => {
  it('passes env vars to process (TS-47)', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'env-printer.js'), 'MY_VAR'],
      env: { MY_VAR: 'hello' },
      timeout: 5000,
    });
    assert.ok(result.stdout.includes('MY_VAR=hello'));
  });

  it('merges with process.env (TS-49)', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'env-printer.js'), 'CUSTOM', 'PATH'],
      env: { CUSTOM: 'val' },
      timeout: 5000,
    });
    assert.ok(result.stdout.includes('CUSTOM=val'));
    assert.ok(result.stdout.includes('PATH='));
  });
});

describe('execute - stderr capture', () => {
  it('captures stderr output', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'stderr-writer.js'), 'error', 'message'],
      timeout: 5000,
    });
    assert.ok(result.stderr.includes('error message'));
  });
});

describe('execute - custom cwd (TS-7)', () => {
  it('runs process in specified cwd', async () => {
    const result = await execute({
      command: 'node',
      args: ['-e', 'process.stdout.write(process.cwd())'],
      cwd: '/tmp',
      timeout: 5000,
    });
    assert.ok(result.stdout.includes('/tmp'));
  });
});

describe('execute - duration tracking', () => {
  it('tracks execution duration', async () => {
    const result = await execute({
      command: 'node',
      args: [path.join(fixturesDir, 'echo.js'), 'fast'],
      timeout: 5000,
    });
    assert.ok(result.durationMs >= 0);
    assert.ok(result.durationMs < 5000);
  });
});
