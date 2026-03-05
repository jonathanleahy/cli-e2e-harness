export interface StreamAssertions {
  contains?: string[];
  matches?: string;
  equals?: string;
  empty?: boolean;
  json?: Record<string, unknown>;
  snapshot?: boolean;
}

export interface AssertionSpec {
  exitCode?: number;
  stdout?: StreamAssertions;
  stderr?: StreamAssertions;
}

export interface Step {
  command: string;
  args?: string[];
  stdin?: string;
  timeout?: number;
  env?: Record<string, string>;
  assertions?: AssertionSpec;
}

export interface Scenario {
  name: string;
  command?: string;
  args?: string[];
  stdin?: string;
  timeout?: number;
  env?: Record<string, string>;
  setup?: string;
  teardown?: string;
  assertions?: AssertionSpec;
  steps?: Step[];
  filePath: string;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
}

export interface AssertionResult {
  passed: boolean;
  message: string;
  expected?: string;
  actual?: string;
}

export interface StepResult {
  stepIndex: number;
  execution: ExecutionResult;
  assertions: AssertionResult[];
  passed: boolean;
  skipped: boolean;
}

export interface ScenarioResult {
  scenario: Scenario;
  passed: boolean;
  stepResults: StepResult[];
  durationMs: number;
  tempDir: string;
}

export interface CliConfig {
  subcommand: string;
  path: string;
  include: string[];
  exclude: string[];
  timeout: number;
  parallel: boolean;
  updateSnapshots: boolean;
  verbose: boolean;
  cwd: string;
}
