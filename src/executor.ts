import { spawn } from 'node:child_process';
import { ExecutionResult } from './types.js';

export interface ExecuteOptions {
  command: string;
  args?: string[];
  stdin?: string;
  cwd?: string;
  env?: Record<string, string>;
  timeout?: number;
}

export function execute(options: ExecuteOptions): Promise<ExecutionResult> {
  const {
    command,
    args = [],
    stdin = '',
    cwd = process.cwd(),
    env = {},
    timeout = 10000,
  } = options;

  return new Promise((resolve) => {
    const startTime = Date.now();
    let stdoutData = '';
    let stderrData = '';
    let timedOut = false;
    let resolved = false;
    let killTimer: ReturnType<typeof setTimeout> | undefined;

    const mergedEnv = { ...process.env, ...env };

    const child = spawn(command, args, {
      cwd,
      env: mergedEnv,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    child.stdout.on('data', (chunk: Buffer) => {
      stdoutData += chunk.toString();
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderrData += chunk.toString();
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();

    const timeoutId = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      killTimer = setTimeout(() => {
        child.kill('SIGKILL');
      }, 5000);
    }, timeout);

    child.on('close', (code) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeoutId);
      if (killTimer) clearTimeout(killTimer);

      resolve({
        stdout: stdoutData,
        stderr: stderrData,
        exitCode: timedOut ? null : (code ?? null),
        timedOut,
        durationMs: Date.now() - startTime,
      });
    });

    child.on('error', (err) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeoutId);
      if (killTimer) clearTimeout(killTimer);

      resolve({
        stdout: stdoutData,
        stderr: err.message,
        exitCode: null,
        timedOut: false,
        durationMs: Date.now() - startTime,
      });
    });
  });
}
