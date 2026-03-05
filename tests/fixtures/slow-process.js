#!/usr/bin/env node
// Sleeps for the specified duration in milliseconds (first argument, default 5000)
const duration = parseInt(process.argv[2] || '5000', 10);
setTimeout(() => {
  process.stdout.write('done\n');
}, duration);
