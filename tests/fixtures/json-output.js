#!/usr/bin/env node
// Outputs a JSON object to stdout
const data = {
  status: "ok",
  data: {
    count: 3,
    items: [
      { name: "alpha" },
      { name: "beta" },
      { name: "gamma" }
    ]
  },
  meta: {
    tags: ["a", "b"]
  }
};
process.stdout.write(JSON.stringify(data) + '\n');
