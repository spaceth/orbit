# Archive API

Read-only JSON API. No authentication is required for public archive reads.

| Endpoint | Purpose |
| --- | --- |
| `GET /api/v1/satellites` | Registry and coverage overview |
| `GET /api/v1/satellites/{noradId}` | One satellite |
| `GET /api/v1/satellites/{noradId}/omm/latest` | Latest valid archived OMM |
| `GET /api/v1/satellites/{noradId}/omm?from=&to=&limit=&offset=&adjacent=1` | Historical records |
| `GET /api/v1/satellites/{noradId}/omm/{recordId}` | One record |
| `GET /api/v1/satellites/{noradId}/coverage` | Coverage and collection status |

`from` and `to` are UTC timestamps. The maximum range is 366 days. `limit` is capped at 500. `adjacent=1` adds the immediately preceding and following records for reconstruction.

Errors use `{ "error": "..." }`. CORS is open for `GET`. Responses may include `ETag`.

The existing tracker contract remains `GET /api/omm/[id]` and still returns the normalized `OmmData` object.

There is no public server-side OEM generation endpoint.

Administrative ingestion is `POST /api/admin/ingest` with `Authorization: Bearer $ADMIN_TOKEN`.
