import {
  MAX_HISTORY_LIMIT,
  MAX_RANGE_US,
  formatUtcMicroseconds,
  parseUtcParam,
} from "./time";

export interface HistoryPage<T> {
  records: T[];
  total: number;
  previous: T | null;
  next: T | null;
}

export interface HistoryFetchResult<T> {
  records: T[];
  previous: T | null;
  next: T | null;
}

interface FetchHistoryOptions {
  from?: string;
  to?: string;
  adjacent?: boolean;
  fetchImpl?: typeof fetch;
}

function historyWindows(from?: string, to?: string): Array<{ from?: string; to?: string }> {
  if (!from || !to) {
    return [{ from, to }];
  }

  const fromUs = parseUtcParam(from, "from");
  const toStartUs = parseUtcParam(to, "from");
  const toUs = parseUtcParam(to, "to");
  if (
    fromUs === undefined ||
    toStartUs === undefined ||
    toUs === undefined ||
    toStartUs - fromUs <= MAX_RANGE_US
  ) {
    return [{ from, to }];
  }

  const windows: Array<{ from: string; to: string }> = [];
  let cursor = fromUs;
  while (cursor <= toUs) {
    const windowEnd = Math.min(toUs, cursor + MAX_RANGE_US);
    windows.push({
      from: formatUtcMicroseconds(cursor),
      to: formatUtcMicroseconds(windowEnd),
    });
    cursor = windowEnd + 1;
  }
  return windows;
}

async function fetchHistoryPage<T>(
  noradId: number,
  params: URLSearchParams,
  fetchImpl: typeof fetch,
): Promise<HistoryPage<T>> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetchImpl(`/api/v1/satellites/${noradId}/omm?${params}`);
    if (response.status === 429 && attempt < 3) {
      const retryAfter = Number(response.headers.get("Retry-After"));
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 15_000 * (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }
    if (!response.ok) {
      throw new Error("Unable to load historical OMM records");
    }
    return (await response.json()) as HistoryPage<T>;
  }
  throw new Error("Unable to load historical OMM records");
}

/** Load every matching OMM page, splitting ranges that exceed the public 366-day cap. */
export async function fetchAllOmmHistory<T extends { id: string }>(
  noradId: number,
  options: FetchHistoryOptions = {},
): Promise<HistoryFetchResult<T>> {
  const fetchImpl = options.fetchImpl ?? ((input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init));
  const windows = historyWindows(options.from, options.to);
  const records: T[] = [];
  const seen = new Set<string>();
  let previous: T | null = null;
  let next: T | null = null;

  for (let windowIndex = 0; windowIndex < windows.length; windowIndex += 1) {
    const window = windows[windowIndex];
    let offset = 0;
    while (true) {
      const params = new URLSearchParams({
        limit: String(MAX_HISTORY_LIMIT),
        offset: String(offset),
      });
      if (window.from) params.set("from", window.from);
      if (window.to) params.set("to", window.to);
      if (options.adjacent) params.set("adjacent", "1");

      const page = await fetchHistoryPage<T>(noradId, params, fetchImpl);
      if (windowIndex === 0 && offset === 0) {
        previous = page.previous;
      }
      if (windowIndex === windows.length - 1) {
        next = page.next;
      }
      for (const record of page.records) {
        if (!seen.has(record.id)) {
          seen.add(record.id);
          records.push(record);
        }
      }
      if (page.records.length < MAX_HISTORY_LIMIT) {
        break;
      }
      offset += MAX_HISTORY_LIMIT;
    }
  }

  return { records, previous, next };
}
