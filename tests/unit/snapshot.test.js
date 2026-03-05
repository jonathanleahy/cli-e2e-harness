import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { compareSnapshot, sanitizeName } from '../../dist/snapshot.js';

let tmpDir;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('sanitizeName', () => {
  it('replaces spaces with hyphens', () => {
    assert.equal(sanitizeName('my test'), 'my-test');
  });

  it('removes special characters (EC-4)', () => {
    assert.equal(sanitizeName('test: "quotes" & <angles>'), 'test-quotes--angles');
  });

  it('keeps alphanumeric and hyphens', () => {
    assert.equal(sanitizeName('simple-test_123'), 'simple-test_123');
  });
});

describe('compareSnapshot', () => {
  it('creates new snapshot when --update-snapshots (TS-58)', () => {
    const fakeYaml = path.join(tmpDir, 'test.e2e.yaml');
    fs.writeFileSync(fakeYaml, '');

    const result = compareSnapshot(fakeYaml, 'my test', 'hello output', true);
    assert.equal(result.passed, true);
    assert.equal(result.message, 'snapshot updated');

    const snapPath = path.join(tmpDir, '__snapshots__', 'my-test.snap');
    assert.ok(fs.existsSync(snapPath));
    assert.equal(fs.readFileSync(snapPath, 'utf-8'), 'hello output');
  });

  it('matches existing snapshot (TS-59)', () => {
    const fakeYaml = path.join(tmpDir, 'test.e2e.yaml');
    fs.writeFileSync(fakeYaml, '');
    const snapDir = path.join(tmpDir, '__snapshots__');
    fs.mkdirSync(snapDir);
    fs.writeFileSync(path.join(snapDir, 'my-test.snap'), 'hello output');

    const result = compareSnapshot(fakeYaml, 'my test', 'hello output', false);
    assert.equal(result.passed, true);
    assert.equal(result.message, 'snapshot matches');
  });

  it('fails on snapshot mismatch (TS-60)', () => {
    const fakeYaml = path.join(tmpDir, 'test.e2e.yaml');
    fs.writeFileSync(fakeYaml, '');
    const snapDir = path.join(tmpDir, '__snapshots__');
    fs.mkdirSync(snapDir);
    fs.writeFileSync(path.join(snapDir, 'my-test.snap'), 'old output');

    const result = compareSnapshot(fakeYaml, 'my test', 'new output', false);
    assert.equal(result.passed, false);
    assert.equal(result.message, 'snapshot mismatch');
  });

  it('fails when snapshot file missing without update flag (TS-61)', () => {
    const fakeYaml = path.join(tmpDir, 'test.e2e.yaml');
    fs.writeFileSync(fakeYaml, '');

    const result = compareSnapshot(fakeYaml, 'my test', 'output', false);
    assert.equal(result.passed, false);
    assert.ok(result.message.includes('snapshot file not found'));
    assert.ok(result.message.includes('--update-snapshots'));
  });

  it('updates existing snapshot with --update-snapshots (TS-62)', () => {
    const fakeYaml = path.join(tmpDir, 'test.e2e.yaml');
    fs.writeFileSync(fakeYaml, '');
    const snapDir = path.join(tmpDir, '__snapshots__');
    fs.mkdirSync(snapDir);
    fs.writeFileSync(path.join(snapDir, 'my-test.snap'), 'old output');

    const result = compareSnapshot(fakeYaml, 'my test', 'new output', true);
    assert.equal(result.passed, true);

    const snapPath = path.join(snapDir, 'my-test.snap');
    assert.equal(fs.readFileSync(snapPath, 'utf-8'), 'new output');
  });
});
