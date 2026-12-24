import { transformTemeToGcrf } from "../src/lib/frames/teme-gcrf.ts";

const positionKm = { x: 2087.646810846, y: 5023.500211160, z: -3884.286617514 };
const velocityKmS = { x: -4.326381317, y: 4.938345643, z: 4.062178714 };
const startMs = Date.parse("2026-12-12T18:13:02.000Z");

function rssMb() {
  return process.memoryUsage().rss / (1024 * 1024);
}

for (const count of [1000, 30000, 100000]) {
  if (global.gc) global.gc();
  const before = rssMb();
  const t0 = performance.now();
  let checksum = 0;
  for (let index = 0; index < count; index += 1) {
    const transformed = transformTemeToGcrf(startMs + index * 30_000, positionKm, velocityKmS);
    checksum += transformed.positionKm.x;
  }
  const elapsedMs = performance.now() - t0;
  const after = rssMb();
  console.log(
    JSON.stringify({
      count,
      elapsedMs,
      statesPerSecond: count / (elapsedMs / 1000),
      rssBeforeMb: before,
      rssAfterMb: after,
      checksum,
    }),
  );
}
