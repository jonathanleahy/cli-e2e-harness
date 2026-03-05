import { AssertionResult, AssertionSpec, ExecutionResult, StreamAssertions } from './types.js';

function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen) + '...';
}

function resolveJsonPath(obj: unknown, path: string): { found: boolean; value: unknown } {
  const segments = path.split('.');
  let current: unknown = obj;

  for (const segment of segments) {
    if (current === null || current === undefined) {
      return { found: false, value: undefined };
    }
    if (typeof current === 'object') {
      const asRecord = current as Record<string, unknown>;
      if (Array.isArray(current) && /^\d+$/.test(segment)) {
        const idx = parseInt(segment, 10);
        if (idx >= current.length) return { found: false, value: undefined };
        current = current[idx];
      } else if (segment in asRecord) {
        current = asRecord[segment];
      } else {
        return { found: false, value: undefined };
      }
    } else {
      return { found: false, value: undefined };
    }
  }

  return { found: true, value: current };
}

function checkStreamAssertions(
  stream: string,
  streamName: string,
  assertions: StreamAssertions
): AssertionResult[] {
  const results: AssertionResult[] = [];
  const trimmedStream = stream.replace(/\n$/, '');

  if (assertions.contains) {
    for (const substr of assertions.contains) {
      const found = stream.includes(substr);
      results.push({
        passed: found,
        message: found
          ? `${streamName} contains "${substr}"`
          : `${streamName} does not contain "${substr}"`,
        expected: substr,
        actual: found ? undefined : truncate(stream, 200),
      });
    }
  }

  if (assertions.matches !== undefined) {
    const regex = new RegExp(assertions.matches);
    const matched = regex.test(stream);
    results.push({
      passed: matched,
      message: matched
        ? `${streamName} matches /${assertions.matches}/`
        : `${streamName} does not match /${assertions.matches}/`,
      expected: assertions.matches,
      actual: matched ? undefined : truncate(stream, 200),
    });
  }

  if (assertions.equals !== undefined) {
    const passed = trimmedStream === assertions.equals;
    results.push({
      passed,
      message: passed
        ? `${streamName} equals expected value`
        : `${streamName} does not equal expected value`,
      expected: assertions.equals,
      actual: passed ? undefined : truncate(trimmedStream, 200),
    });
  }

  if (assertions.empty === true) {
    const passed = stream.trim() === '';
    results.push({
      passed,
      message: passed
        ? `${streamName} is empty`
        : `${streamName} is not empty`,
      expected: '(empty)',
      actual: passed ? undefined : truncate(stream, 200),
    });
  }

  if (assertions.json !== undefined) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(stream);
    } catch {
      results.push({
        passed: false,
        message: `${streamName} is not valid JSON`,
        expected: JSON.stringify(assertions.json),
        actual: truncate(stream, 200),
      });
      return results;
    }

    for (const [key, expectedValue] of Object.entries(assertions.json)) {
      if (key.includes('.')) {
        const { found, value } = resolveJsonPath(parsed, key);
        if (!found) {
          results.push({
            passed: false,
            message: `path '${key}' not found in JSON output`,
            expected: JSON.stringify(expectedValue),
            actual: truncate(JSON.stringify(parsed), 200),
          });
        } else {
          const passed = JSON.stringify(value) === JSON.stringify(expectedValue);
          results.push({
            passed,
            message: passed
              ? `${streamName} JSON path "${key}" matches`
              : `${streamName} JSON path "${key}" does not match`,
            expected: JSON.stringify(expectedValue),
            actual: passed ? undefined : truncate(JSON.stringify(value), 200),
          });
        }
      } else {
        const asRecord = parsed as Record<string, unknown>;
        if (!(key in asRecord)) {
          const { found, value } = resolveJsonPath(parsed, key);
          if (!found) {
            results.push({
              passed: false,
              message: `path '${key}' not found in JSON output`,
              expected: JSON.stringify(expectedValue),
              actual: truncate(JSON.stringify(parsed), 200),
            });
          } else {
            const passed = JSON.stringify(value) === JSON.stringify(expectedValue);
            results.push({
              passed,
              message: passed
                ? `${streamName} JSON key "${key}" matches`
                : `${streamName} JSON key "${key}" does not match`,
              expected: JSON.stringify(expectedValue),
              actual: passed ? undefined : truncate(JSON.stringify(value), 200),
            });
          }
        } else {
          const passed = JSON.stringify(asRecord[key]) === JSON.stringify(expectedValue);
          results.push({
            passed,
            message: passed
              ? `${streamName} JSON key "${key}" matches`
              : `${streamName} JSON key "${key}" does not match`,
            expected: JSON.stringify(expectedValue),
            actual: passed ? undefined : truncate(JSON.stringify(asRecord[key]), 200),
          });
        }
      }
    }
  }

  return results;
}

export function runAssertions(
  result: ExecutionResult,
  spec: AssertionSpec
): AssertionResult[] {
  const results: AssertionResult[] = [];

  if (spec.exitCode !== undefined) {
    if (result.timedOut) {
      results.push({
        passed: false,
        message: 'process killed by timeout',
        expected: String(spec.exitCode),
        actual: 'process killed by timeout',
      });
    } else {
      const passed = result.exitCode === spec.exitCode;
      results.push({
        passed,
        message: passed
          ? `exit code is ${spec.exitCode}`
          : `exit code mismatch`,
        expected: String(spec.exitCode),
        actual: String(result.exitCode),
      });
    }
  }

  if (spec.stdout) {
    results.push(...checkStreamAssertions(result.stdout, 'stdout', spec.stdout));
  }

  if (spec.stderr) {
    results.push(...checkStreamAssertions(result.stderr, 'stderr', spec.stderr));
  }

  return results;
}

export { resolveJsonPath, truncate };
