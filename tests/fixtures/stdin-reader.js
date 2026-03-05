#!/usr/bin/env node
// Reads stdin and echoes it to stdout
let data = '';
process.stdin.setEncoding('utf-8');
process.stdin.on('data', (chunk) => { data += chunk; });
process.stdin.on('end', () => {
  process.stdout.write(data);
});
