# Architecture

Orbit has three cooperating surfaces:

1. `orbit.spaceth.co` — the satellite tracker.
2. `data.orbit.spaceth.co` — the historical OMM archive and browser OEM generator.
3. The `orbit` Cloudflare Worker, with a Cron Trigger and D1 — scheduled collection and archive access.

```
CelesTrak GP CSV
  -> scheduled Worker (every 5 minutes)
  -> validation, hashing, deduplication
  -> D1 orbit-archive-prod
  -> /api/omm/[id] for the tracker
  -> /api/v1 and /archive for the archive
  -> browser SGP4 and OEM download
```

The backend archives orbital mean elements. It does not generate or store Cartesian state histories.

## Deployment choice

The application is Next.js 16 App Router. This project uses `@opennextjs/cloudflare`, which adapts `next build` output and keeps the current Next.js runtime. Production deploys from the `main` branch.

## Data path for the tracker

Registered satellites:

1. Latest valid archived OMM
2. Last known cached OMM
3. Bundled `src/data/omm-fallback.json`
4. Existing error handling

The tracker does not call CelesTrak for registered satellites.

My Satellites objects are not archive targets. They use a separate two-hour lookup cache. Legacy satellites are listed in the archive browser. They are not collected on the live schedule.

## Database

The live database is `orbit-archive-prod`. Production and local development both use it. Local development does not create or migrate a local D1 database. The Wrangler D1 binding sets `remote: true`, and `next dev` enables remote bindings.

## Hosts

The same Worker serves both sites. Requests to `data.orbit.spaceth.co` are rewritten to `/archive`. The archive is `noindex`. The tracker’s Data Archive button opens the archive page for that satellite, including legacy satellites. The archive is English-only. The browser is one fixed panel. On a wide screen, satellites stay on the left and the selected satellite’s overview, altitude history, records, and OEM tools appear on the right. On a narrow screen, the satellite list and the selected satellite each use the full panel, a breadcrumb returns to the list, and a Satellites tab does the same. Records can be listed in ascending or descending epoch order. The altitude history uses hours, days, or weeks according to the archived span. Each satellite page can download one stored record as a `.omm` file, or every record in the current Records date filter as one concatenated CCSDS OMM KVN file. An empty filter downloads the satellite’s full archived OMM set.
