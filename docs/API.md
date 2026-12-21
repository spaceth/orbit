# Archive API

Read-only JSON API. No authentication is required for public archive reads.

| Endpoint | Purpose |
| --- | --- |
| `GET /api/v1/satellites` | Registry and coverage overview |
| `GET /api/v1/satellites/{noradId}` | One satellite |
| `GET /api/v1/satellites/{noradId}/omm/latest` | Latest valid archived OMM |
| `GET /api/v1/satellites/{noradId}/omm?from=&to=&limit=&offset=&adjacent=1&order=` | Historical records |
| `GET /api/v1/satellites/{noradId}/omm/{recordId}` | One record |
| `GET /api/v1/satellites/{noradId}/coverage` | Coverage and collection status |
| `GET /api/v1/satellites/{noradId}/altitude` | Mean altitude from the first archived OMM to the last |

`from` and `to` are UTC timestamps, including values with a numeric offset. Inclusive bounds keep CelesTrak microseconds. A `to` value with coarser precision, including minute, hour, or date-only values, includes the rest of that unit, so a displayed epoch is not dropped. The maximum range is 366 days, measured from the start of each bound. `limit` is capped at 500. Clients that need a longer span or more than 500 records should page with `offset` and split the range. `adjacent=1` adds the immediately preceding and following records for reconstruction. `order` is `asc` or `desc` by epoch, and defaults to `asc`.

The altitude history chooses its interval from the archived span: hours when the span is at most 2 days, days when it is at most 90 days, and UTC weeks when it is longer. Each point is the average mean altitude in that bucket.

Errors use `{ "error": "..." }` and `Cache-Control: no-store`. CORS is open for `GET`. Successful responses may include `ETag`.

The existing tracker contract remains `GET /api/omm/[id]` and still returns the normalized `OmmData` object.

There is no public server-side OEM generation endpoint.

Administrative ingestion is `POST /api/admin/ingest` with `Authorization: Bearer $ADMIN_TOKEN`.
