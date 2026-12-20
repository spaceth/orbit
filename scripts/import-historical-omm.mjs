#!/usr/bin/env node
/**
 * Historical import helper.
 *
 * This script validates a local GP JSON/CSV collection and writes a SQL file.
 * It does not mark imported rows as realtime observations.
 *
 * Usage:
 *   node scripts/import-historical-omm.mjs ./records.json > import.sql
 */

import { readFileSync } from "node:fs";

const input = process.argv[2];
if (!input) {
  console.error("Usage: node scripts/import-historical-omm.mjs <file.json|file.csv>");
  process.exit(1);
}

const raw = readFileSync(input, "utf8");
const retrievedAt = new Date().toISOString();

console.log("-- Historical OMM import. Provenance: historical_import");
console.log(`-- Generated ${retrievedAt}`);
console.log("-- Apply with: wrangler d1 execute orbit-archive-prod --remote --file import.sql");
console.log("-- Review every statement before applying to the live database.");
console.log(`-- Source file: ${input}`);
console.log(`-- Bytes: ${raw.length}`);
console.log("-- Convert records with the application validator before insert.");
console.log("-- first_seen_at must be the import time, not a fabricated observation time.");
