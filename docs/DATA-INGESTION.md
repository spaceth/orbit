# Data ingestion

## Source

CelesTrak GP data is the upstream source. Scheduled collection uses:

```
https://celestrak.org/NORAD/elements/gp.php?CATNR={NORAD_ID}&FORMAT=CSV
```

CSV is used because the current CelesTrak usage policy asks clients to prefer CSV over JSON. The stored `raw_json` is the GP keyword object reconstructed from that CSV. The original CSV is kept in `raw_source`.

## Registry

Archive targets come from the in-orbit registry in `src/data/satellites.ts` and the legacy registry in `src/data/legacy-satellites.ts`. My Satellites entries are not added. Live collection runs only for in-orbit satellites. A satellite removed from both registries is disabled on the next sync.

## Schedule

- Cron: every 5 minutes
- Per satellite: at most once every 2 hours, plus up to 10 minutes of jitter
- At most 2 satellites per cron tick
- Atomic `locked_until` claims prevent overlapping jobs

## Provider policy

HTTP 404 or an HTTP 200 body of "No GP data found" marks that satellite missing or decayed and collection continues. Transient Cloudflare transport failures such as HTTP 522 are retried up to three times. Other non-HTTP-200 responses stop further CelesTrak queries, including My Satellites lookups, even if the error page contains the words "not found". HTTP 500/503 halt for 15 minutes. HTTP 301/403 halt for 2 hours. Failures never delete or overwrite the last valid OMM.

## Deduplication

A record is new only when `norad_id + elements_hash` is unseen. `ELEMENT_SET_NO` is not an identifier. The same epoch may have multiple revisions.

## Historical import

Use `scripts/import-historical-omm.mjs` as a starting point. Apply the reviewed SQL to the live database with `wrangler d1 execute orbit-archive-prod --remote`. Imported rows must set `import_kind = historical_import`. `first_seen_at` is the import time, not a fabricated observation time. The bundled fallback file must never be imported as a newly observed solution.
