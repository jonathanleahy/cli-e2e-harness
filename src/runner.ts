import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { Scenario, ScenarioResult, StepResult, Step, CliConfig } from './types.js';
import { execute } from './executor.js';
import { runAssertions } from './assertions.js';
import { compareSnapshot } from './snapshot.js';
import { sanitizeName } from './snapshot.js';
import { discoverScenarios } from './discovery.js';
import { formatTapOutput } from './reporter.js';

async function runSetupTeardown(
  cmd: string,
  cwd: string,
  env: Record<string, string>,
  timeout: number
): Promise<{ exitCode: number | null; stderr: string }> {
  const result = await execute({
    command: 'sh',
    args: ['-c', cmd],
    cwd,
    env,
    timeout,
  });
  return { exitCode: result.exitCode, stderr: result.stderr };
}

async function runStep(
  step: Step,
  cwd: string,
  scenarioEnv: Record<string, string>,
  defaultTimeout: number,
  scenarioFilePath: string,
  scenarioName: string,
  updateSnapshots: boolean,
  stepIndex: number
): Promise<StepResult> {
  const mergedEnv = { ...scenarioEnv, ...step.env };
  const timeout = step.timeout ?? defaultTimeout;

  const result = await execute({
    command: step.command,
    args: step.args ?? [],
    stdin: step.stdin ?? '',
    cwd,
    env: mergedEnv,
    timeout,
  });

  const assertions = step.assertions ?? {};
  let assertionResults = runAssertions(result, assertions);

  // Add timeout diagnostic if process timed out
  if (result.timedOut) {
    assertionResults.unshift({
      passed: false,
      message: `process timed out after ${timeout}ms`,
      expected: 'process to complete',
      actual: `process killed by timeout`,
    });
  }

  // Handle snapshot assertions
  if (assertions.stdout?.snapshot) {
    const snapResult = compareSnapshot(scenarioFilePath, scenarioName, result.stdout, updateSnapshots);
    assertionResults.push({
      passed: snapResult.passed,
      message: snapResult.message,
      expected: snapResult.expected,
      actual: snapResult.actual,
    });
  }

  if (assertions.stderr?.snapshot) {
    const snapResult = compareSnapshot(
      scenarioFilePath,
      `${scenarioName}-stderr`,
      result.stderr,
      updateSnapshots
    );
    assertionResults.push({
      passed: snapResult.passed,
      message: snapResult.message,
      expected: snapResult.expected,
      actual: snapResult.actual,
    });
  }

  const passed = assertionResults.every((a) => a.passed);

  return {
    stepIndex,
    execution: result,
    assertions: assertionResults,
    passed,
    skipped: false,
  };
}

