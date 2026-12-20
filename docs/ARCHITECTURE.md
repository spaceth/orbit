# Architecture

Orbit now has three cooperating surfaces:

1. `orbit.spaceth.co` — the existing satellite tracker.
2. `data.orbit.spaceth.co` — an unlisted historical OMM archive and local OEM generator.
3. A Cloudflare Worker with Cron Triggers and D1 — scheduled collection and read-only archive access.

```
CelesTrak GP CSV
    -> scheduled Worker (every 5 minutes)
    -> validation, hashing, deduplication
    -> D1
    -> /api/omm/[id] for the tracker
    -> /api/v1 for the archive site
    -> browser SGP4 + OEM download
```

The backend archives orbital mean elements. It does not generate or store Cartesian state histories.

## Deployment choice

The existing application is Next.js 16 App Router. Cloudflare currently recommends vinext for new projects. vinext is still beta and reimplements the Next.js API. This migration uses `@opennextjs/cloudflare`, which adapts `next build` output and keeps the current Next.js runtime. Next.js was raised from 16.2.9 to 16.5.3 because current OpenNext releases require that security floor.

## Data path for the tracker

Registered satellites:

1. Latest valid archived OMM
2. Last known cached OMM
3. Bundled `src/data/omm-fallback.json`
4. Existing error handling

The tracker does not call CelesTrak for registered satellites.

My Satellites objects are not archive targets. They use a separate two-hour lookup cache. Legacy satellites are also excluded from collection and from the archive browser.

## Hosts

The same Worker serves both sites. Requests to `data.orbit.spaceth.co` are rewritten to `/archive`. The archive is unlisted, `noindex`, and is not linked from the tracker.
