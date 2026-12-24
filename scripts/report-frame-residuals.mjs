import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const { transformTemeToGcrf } = await import("../src/lib/frames/teme-gcrf.ts");

const fixtures = JSON.parse(readFileSync(new URL("../tests/fixtures/teme-gcrf-astropy.json", import.meta.url), "utf8"));

function hypot3(values) {
  return Math.hypot(values[0], values[1], values[2]);
}

const position = [];
const velocity = [];
for (const fixture of fixtures.cases) {
  const timeMs = Date.parse(`${fixture.utc}Z`);
  const transformed = transformTemeToGcrf(
    timeMs,
    { x: fixture.positionKm[0], y: fixture.positionKm[1], z: fixture.positionKm[2] },
    { x: fixture.velocityKmS[0], y: fixture.velocityKmS[1], z: fixture.velocityKmS[2] },
  );
  position.push(
    hypot3([
      transformed.positionKm.x - fixture.gcrfPositionKm[0],
      transformed.positionKm.y - fixture.gcrfPositionKm[1],
      transformed.positionKm.z - fixture.gcrfPositionKm[2],
    ]) * 1000,
  );
  velocity.push(
    hypot3([
      transformed.velocityKmS.x - fixture.gcrfVelocityKmS[0],
      transformed.velocityKmS.y - fixture.gcrfVelocityKmS[1],
      transformed.velocityKmS.z - fixture.gcrfVelocityKmS[2],
    ]) * 1e6,
  );
}

const rms = (values) => Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
const knack = fixtures.cases[0];
const knackTransformed = transformTemeToGcrf(
  Date.parse(`${knack.utc}Z`),
  { x: knack.positionKm[0], y: knack.positionKm[1], z: knack.positionKm[2] },
  { x: knack.velocityKmS[0], y: knack.velocityKmS[1], z: knack.velocityKmS[2] },
);

console.log(
  JSON.stringify(
    {
      samples: fixtures.cases.length,
      referenceLibrary: fixtures.referenceLibrary,
      maxPositionResidualM: Math.max(...position),
      rmsPositionResidualM: rms(position),
      maxVelocityResidualMmS: Math.max(...velocity),
      rmsVelocityResidualMmS: rms(velocity),
      knackSat2: {
        utc: knack.utc,
        temePositionKm: knack.positionKm,
        temeVelocityKmS: knack.velocityKmS,
        astropyGcrfPositionKm: knack.gcrfPositionKm,
        astropyGcrfVelocityKmS: knack.gcrfVelocityKmS,
        browserGcrfPositionKm: [
          knackTransformed.positionKm.x,
          knackTransformed.positionKm.y,
          knackTransformed.positionKm.z,
        ],
        browserGcrfVelocityKmS: [
          knackTransformed.velocityKmS.x,
          knackTransformed.velocityKmS.y,
          knackTransformed.velocityKmS.z,
        ],
      },
    },
    null,
    2,
  ),
);
void pathToFileURL;
