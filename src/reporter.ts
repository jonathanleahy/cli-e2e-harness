import { ScenarioResult } from './types.js';

export function formatTapOutput(results: ScenarioResult[]): { stdout: string; stderr: string } {
  const lines: string[] = [];
  const totalScenarios = results.length;

  lines.push('TAP version 13');
  lines.push(`1..${totalScenarios}`);

  let passed = 0;
  let failed = 0;

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const testNum = i + 1;

    if (result.scenario.steps && result.scenario.steps.length > 0) {
      if (result.passed) {
        lines.push(`ok ${testNum} - ${result.scenario.name}`);
        passed++;
      } else {
        lines.push(`not ok ${testNum} - ${result.scenario.name}`);
        failed++;
      }

      // Subtests for multi-step
      const stepLines: string[] = [];
      const stepCount = result.stepResults.length;
      stepLines.push(`    1..${stepCount}`);
      for (const stepResult of result.stepResults) {
        const stepNum = stepResult.stepIndex + 1;
        if (stepResult.skipped) {
          stepLines.push(`    ok ${stepNum} - step ${stepNum} # SKIP`);
          continue;
        }
        if (stepResult.passed) {
          stepLines.push(`    ok ${stepNum} - step ${stepNum}`);
        } else {
          stepLines.push(`    not ok ${stepNum} - step ${stepNum}`);
          const failedAssertions = stepResult.assertions.filter((a) => !a.passed);
          for (const assertion of failedAssertions) {
            stepLines.push('      ---');
            stepLines.push(`      message: "${escapeYaml(assertion.message)}"`);
            if (assertion.expected !== undefined)
              stepLines.push(`      expected: "${escapeYaml(assertion.expected)}"`);
            if (assertion.actual !== undefined)
              stepLines.push(`      actual: "${escapeYaml(assertion.actual)}"`);
            stepLines.push('      ...');
          }
        }
      }
      lines.push(...stepLines);
    } else {
      if (result.passed) {
        lines.push(`ok ${testNum} - ${result.scenario.name}`);
        passed++;
      } else {
        lines.push(`not ok ${testNum} - ${result.scenario.name}`);
        failed++;

        const failedAssertions = result.stepResults
          .flatMap((sr) => sr.assertions)
          .filter((a) => !a.passed);

        for (const assertion of failedAssertions) {
          lines.push('  ---');
          lines.push(`  message: "${escapeYaml(assertion.message)}"`);
          if (assertion.expected !== undefined)
            lines.push(`  expected: "${escapeYaml(assertion.expected)}"`);
          if (assertion.actual !== undefined)
            lines.push(`  actual: "${escapeYaml(assertion.actual)}"`);
          lines.push('  ...');
        }
      }
    }
  }

  const stderr = `# passed: ${passed}, failed: ${failed}, total: ${totalScenarios}`;

  return { stdout: lines.join('\n') + '\n', stderr };
}

function escapeYaml(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}
