import * as fs from 'node:fs';
import * as path from 'node:path';
import * as yaml from 'js-yaml';
import { Scenario, Step, AssertionSpec, StreamAssertions } from './types.js';

function globToRegex(pattern: string): RegExp {
  let regexStr = '^';
  let i = 0;
  while (i < pattern.length) {
    const char = pattern[i];
    if (char === '*') {
      if (pattern[i + 1] === '*') {
        regexStr += '.*';
        i += 2;
        if (pattern[i] === '/') i++;
        continue;
      }
      regexStr += '[^/]*';
    } else if (char === '?') {
      regexStr += '[^/]';
    } else if (char === '.') {
      regexStr += '\\.';
    } else if (char === '(' || char === ')' || char === '[' || char === ']' || char === '{' || char === '}' || char === '+' || char === '^' || char === '$' || char === '|' || char === '\\') {
      regexStr += '\\' + char;
    } else {
      regexStr += char;
    }
    i++;
  }
  regexStr += '$';
  return new RegExp(regexStr);
}

export function matchGlob(pattern: string, filePath: string): boolean {
  const regex = globToRegex(pattern);
  return regex.test(filePath);
}

function walkDir(dir: string): string[] {
  const results: string[] = [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkDir(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.e2e.yaml')) {
      results.push(fullPath);
    }
  }
  return results;
}

function validateStreamAssertions(raw: unknown): StreamAssertions {
  if (typeof raw !== 'object' || raw === null) return {};
  const obj = raw as Record<string, unknown>;
  const result: StreamAssertions = {};
  if (Array.isArray(obj.contains)) result.contains = obj.contains.map(String);
  if (typeof obj.matches === 'string') result.matches = obj.matches;
  if (typeof obj.equals === 'string') result.equals = obj.equals;
  if (obj.empty === true) result.empty = true;
  if (typeof obj.json === 'object' && obj.json !== null) result.json = obj.json as Record<string, unknown>;
  if (obj.snapshot === true) result.snapshot = true;
  return result;
}

function validateAssertions(raw: unknown): AssertionSpec {
  if (typeof raw !== 'object' || raw === null) return {};
  const obj = raw as Record<string, unknown>;
  const result: AssertionSpec = {};
  if (typeof obj.exitCode === 'number') result.exitCode = obj.exitCode;
  if (obj.stdout) result.stdout = validateStreamAssertions(obj.stdout);
  if (obj.stderr) result.stderr = validateStreamAssertions(obj.stderr);
  return result;
}

function validateStep(raw: unknown, filePath: string, index: number): Step {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error(`error: failed to parse ${filePath}: step ${index} is not an object`);
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.command !== 'string') {
    throw new Error(`error: failed to parse ${filePath}: step ${index} missing required field 'command'`);
  }
  return {
    command: obj.command,
    args: Array.isArray(obj.args) ? obj.args.map(String) : [],
    stdin: typeof obj.stdin === 'string' ? obj.stdin : '',
    timeout: typeof obj.timeout === 'number' ? obj.timeout : undefined,
    env: typeof obj.env === 'object' && obj.env !== null ? obj.env as Record<string, string> : {},
    assertions: validateAssertions(obj.assertions),
  };
}

export function parseScenarioFile(filePath: string): Scenario[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  if (!content.trim()) {
    throw new Error(`error: failed to parse ${filePath}: file is empty`);
  }

  let docs: unknown[];
  try {
    docs = yaml.loadAll(content) as unknown[];
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`error: failed to parse ${filePath}: ${msg}`);
  }

  const scenarios: Scenario[] = [];

  for (const doc of docs) {
    if (doc === null || doc === undefined) continue;
    if (typeof doc !== 'object') {
      throw new Error(`error: failed to parse ${filePath}: document is not an object`);
    }

    const obj = doc as Record<string, unknown>;

    if (typeof obj.name !== 'string' || !obj.name) {
      throw new Error(`error: failed to parse ${filePath}: missing required field 'name'`);
    }

    const isMultiStep = Array.isArray(obj.steps);

    if (!isMultiStep && typeof obj.command !== 'string') {
      throw new Error(`error: failed to parse ${filePath}: missing required field 'command' for single-command scenario`);
    }

    const scenario: Scenario = {
      name: obj.name,
      filePath: path.resolve(filePath),
      args: Array.isArray(obj.args) ? obj.args.map(String) : [],
      stdin: typeof obj.stdin === 'string' ? obj.stdin : '',
      env: typeof obj.env === 'object' && obj.env !== null ? obj.env as Record<string, string> : {},
      assertions: validateAssertions(obj.assertions),
    };

    if (typeof obj.command === 'string') scenario.command = obj.command;
    if (typeof obj.timeout === 'number') scenario.timeout = obj.timeout;
    if (typeof obj.setup === 'string') scenario.setup = obj.setup;
    if (typeof obj.teardown === 'string') scenario.teardown = obj.teardown;

    if (isMultiStep) {
      scenario.steps = (obj.steps as unknown[]).map((s, i) => validateStep(s, filePath, i));
    }

    scenarios.push(scenario);
  }

  return scenarios;
}

export function discoverScenarios(
  searchPath: string,
  include: string[],
  exclude: string[]
): Scenario[] {
  const resolvedPath = path.resolve(searchPath);
  let files: string[];

  const stat = fs.statSync(resolvedPath, { throwIfNoEntry: false });
  if (!stat) {
    return [];
  }

  if (stat.isFile()) {
    files = [resolvedPath];
  } else {
    files = walkDir(resolvedPath).sort();
  }

  if (include.length > 0) {
    files = files.filter((f) => {
      const rel = path.relative(resolvedPath, f);
      return include.some((pattern) => matchGlob(pattern, rel));
    });
  }

  if (exclude.length > 0) {
    files = files.filter((f) => {
      const rel = path.relative(resolvedPath, f);
      return !exclude.some((pattern) => matchGlob(pattern, rel));
    });
  }

  const scenarios: Scenario[] = [];
  for (const file of files) {
    scenarios.push(...parseScenarioFile(file));
  }

  return scenarios;
}
