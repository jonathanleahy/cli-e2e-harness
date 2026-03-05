#!/usr/bin/env node
// Prints specified environment variables (or all if none specified)
const vars = process.argv.slice(2);
if (vars.length === 0) {
  for (const [key, value] of Object.entries(process.env)) {
    process.stdout.write(`${key}=${value}\n`);
  }
} else {
  for (const v of vars) {
    process.stdout.write(`${v}=${process.env[v] || ''}\n`);
  }
}
