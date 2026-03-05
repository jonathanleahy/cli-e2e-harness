import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { parseScenarioFile, discoverScenarios, matchGlob } from '../../dist/discovery.js';

let tmpDir;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'discovery-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('matchGlob', () => {
  it('matches * wildcard (not crossing /)', () => {
    assert.equal(matchGlob('*.e2e.yaml', 'basic.e2e.yaml'), true);
    assert.equal(matchGlob('*.e2e.yaml', 'sub/basic.e2e.yaml'), false);
  });

  it('matches ** wildcard (crossing /)', () => {
    assert.equal(matchGlob('**/*.e2e.yaml', 'sub/basic.e2e.yaml'), true);
    assert.equal(matchGlob('**/*stdin*', 'sub/stdin-test.e2e.yaml'), true);
    assert.equal(matchGlob('**/stdin/*', 'stdin/pipe.e2e.yaml'), true);
  });

  it('matches exact paths', () => {
    assert.equal(matchGlob('basic.e2e.yaml', 'basic.e2e.yaml'), true);
    assert.equal(matchGlob('basic.e2e.yaml', 'other.e2e.yaml'), false);
  });

  it('matches with * in middle', () => {
    assert.equal(matchGlob('*slow*', 'slow.e2e.yaml'), true);
    assert.equal(matchGlob('*slow*', 'very-slow.e2e.yaml'), true);
    assert.equal(matchGlob('*slow*', 'fast.e2e.yaml'), false);
  });
});

