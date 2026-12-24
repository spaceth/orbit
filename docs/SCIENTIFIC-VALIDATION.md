# Scientific validation

This note records how the TEME-to-GCRF transform is checked. It does not claim that SGP4 reconstructions are accurate to the same level.

## Method

1. Define TEME Cartesian states that do not depend on SGP4.
2. Transform those states with Astropy 8.0.3 `TEME` → `GCRS`, including velocities.
3. Store the Astropy results in `tests/fixtures/teme-gcrf-astropy.json`.
4. Transform the identical TEME inputs with the browser implementation.
5. Report position and velocity residuals.

The fixture set includes the reviewed KnackSat-2 sample, THEOS-2, inclined LEO, polar, GEO, eccentric, J2000, 2010, 2020, 2026, multiple times on one day, and leap-second boundaries.

## Reproduction

```bash
python3 scripts/generate-frame-fixtures.py
npm test
```

The generator requires Astropy and a current IERS table. Production OEM generation uses the bundled extract in `src/data/eop/finals2000A.json` and does not run Python.

## Acceptance

For equivalent conventions and consistent Earth-orientation data:

- position residual below 1 m
- velocity residual below 1 mm/s

These targets apply only to the numerical frame transformation.

## Measured residuals

Astropy 8.0.3 / ERFA 2.0.1.5 fixtures, 18 samples, identical TEME inputs:

- Maximum position residual: 0.000049 m
- RMS position residual: 0.000018 m
- Maximum velocity residual: 0.095 mm/s
- RMS velocity residual: 0.036 mm/s

Reviewed KnackSat-2 sample at `2026-12-12T18:13:02.000` UTC:

- TEME position km: `[2087.646810846, 5023.500211160, -3884.286617514]`
- TEME velocity km/s: `[-4.326381317, 4.938345643, 4.062178714]`
- Astropy GCRS position km: `[2107.6314563934097, 5010.7311403218655, -3889.983186183215]`
- Astropy GCRS velocity km/s: `[-4.285817346098156, 4.964429297378047, 4.073369589581944]`

Do not treat a passing residual as an absolute orbit-accuracy statement.

## Independent OEM parser

Orekit 12.2.1 with Hipparchus 3.1 parsed generated GCRF OEM files:

- Single-segment sample: 1 segment, 7 states, `GCRF`, Hermite degree 3
- Multi-segment sample: 2 segments, 367 states, usable intervals contiguous at the model switch
- Reviewed KnackSat-2 TEME file: 21 segments, 30,042 states

Orekit reports Cartesian coordinates internally in metres. The OEM files themselves remain in kilometres.

## Orekit TEME convention

Orekit 12.2.1 `FramesFactory.getTEME()` applied to the reviewed KnackSat-2 sample at `2026-12-12T18:13:02.000` UTC differs from Astropy GCRS by 0.442 m and 1.152 mm/s. The production transform follows the Astropy/Vallado TEME convention, not Orekit's default TEME definition. That systematic difference is a convention mismatch, not a residual of the browser implementation against Astropy.

## What is not validated here

- SGP4 force-model error
- Manoeuvres and atmosphere
- Covariance
- Absolute orbit accuracy of the reconstructed trajectory