async function runScenario(
  scenario: Scenario,
  config: CliConfig
): Promise<ScenarioResult> {
  const startTime = Date.now();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-harness-'));
  const defaultTimeout = scenario.timeout ?? config.timeout;
  const scenarioEnv = scenario.env ?? {};
  const stepResults: StepResult[] = [];
  let scenarioPassed = true;

  try {
    // Run setup
    if (scenario.setup) {
      const setupResult = await runSetupTeardown(scenario.setup, tempDir, scenarioEnv, defaultTimeout);
      if (setupResult.exitCode !== 0) {
        const exitCode = setupResult.exitCode ?? 1;
        stepResults.push({
          stepIndex: -1,
          execution: {
            stdout: '',
            stderr: setupResult.stderr,
            exitCode,
            timedOut: false,
            durationMs: 0,
          },
          assertions: [{
            passed: false,
            message: `setup command failed with exit code ${exitCode}`,
            expected: 'exit code 0',
            actual: `exit code ${exitCode}`,
          }],
          passed: false,
          skipped: false,
        });
        scenarioPassed = false;

        // Run teardown even if setup fails
        if (scenario.teardown) {
          await runSetupTeardown(scenario.teardown, tempDir, scenarioEnv, defaultTimeout);
        }

        return {
          scenario,
          passed: false,
          stepResults,
          durationMs: Date.now() - startTime,
          tempDir,
        };
      }
    }

    if (scenario.steps && scenario.steps.length > 0) {
      // Multi-step scenario
      for (let i = 0; i < scenario.steps.length; i++) {
        if (!scenarioPassed) {
          stepResults.push({
            stepIndex: i,
            execution: { stdout: '', stderr: '', exitCode: null, timedOut: false, durationMs: 0 },
            assertions: [],
            passed: false,
            skipped: true,
          });
          continue;
        }

        const stepResult = await runStep(
          scenario.steps[i],
          tempDir,
          scenarioEnv,
          defaultTimeout,
          scenario.filePath,
          scenario.name,
          config.updateSnapshots,
          i
        );
        stepResults.push(stepResult);
        if (!stepResult.passed) scenarioPassed = false;
      }
    } else if (scenario.command) {
      // Single-command scenario
      const step: Step = {
        command: scenario.command,
        args: scenario.args ?? [],
        stdin: scenario.stdin ?? '',
        timeout: scenario.timeout,
        env: {},
        assertions: scenario.assertions ?? {},
      };
      const stepResult = await runStep(
        step,
        tempDir,
        scenarioEnv,
        defaultTimeout,
        scenario.filePath,
        scenario.name,
        config.updateSnapshots,
        0
      );
      stepResults.push(stepResult);
      scenarioPassed = stepResult.passed;
    }

    // Run teardown
    if (scenario.teardown) {
      const teardownResult = await runSetupTeardown(scenario.teardown, tempDir, scenarioEnv, defaultTimeout);
      if (teardownResult.exitCode !== 0) {
        const exitCode = teardownResult.exitCode ?? 1;
        stepResults.push({
          stepIndex: stepResults.length,
          execution: {
            stdout: '',
            stderr: teardownResult.stderr,
            exitCode,
            timedOut: false,
            durationMs: 0,
          },
          assertions: [{
            passed: false,
            message: `teardown command failed with exit code ${exitCode}`,
            expected: 'exit code 0',
            actual: `exit code ${exitCode}`,
          }],
          passed: false,
          skipped: false,
        });
        scenarioPassed = false;
      }
    }
  } finally {
    // Cleanup: if verbose and failed, preserve temp dir
    if (!(config.verbose && !scenarioPassed)) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup errors
      }
    } else {
      // Write log files in verbose mode on failure
      const safeName = sanitizeName(scenario.name);
      const allStdout = stepResults.map((sr) => sr.execution.stdout).join('\n');
      const allStderr = stepResults.map((sr) => sr.execution.stderr).join('\n');
      try {
        fs.writeFileSync(path.join(tempDir, `${safeName}.stdout.log`), allStdout);
        fs.writeFileSync(path.join(tempDir, `${safeName}.stderr.log`), allStderr);
      } catch {
        // ignore log write errors
      }
    }
  }

  return {
    scenario,
    passed: scenarioPassed,
    stepResults,
    durationMs: Date.now() - startTime,
    tempDir,
  };
}

async function runScenariosSequential(
  scenarios: Scenario[],
  config: CliConfig
): Promise<ScenarioResult[]> {
  const results: ScenarioResult[] = [];
  for (const scenario of scenarios) {
    results.push(await runScenario(scenario, config));
  }
  return results;
}

async function runScenariosParallel(
  scenarios: Scenario[],
  config: CliConfig
): Promise<ScenarioResult[]> {
  const concurrency = Math.max(os.cpus().length, 2);
  const results: (ScenarioResult | undefined)[] = new Array(scenarios.length);
  let index = 0;

  async function worker(): Promise<void> {
    while (index < scenarios.length) {
      const i = index++;
      results[i] = await runScenario(scenarios[i], config);
    }
  }

  const workers: Promise<void>[] = [];
  for (let w = 0; w < Math.min(concurrency, scenarios.length); w++) {
    workers.push(worker());
  }
  await Promise.all(workers);

  return results as ScenarioResult[];
}

export async function run(config: CliConfig): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  const scenarios = discoverScenarios(config.path, config.include, config.exclude);

  if (scenarios.length === 0) {
    return { exitCode: 1, stdout: '', stderr: 'no test files found' };
  }

  process.stderr.write(`running ${scenarios.length} scenarios\n`);

  const results = config.parallel
    ? await runScenariosParallel(scenarios, config)
    : await runScenariosSequential(scenarios, config);

  const { stdout, stderr } = formatTapOutput(results);

  // If verbose, add temp dir info to diagnostics
  if (config.verbose) {
    for (const result of results) {
      if (!result.passed) {
        process.stderr.write(`temp dir preserved: ${result.tempDir}\n`);
      }
    }
  }

  const hasFailed = results.some((r) => !r.passed);

  return { exitCode: hasFailed ? 1 : 0, stdout, stderr };
}
