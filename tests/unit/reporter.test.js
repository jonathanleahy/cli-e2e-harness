import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatTapOutput } from '../../dist/reporter.js';

function makeScenarioResult(overrides) {
  return {
    scenario: { name: 'test scenario', filePath: '/tmp/test.yaml', ...overrides.scenario },
    passed: overrides.passed ?? true,
    stepResults: overrides.stepResults ?? [{
      stepIndex: 0,
      execution: { stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 10 },
      assertions: overrides.assertions ?? [],
      passed: overrides.passed ?? true,
      skipped: false,
    }],
    durationMs: 10,
    tempDir: '/tmp/e2e-test',
  };
}

describe('formatTapOutput', () => {
  it('outputs TAP version header (TS-36)', () => {
    const { stdout } = formatTapOutput([makeScenarioResult({})]);
    assert.ok(stdout.startsWith('TAP version 13'));
  });

  it('outputs plan line (TS-37)', () => {
    const results = [
      makeScenarioResult({}),
      makeScenarioResult({ scenario: { name: 'test 2' } }),
      makeScenarioResult({ scenario: { name: 'test 3' } }),
    ];
    const { stdout } = formatTapOutput(results);
    assert.ok(stdout.includes('1..3'));
  });

  it('outputs ok for passing test (TS-38)', () => {
    const { stdout } = formatTapOutput([makeScenarioResult({ scenario: { name: 'my test' } })]);
    assert.ok(stdout.includes('ok 1 - my test'));
  });

  it('outputs not ok with diagnostics for failing test (TS-39)', () => {
    const result = makeScenarioResult({
      scenario: { name: 'failing test' },
      passed: false,
      assertions: [{ passed: false, message: 'exit code mismatch', expected: '0', actual: '1' }],
    });
    const { stdout } = formatTapOutput([result]);
    assert.ok(stdout.includes('not ok 1 - failing test'));
    assert.ok(stdout.includes('  ---'));
    assert.ok(stdout.includes('  ...'));
    assert.ok(stdout.includes('message:'));
    assert.ok(stdout.includes('expected:'));
    assert.ok(stdout.includes('actual:'));
  });

  it('outputs summary on stderr (TS-40)', () => {
    const results = [
      makeScenarioResult({ scenario: { name: 'pass1' } }),
      makeScenarioResult({ scenario: { name: 'pass2' } }),
      makeScenarioResult({ scenario: { name: 'fail' }, passed: false, assertions: [{ passed: false, message: 'fail', expected: 'a', actual: 'b' }] }),
    ];
    const { stderr } = formatTapOutput(results);
    assert.equal(stderr, '# passed: 2, failed: 1, total: 3');
  });

  it('outputs subtests for multi-step scenarios (TS-32)', () => {
    const result = {
      scenario: { name: 'multi step', filePath: '/tmp/test.yaml', steps: [{ command: 'a' }, { command: 'b' }] },
      passed: true,
      stepResults: [
        { stepIndex: 0, execution: { stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 5 }, assertions: [], passed: true, skipped: false },
        { stepIndex: 1, execution: { stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 5 }, assertions: [], passed: true, skipped: false },
      ],
      durationMs: 10,
      tempDir: '/tmp/e2e-test',
    };
    const { stdout } = formatTapOutput([result]);
    assert.ok(stdout.includes('ok 1 - multi step'));
    assert.ok(stdout.includes('    1..2'));
    assert.ok(stdout.includes('    ok 1 - step 1'));
    assert.ok(stdout.includes('    ok 2 - step 2'));
  });

  it('marks skipped steps (TS-30)', () => {
    const result = {
      scenario: { name: 'skip test', filePath: '/tmp/test.yaml', steps: [{ command: 'a' }, { command: 'b' }] },
      passed: false,
      stepResults: [
        { stepIndex: 0, execution: { stdout: '', stderr: '', exitCode: 1, timedOut: false, durationMs: 5 }, assertions: [{ passed: false, message: 'fail', expected: '0', actual: '1' }], passed: false, skipped: false },
        { stepIndex: 1, execution: { stdout: '', stderr: '', exitCode: null, timedOut: false, durationMs: 0 }, assertions: [], passed: false, skipped: true },
      ],
      durationMs: 10,
      tempDir: '/tmp/e2e-test',
    };
    const { stdout } = formatTapOutput([result]);
    assert.ok(stdout.includes('not ok 1 - skip test'));
    assert.ok(stdout.includes('# SKIP'));
  });

  it('handles empty results', () => {
    const { stdout, stderr } = formatTapOutput([]);
    assert.ok(stdout.includes('TAP version 13'));
    assert.ok(stdout.includes('1..0'));
    assert.equal(stderr, '# passed: 0, failed: 0, total: 0');
  });
});