describe('parseScenarioFile', () => {
  it('parses single-command scenario (TS-1)', () => {
    const yamlContent = `
name: "echo test"
command: "node"
args: ["echo.js", "hello"]
stdin: "input"
timeout: 5000
assertions:
  exitCode: 0
  stdout:
    contains: ["hello"]
`;
    const filePath = path.join(tmpDir, 'test.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    const scenarios = parseScenarioFile(filePath);
    assert.equal(scenarios.length, 1);
    assert.equal(scenarios[0].name, 'echo test');
    assert.equal(scenarios[0].command, 'node');
    assert.deepEqual(scenarios[0].args, ['echo.js', 'hello']);
    assert.equal(scenarios[0].stdin, 'input');
    assert.equal(scenarios[0].timeout, 5000);
    assert.equal(scenarios[0].assertions.exitCode, 0);
    assert.deepEqual(scenarios[0].assertions.stdout.contains, ['hello']);
  });

  it('parses multi-step scenario (TS-2)', () => {
    const yamlContent = `
name: "multi step"
steps:
  - command: "echo"
    args: ["step1"]
    assertions:
      exitCode: 0
  - command: "echo"
    args: ["step2"]
    assertions:
      exitCode: 0
`;
    const filePath = path.join(tmpDir, 'multi.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    const scenarios = parseScenarioFile(filePath);
    assert.equal(scenarios.length, 1);
    assert.equal(scenarios[0].steps.length, 2);
    assert.equal(scenarios[0].steps[0].command, 'echo');
    assert.equal(scenarios[0].steps[1].command, 'echo');
  });

  it('applies defaults for omitted fields (TS-3)', () => {
    const yamlContent = `
name: "minimal"
command: "echo"
`;
    const filePath = path.join(tmpDir, 'minimal.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    const scenarios = parseScenarioFile(filePath);
    assert.deepEqual(scenarios[0].args, []);
    assert.equal(scenarios[0].stdin, '');
    assert.deepEqual(scenarios[0].env, {});
    assert.deepEqual(scenarios[0].assertions, {});
  });

  it('throws on invalid YAML (TS-4)', () => {
    const filePath = path.join(tmpDir, 'bad.e2e.yaml');
    fs.writeFileSync(filePath, '{{invalid yaml');

    assert.throws(() => parseScenarioFile(filePath), (err) => {
      return err.message.includes('error: failed to parse');
    });
  });

  it('throws on missing name field (TS-5)', () => {
    const yamlContent = `
command: "echo"
args: ["hello"]
`;
    const filePath = path.join(tmpDir, 'noname.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    assert.throws(() => parseScenarioFile(filePath), (err) => {
      return err.message.includes("missing required field 'name'");
    });
  });

  it('throws on missing command for single-command scenario', () => {
    const yamlContent = `
name: "no command"
`;
    const filePath = path.join(tmpDir, 'nocmd.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    assert.throws(() => parseScenarioFile(filePath), (err) => {
      return err.message.includes("missing required field 'command'");
    });
  });

  it('throws on empty file (EC-3)', () => {
    const filePath = path.join(tmpDir, 'empty.e2e.yaml');
    fs.writeFileSync(filePath, '');

    assert.throws(() => parseScenarioFile(filePath), (err) => {
      return err.message.includes('error: failed to parse');
    });
  });

  it('parses setup and teardown', () => {
    const yamlContent = `
name: "with setup"
command: "echo"
args: ["hello"]
setup: "mkdir -p data"
teardown: "rm -rf data"
`;
    const filePath = path.join(tmpDir, 'setup.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    const scenarios = parseScenarioFile(filePath);
    assert.equal(scenarios[0].setup, 'mkdir -p data');
    assert.equal(scenarios[0].teardown, 'rm -rf data');
  });

  it('parses env vars', () => {
    const yamlContent = `
name: "with env"
command: "echo"
env:
  NODE_ENV: "test"
  DEBUG: "true"
`;
    const filePath = path.join(tmpDir, 'env.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    const scenarios = parseScenarioFile(filePath);
    assert.deepEqual(scenarios[0].env, { NODE_ENV: 'test', DEBUG: 'true' });
  });

  it('parses snapshot assertion', () => {
    const yamlContent = `
name: "snapshot test"
command: "echo"
args: ["hello"]
assertions:
  stdout:
    snapshot: true
`;
    const filePath = path.join(tmpDir, 'snap.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    const scenarios = parseScenarioFile(filePath);
    assert.equal(scenarios[0].assertions.stdout.snapshot, true);
  });

  it('parses json assertions with dot paths', () => {
    const yamlContent = `
name: "json path"
command: "echo"
assertions:
  stdout:
    json:
      data.count: 5
      data.items.0.name: "alpha"
`;
    const filePath = path.join(tmpDir, 'json.e2e.yaml');
    fs.writeFileSync(filePath, yamlContent);

    const scenarios = parseScenarioFile(filePath);
    assert.deepEqual(scenarios[0].assertions.stdout.json, {
      'data.count': 5,
      'data.items.0.name': 'alpha',
    });
  });
});

describe('discoverScenarios', () => {
  it('finds files recursively and sorts alphabetically (TS-33)', () => {
    const subDir = path.join(tmpDir, 'sub');
    fs.mkdirSync(subDir);
    fs.writeFileSync(path.join(tmpDir, 'b.e2e.yaml'), 'name: "b"\ncommand: "echo"');
    fs.writeFileSync(path.join(subDir, 'a.e2e.yaml'), 'name: "a"\ncommand: "echo"');

    const scenarios = discoverScenarios(tmpDir, [], []);
    assert.equal(scenarios.length, 2);
    assert.equal(scenarios[0].name, 'b');
    assert.equal(scenarios[1].name, 'a');
  });

  it('handles single file path (TS-34)', () => {
    const filePath = path.join(tmpDir, 'single.e2e.yaml');
    fs.writeFileSync(filePath, 'name: "single"\ncommand: "echo"');

    const scenarios = discoverScenarios(filePath, [], []);
    assert.equal(scenarios.length, 1);
    assert.equal(scenarios[0].name, 'single');
  });

  it('returns empty for no files found (TS-35)', () => {
    const scenarios = discoverScenarios(tmpDir, [], []);
    assert.equal(scenarios.length, 0);
  });

  it('returns empty for nonexistent path (EC-15)', () => {
    const scenarios = discoverScenarios('/nonexistent/path', [], []);
    assert.equal(scenarios.length, 0);
  });

  it('applies include filter (TS-41)', () => {
    const stdinDir = path.join(tmpDir, 'stdin');
    fs.mkdirSync(stdinDir);
    fs.writeFileSync(path.join(tmpDir, 'basic.e2e.yaml'), 'name: "basic"\ncommand: "echo"');
    fs.writeFileSync(path.join(stdinDir, 'pipe.e2e.yaml'), 'name: "pipe"\ncommand: "echo"');

    const scenarios = discoverScenarios(tmpDir, ['**/*pipe*'], []);
    assert.equal(scenarios.length, 1);
    assert.equal(scenarios[0].name, 'pipe');
  });

  it('applies exclude filter (TS-42)', () => {
    fs.writeFileSync(path.join(tmpDir, 'basic.e2e.yaml'), 'name: "basic"\ncommand: "echo"');
    fs.writeFileSync(path.join(tmpDir, 'slow.e2e.yaml'), 'name: "slow"\ncommand: "echo"');

    const scenarios = discoverScenarios(tmpDir, [], ['*slow*']);
    assert.equal(scenarios.length, 1);
    assert.equal(scenarios[0].name, 'basic');
  });

  it('applies include then exclude (TS-43)', () => {
    fs.writeFileSync(path.join(tmpDir, 'a.e2e.yaml'), 'name: "a"\ncommand: "echo"');
    fs.writeFileSync(path.join(tmpDir, 'b.e2e.yaml'), 'name: "b"\ncommand: "echo"');
    fs.writeFileSync(path.join(tmpDir, 'c.e2e.yaml'), 'name: "c"\ncommand: "echo"');

    const scenarios = discoverScenarios(tmpDir, ['*.e2e.yaml'], ['b*']);
    assert.equal(scenarios.length, 2);
    const names = scenarios.map((s) => s.name);
    assert.ok(names.includes('a'));
    assert.ok(names.includes('c'));
    assert.ok(!names.includes('b'));
  });

  it('handles multiple include patterns ORed (EC-13)', () => {
    fs.writeFileSync(path.join(tmpDir, 'a.e2e.yaml'), 'name: "a"\ncommand: "echo"');
    fs.writeFileSync(path.join(tmpDir, 'b.e2e.yaml'), 'name: "b"\ncommand: "echo"');
    fs.writeFileSync(path.join(tmpDir, 'c.e2e.yaml'), 'name: "c"\ncommand: "echo"');

    const scenarios = discoverScenarios(tmpDir, ['a*', 'b*'], []);
    assert.equal(scenarios.length, 2);
  });
});
