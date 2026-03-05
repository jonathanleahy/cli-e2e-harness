#!/usr/bin/env node
// Writes arguments to stderr
process.stderr.write(process.argv.slice(2).join(' ') + '\n');
