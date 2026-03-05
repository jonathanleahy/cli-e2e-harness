import * as fs from 'node:fs';
import * as path from 'node:path';

export function sanitizeName(name: string): string {
  return name
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9\-_]/g, '');
}

function getSnapshotPath(scenarioFilePath: string, scenarioName: string): string {
  const dir = path.dirname(scenarioFilePath);
  const snapshotDir = path.join(dir, '__snapshots__');
  const safeName = sanitizeName(scenarioName);
  return path.join(snapshotDir, `${safeName}.snap`);
}

export interface SnapshotResult {
  passed: boolean;
  message: string;
  expected?: string;
  actual?: string;
}

export function compareSnapshot(
  scenarioFilePath: string,
  scenarioName: string,
  actual: string,
  updateSnapshots: boolean
): SnapshotResult {
  const snapPath = getSnapshotPath(scenarioFilePath, scenarioName);
  const snapshotDir = path.dirname(snapPath);

  if (updateSnapshots) {
    if (!fs.existsSync(snapshotDir)) {
      fs.mkdirSync(snapshotDir, { recursive: true });
    }
    fs.writeFileSync(snapPath, actual, 'utf-8');
    return { passed: true, message: 'snapshot updated' };
  }

  if (!fs.existsSync(snapPath)) {
    return {
      passed: false,
      message: 'snapshot file not found; run with --update-snapshots to create',
    };
  }

  const expected = fs.readFileSync(snapPath, 'utf-8');
  if (expected === actual) {
    return { passed: true, message: 'snapshot matches' };
  }

  const expectedLines = expected.split('\n');
  const actualLines = actual.split('\n');
  const diffLines: string[] = [];
  const maxLines = Math.max(expectedLines.length, actualLines.length);
  let diffCount = 0;

  for (let i = 0; i < maxLines && diffCount < 20; i++) {
    const exp = expectedLines[i];
    const act = actualLines[i];
    if (exp !== act) {
      diffCount++;
      if (exp !== undefined) diffLines.push(`- ${exp}`);
      if (act !== undefined) diffLines.push(`+ ${act}`);
    }
  }

  return {
    passed: false,
    message: 'snapshot mismatch',
    expected: diffLines.filter((l) => l.startsWith('-')).join('\n').slice(0, 200),
    actual: diffLines.filter((l) => l.startsWith('+')).join('\n').slice(0, 200),
  };
}
