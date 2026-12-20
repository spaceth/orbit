#!/usr/bin/env node
console.error("Orbit does not use a local D1 database.");
console.error("Local development reads the live orbit-archive-prod database.");
console.error("Apply schema changes with: npm run db:migrate:prod");
process.exit(1);
