#!/usr/bin/env node
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CliConfig } from './types.js';
import { run } from './runner.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const USAGE = `Usage: e2e-harness run <path> [options]

Run E2E test scenarios from YAML files.

Arguments:
  path                  Directory or file containing .e2e.yaml test scenarios

Options:
  --include <glob>      Only run scenarios from matching files (repeatable)
  --exclude <glob>      Skip scenarios from matching files (repeatable)
  --timeout <ms>        Default timeout per step in milliseconds (default: 10000)
  --parallel            Run independent scenarios concurrently
  --update-snapshots    Create or update snapshot files
  --verbose             Show stdout/stderr for passing tests; preserve temp dirs on failure
  --cwd <dir>           Base working directory for commands (default: cwd)
  --help                Show this help message
  --version             Show version number`;

function getVersion(): string {
  try {
    const pkgPath = path.resolve(__dirname, '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export function parseArgs(argv: string[]): CliConfig | { error: string } | { help: true } | { version: true } {
  const args = argv.slice(2);

  // Check for --help and --version first
  if (args.includes('--help')) {
    return { help: true } as { help: true };
  }
  if (args.includes('--version')) {
    return { version: true } as { version: true };
  }

  // Check for subcommand
  if (args.length === 0 || args[0] !== 'run') {
    // Check if there are unknown flags before the subcommand
    if (args.length > 0 && args[0].startsWith('--')) {
      return { error: `error: unknown option '${args[0]}'` };
    }
    return { error: 'error: subcommand required' };
  }

  const config: CliConfig = {
    subcommand: 'run',
    path: '',
    include: [],
    exclude: [],
    timeout: 10000,
    parallel: false,
    updateSnapshots: false,
    verbose: false,
    cwd: process.cwd(),
  };

  let i = 1; // skip 'run'
  let pathSet = false;

  while (i < args.length) {
    const arg = args[i];

    if (arg === '--include') {
      if (i + 1 >= args.length) return { error: 'error: --include requires a value' };
      config.include.push(args[++i]);
    } else if (arg === '--exclude') {
      if (i + 1 >= args.length) return { error: 'error: --exclude requires a value' };
      config.exclude.push(args[++i]);
    } else if (arg === '--timeout') {
      if (i + 1 >= args.length) return { error: 'error: --timeout requires a value' };
      config.timeout = parseInt(args[++i], 10);
    } else if (arg === '--parallel') {
      config.parallel = true;
    } else if (arg === '--update-snapshots') {
      config.updateSnapshots = true;
    } else if (arg === '--verbose') {
      config.verbose = true;
    } else if (arg === '--cwd') {
      if (i + 1 >= args.length) return { error: 'error: --cwd requires a value' };
      config.cwd = args[++i];
    } else if (arg.startsWith('--')) {
      return { error: `error: unknown option '${arg}'` };
    } else if (!pathSet) {
      config.path = arg;
      pathSet = true;
    } else {
      return { error: `error: unexpected argument '${arg}'` };
    }
    i++;
  }

  if (!config.path) {
    return { error: 'error: path argument required' };
  }

  return config;
}

async function main(): Promise<void> {
  const result = parseArgs(process.argv);

  if ('help' in result) {
    process.stdout.write(USAGE + '\n');
    process.exit(0);
  }

  if ('version' in result) {
    process.stdout.write(getVersion() + '\n');
    process.exit(0);
  }

  if ('error' in result) {
    process.stderr.write(result.error + '\n');
    if (result.error === 'error: subcommand required') {
      process.stderr.write(USAGE + '\n');
    }
    process.exit(1);
  }

  const config = result as CliConfig;
  const { exitCode, stdout, stderr } = await run(config);

  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr + '\n');

  process.exit(exitCode);
}

// Only run main when this is the entry point
const isMain = process.argv[1] &&
  (process.argv[1].endsWith('/cli.js') || process.argv[1].endsWith('/cli.ts'));
if (isMain) {
  main();
}
