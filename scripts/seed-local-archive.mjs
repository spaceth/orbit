#!/usr/bin/env node
console.log("Apply migrations first:");
console.log("  npm run db:migrate:local");
console.log("Then run the Worker preview or trigger a local scheduled ingest.");
console.log("The bundled omm-fallback.json is never imported as an observed archive record.");
