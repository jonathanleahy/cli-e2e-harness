import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runAssertions, resolveJsonPath, truncate } from '../../dist/assertions.js';

describe('truncate', () => {
  it('returns string unchanged if under max length', () => {
    assert.equal(truncate('hello', 10), 'hello');
  });

  it('truncates and adds ellipsis if over max length', () => {
    const result = truncate('hello world', 5);
    assert.equal(result, 'hello...');
  });
});

describe('resolveJsonPath', () => {
  it('resolves simple key', () => {
    const { found, value } = resolveJsonPath({ name: 'test' }, 'name');
    assert.equal(found, true);
    assert.equal(value, 'test');
  });

  it('resolves nested key', () => {
    const { found, value } = resolveJsonPath({ data: { count: 5 } }, 'data.count');
    assert.equal(found, true);
    assert.equal(value, 5);
  });

  it('resolves array index', () => {
    const { found, value } = resolveJsonPath({ items: ['a', 'b'] }, 'items.0');
    assert.equal(found, true);
    assert.equal(value, 'a');
  });

  it('resolves deep nested with array', () => {
    const obj = { data: { items: [{ name: 'alpha' }] } };
    const { found, value } = resolveJsonPath(obj, 'data.items.0.name');
    assert.equal(found, true);
    assert.equal(value, 'alpha');
  });

  it('returns not found for missing path', () => {
    const { found } = resolveJsonPath({ data: {} }, 'data.missing.field');
    assert.equal(found, false);
  });

  it('returns not found for out-of-bounds array index', () => {
    const { found } = resolveJsonPath({ items: ['a'] }, 'items.5');
    assert.equal(found, false);
  });

  it('returns not found for null value in path', () => {
    const { found } = resolveJsonPath({ data: null }, 'data.field');
    assert.equal(found, false);
  });
});

describe('runAssertions - exit code', () => {
  it('passes when exit code matches (TS-22)', () => {
    const result = { stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { exitCode: 0 });
    assert.equal(results.length, 1);
    assert.equal(results[0].passed, true);
  });

  it('passes for nonzero exit code match (TS-23)', () => {
    const result = { stdout: '', stderr: '', exitCode: 1, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { exitCode: 1 });
    assert.equal(results[0].passed, true);
  });

  it('fails on exit code mismatch (TS-24)', () => {
    const result = { stdout: '', stderr: '', exitCode: 1, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { exitCode: 0 });
    assert.equal(results[0].passed, false);
    assert.equal(results[0].expected, '0');
    assert.equal(results[0].actual, '1');
  });

  it('fails with timeout diagnostic when process timed out (TS-25)', () => {
    const result = { stdout: '', stderr: '', exitCode: null, timedOut: true, durationMs: 100 };
    const results = runAssertions(result, { exitCode: 0 });
    assert.equal(results[0].passed, false);
    assert.ok(results[0].message.includes('process killed by timeout'));
  });

  it('skips exit code check when not specified', () => {
    const result = { stdout: '', stderr: '', exitCode: 1, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, {});
    assert.equal(results.length, 0);
  });
});

