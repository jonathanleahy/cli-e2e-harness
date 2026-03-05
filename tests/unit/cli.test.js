import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../../dist/cli.js';

describe('parseArgs', () => {
  it('returns error when no subcommand (TS-66)', () => {
    const result = parseArgs(['node', 'cli.js']);
    assert.ok('error' in result);
    assert.equal(result.error, 'error: subcommand required');
  });

  it('returns error when missing path (TS-67)', () => {
    const result = parseArgs(['node', 'cli.js', 'run']);
    assert.ok('error' in result);
    assert.equal(result.error, 'error: path argument required');
  });

  it('returns help flag (TS-68)', () => {
    const result = parseArgs(['node', 'cli.js', '--help']);
    assert.ok('help' in result);
  });

  it('returns version flag (TS-69)', () => {
    const result = parseArgs(['node', 'cli.js', '--version']);
    assert.ok('version' in result);
  });

  it('returns error on unknown option (TS-70)', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/', '--foobar']);
    assert.ok('error' in result);
    assert.equal(result.error, "error: unknown option '--foobar'");
  });

  it('parses basic run command', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/e2e/']);
    assert.ok(!('error' in result));
    assert.equal(result.path, 'tests/e2e/');
    assert.equal(result.timeout, 10000);
    assert.equal(result.parallel, false);
    assert.equal(result.verbose, false);
  });

  it('parses --timeout flag (TS-71)', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/', '--timeout', '500']);
    assert.equal(result.timeout, 500);
  });

  it('parses --include flag (repeatable)', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/', '--include', '*.yaml', '--include', '*.yml']);
    assert.deepEqual(result.include, ['*.yaml', '*.yml']);
  });

  it('parses --exclude flag (repeatable)', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/', '--exclude', '*slow*']);
    assert.deepEqual(result.exclude, ['*slow*']);
  });

  it('parses --parallel flag', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/', '--parallel']);
    assert.equal(result.parallel, true);
  });

  it('parses --update-snapshots flag', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/', '--update-snapshots']);
    assert.equal(result.updateSnapshots, true);
  });

  it('parses --verbose flag', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/', '--verbose']);
    assert.equal(result.verbose, true);
  });

  it('parses --cwd flag', () => {
    const result = parseArgs(['node', 'cli.js', 'run', 'tests/', '--cwd', '/tmp']);
    assert.equal(result.cwd, '/tmp');
  });

  it('parses all flags combined', () => {
    const result = parseArgs([
      'node', 'cli.js', 'run', 'tests/',
      '--include', '*.yaml',
      '--exclude', '*slow*',
      '--timeout', '2000',
      '--parallel',
      '--update-snapshots',
      '--verbose',
      '--cwd', '/tmp',
    ]);
    assert.equal(result.path, 'tests/');
    assert.deepEqual(result.include, ['*.yaml']);
    assert.deepEqual(result.exclude, ['*slow*']);
    assert.equal(result.timeout, 2000);
    assert.equal(result.parallel, true);
    assert.equal(result.updateSnapshots, true);
    assert.equal(result.verbose, true);
    assert.equal(result.cwd, '/tmp');
  });
});
