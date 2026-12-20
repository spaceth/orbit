# Database

Cloudflare D1 holds the archive. Schema changes live in `migrations/`.

## Tables

- `satellites` — registry snapshot used by ingestion and the archive API
- `omm_records` — immutable source records and normalized elements
- `ingestion_schedule` — per-satellite polling state and locks
- `ingestion_logs` — attempt history, retained for 90 days by default
- `provider_state` — shared CelesTrak halt window
- `lookup_cache` — My Satellites lookups, not archive rows
- `latest_omm_cache` — last known valid tracker payload

## Time fields

| Field | Meaning |
| --- | --- |
| `original_epoch_string` | Epoch exactly as published |
| `published_at` | Provider publication time, if known |
| `first_seen_at` | When this archive first stored the solution |
| `retrieved_at` | When the successful fetch occurred |

`epoch_unix_us` is an ordering key only. JavaScript `Date` millisecond rounding is not used as the stored epoch.

## Backup and restore

```bash
npx wrangler d1 export orbit-archive-prod --remote --output backup.sql
npx wrangler d1 execute orbit-archive-prod --remote --file backup.sql
```

R2 is not required at the current archive size. Add it later only if raw off-database backups become necessary.

## Live database

Local development and production both use `orbit-archive-prod`. Do not create a local D1 database.

```bash
npm run db:migrate:prod
```
