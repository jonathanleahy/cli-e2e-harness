#!/usr/bin/env node
// Exits with the specified code (first argument, default 0)
const code = parseInt(process.argv[2] || '0', 10);
process.exit(code);