describe('runAssertions - stdout contains', () => {
  it('passes when all substrings found (TS-10)', () => {
    const result = { stdout: 'hello world\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { contains: ['hello', 'world'] } });
    assert.equal(results.length, 2);
    assert.ok(results.every((r) => r.passed));
  });

  it('fails when substring not found (TS-11)', () => {
    const result = { stdout: 'hello world\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { contains: ['hello', 'missing'] } });
    assert.equal(results[0].passed, true);
    assert.equal(results[1].passed, false);
    assert.ok(results[1].message.includes('does not contain'));
  });
});

describe('runAssertions - stdout matches', () => {
  it('passes when regex matches (TS-12)', () => {
    const result = { stdout: 'count: 42\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { matches: 'count: \\d+' } });
    assert.equal(results[0].passed, true);
  });

  it('fails when regex does not match (TS-13)', () => {
    const result = { stdout: 'count: abc\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { matches: 'count: \\d+' } });
    assert.equal(results[0].passed, false);
  });
});

describe('runAssertions - stdout equals', () => {
  it('passes with exact match after trimming trailing newline (TS-14, EC-12)', () => {
    const result = { stdout: 'exact output\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { equals: 'exact output' } });
    assert.equal(results[0].passed, true);
  });

  it('fails on mismatch (TS-15)', () => {
    const result = { stdout: 'actual output\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { equals: 'expected output' } });
    assert.equal(results[0].passed, false);
  });
});

describe('runAssertions - stderr empty', () => {
  it('passes when stderr is empty (TS-16)', () => {
    const result = { stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stderr: { empty: true } });
    assert.equal(results[0].passed, true);
  });

  it('passes when stderr is whitespace only', () => {
    const result = { stdout: '', stderr: '  \n  ', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stderr: { empty: true } });
    assert.equal(results[0].passed, true);
  });

  it('fails when stderr has content (TS-17)', () => {
    const result = { stdout: '', stderr: 'error message', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stderr: { empty: true } });
    assert.equal(results[0].passed, false);
  });
});

describe('runAssertions - stdout json', () => {
  it('passes on deep equal (TS-18)', () => {
    const result = { stdout: '{"status":"ok","count":3}\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { json: { status: 'ok', count: 3 } } });
    assert.ok(results.every((r) => r.passed));
  });

  it('fails on mismatch (TS-19)', () => {
    const result = { stdout: '{"status":"error"}\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { json: { status: 'ok' } } });
    assert.equal(results[0].passed, false);
  });

  it('fails on non-JSON output (TS-73)', () => {
    const result = { stdout: 'not json at all\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { json: { key: 'val' } } });
    assert.equal(results[0].passed, false);
    assert.ok(results[0].message.includes('not valid JSON'));
  });
});

describe('runAssertions - multiple assertion types ANDed (TS-20)', () => {
  it('all pass when stdout satisfies all assertions', () => {
    const result = { stdout: 'hello\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, {
      stdout: { contains: ['hello'], matches: '^hello', equals: 'hello' },
    });
    assert.ok(results.every((r) => r.passed));
  });
});

describe('runAssertions - diagnostic truncation (TS-21)', () => {
  it('truncates actual output to 200 chars on failure', () => {
    const longOutput = 'x'.repeat(300);
    const result = { stdout: longOutput, stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { contains: ['missing'] } });
    assert.equal(results[0].passed, false);
    assert.ok(results[0].actual.length <= 203); // 200 + '...'
  });
});

describe('runAssertions - json path assertions', () => {
  it('resolves nested dot path (TS-54)', () => {
    const result = { stdout: '{"data":{"count":5}}\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { json: { 'data.count': 5 } } });
    assert.equal(results[0].passed, true);
  });

  it('resolves array index (TS-55)', () => {
    const result = { stdout: '{"items":[{"name":"alpha"},{"name":"beta"}]}\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { json: { 'items.0.name': 'alpha' } } });
    assert.equal(results[0].passed, true);
  });

  it('fails when path not found (TS-56)', () => {
    const result = { stdout: '{"data":{}}\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { json: { 'data.missing.field': 1 } } });
    assert.equal(results[0].passed, false);
    assert.ok(results[0].message.includes("path 'data.missing.field' not found"));
  });

  it('deep equals at path for arrays (TS-57)', () => {
    const result = { stdout: '{"meta":{"tags":["a","b"]}}\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { json: { 'meta.tags': ['a', 'b'] } } });
    assert.equal(results[0].passed, true);
  });

  it('handles numeric keys on objects (EC-8)', () => {
    const result = { stdout: '{"0":"first","1":"second"}\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stdout: { json: { '0': 'first' } } });
    assert.equal(results[0].passed, true);
  });
});

describe('runAssertions - stderr contains (TS-74)', () => {
  it('passes when stderr contains substring', () => {
    const result = { stdout: '', stderr: 'warning: deprecated\n', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, { stderr: { contains: ['warning'] } });
    assert.equal(results[0].passed, true);
  });
});

describe('runAssertions - no assertions (EC-10)', () => {
  it('returns empty results when no assertions specified', () => {
    const result = { stdout: 'hello\n', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 };
    const results = runAssertions(result, {});
    assert.equal(results.length, 0);
  });
});
