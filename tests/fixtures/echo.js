#!/usr/bin/env node
// Echoes all arguments to stdout, joined by space
process.stdout.write(process.argv.slice(2).join(' ') + '\n');
