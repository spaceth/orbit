#!/usr/bin/env python3
"""Generate independent TEME-to-GCRS fixtures with Astropy.

These fixtures transform identical TEME Cartesian states. They do not run SGP4.
"""

from __future__ import annotations

import json
from pathlib import Path

import astropy
import astropy.units as u
import erfa
from astropy.coordinates import GCRS, TEME, CartesianDifferential, CartesianRepresentation
from astropy.time import Time
from astropy.utils.iers import IERS_Auto, LeapSeconds


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "tests" / "fixtures" / "teme-gcrf-astropy.json"


CASES = [
    {
        "id": "knacksat-2-reviewed-sample",
        "object": "KnackSat-2",
        "utc": "2026-12-12T18:13:02.000",
        "positionKm": [2087.646810846, 5023.500211160, -3884.286617514],
        "velocityKmS": [-4.326381317, 4.938345643, 4.062178714],
    },
    {
        "id": "theos-2-inclined-leo",
        "object": "THEOS-2",
        "utc": "2026-09-07T21:46:27.063",
        "positionKm": [-4123.551, 5122.184, 1688.442],
        "velocityKmS": [-2.114, -4.882, 6.331],
    },
    {
        "id": "inclined-leo",
        "object": "representative-inclined-leo",
        "utc": "2026-03-21T04:15:00.000",
        "positionKm": [4210.2, -5120.8, 2411.6],
        "velocityKmS": [5.12, 2.04, -4.88],
    },
    {
        "id": "polar-leo",
        "object": "representative-polar",
        "utc": "2020-06-15T12:00:00.000",
        "positionKm": [120.4, -680.2, 7011.5],
        "velocityKmS": [1.22, 7.41, 0.68],
    },
    {
        "id": "geo",
        "object": "representative-geo",
        "utc": "2026-01-01T00:00:00.000",
        "positionKm": [42164.0, 12.5, -8.2],
        "velocityKmS": [-0.002, 3.0746, 0.001],
    },
    {
        "id": "eccentric",
        "object": "representative-eccentric",
        "utc": "2010-07-04T18:30:00.000",
        "positionKm": [24500.0, -13200.0, 4100.0],
        "velocityKmS": [1.15, 2.84, -0.92],
    },
    {
        "id": "j2000-epoch",
        "object": "j2000",
        "utc": "2000-01-01T12:00:00.000",
        "positionKm": [7000.0, 0.0, 0.0],
        "velocityKmS": [0.0, 7.5, 1.0],
    },
    {
        "id": "year-2010",
        "object": "historical-2010",
        "utc": "2010-01-01T00:00:00.000",
        "positionKm": [-3200.5, 5400.25, -2100.75],
        "velocityKmS": [-6.1, -2.4, 3.3],
    },
    {
        "id": "year-2020",
        "object": "historical-2020",
        "utc": "2020-12-31T23:59:59.000",
        "positionKm": [1500.0, -6200.0, 3300.0],
        "velocityKmS": [7.2, 0.8, -2.1],
    },
    {
        "id": "year-2026-morning",
        "object": "same-day-1",
        "utc": "2026-12-12T00:00:00.000",
        "positionKm": [2087.646810846, 5023.500211160, -3884.286617514],
        "velocityKmS": [-4.326381317, 4.938345643, 4.062178714],
    },
    {
        "id": "year-2026-noon",
        "object": "same-day-2",
        "utc": "2026-12-12T12:00:00.000",
        "positionKm": [2087.646810846, 5023.500211160, -3884.286617514],
        "velocityKmS": [-4.326381317, 4.938345643, 4.062178714],
    },
    {
        "id": "year-2026-evening",
        "object": "same-day-3",
        "utc": "2026-12-12T23:59:30.000",
        "positionKm": [2087.646810846, 5023.500211160, -3884.286617514],
        "velocityKmS": [-4.326381317, 4.938345643, 4.062178714],
    },
    {
        "id": "leap-2012-before",
        "object": "leap-second",
        "utc": "2012-06-30T23:59:59.000",
        "positionKm": [5000.0, 4000.0, -3000.0],
        "velocityKmS": [-3.5, 5.1, 4.2],
    },
    {
        "id": "leap-2012-after",
        "object": "leap-second",
        "utc": "2012-07-01T00:00:00.000",
        "positionKm": [5000.0, 4000.0, -3000.0],
        "velocityKmS": [-3.5, 5.1, 4.2],
    },
    {
        "id": "leap-2015-before",
        "object": "leap-second",
        "utc": "2015-06-30T23:59:59.000",
        "positionKm": [-4100.0, 2200.0, 5600.0],
        "velocityKmS": [4.8, 5.5, -1.7],
    },
    {
        "id": "leap-2015-after",
        "object": "leap-second",
        "utc": "2015-07-01T00:00:00.000",
        "positionKm": [-4100.0, 2200.0, 5600.0],
        "velocityKmS": [4.8, 5.5, -1.7],
    },
    {
        "id": "leap-2016-before",
        "object": "leap-second",
        "utc": "2016-12-31T23:59:59.000",
        "positionKm": [1800.0, -6700.0, 900.0],
        "velocityKmS": [6.4, 1.9, -3.6],
    },
    {
        "id": "leap-2017-after",
        "object": "leap-second",
        "utc": "2017-01-01T00:00:00.000",
        "positionKm": [1800.0, -6700.0, 900.0],
        "velocityKmS": [6.4, 1.9, -3.6],
    },
]


def transform_case(case: dict) -> dict:
    obstime = Time(case["utc"], scale="utc")
    representation = CartesianRepresentation(case["positionKm"] * u.km).with_differentials(
        CartesianDifferential(case["velocityKmS"] * u.km / u.s)
    )
    gcrs = TEME(representation, obstime=obstime).transform_to(GCRS(obstime=obstime))
    return {
        **case,
        "gcrfPositionKm": gcrs.cartesian.xyz.to_value(u.km).tolist(),
        "gcrfVelocityKmS": gcrs.velocity.d_xyz.to_value(u.km / u.s).tolist(),
        "dut1Seconds": float(obstime.delta_ut1_utc),
        "taiMinusUtcSeconds": float((obstime.tai.jd - obstime.utc.jd) * 86400.0),
    }


def main() -> None:
    iers = IERS_Auto.open()
    leap = LeapSeconds.auto_open()
    payload = {
        "referenceLibrary": f"astropy {astropy.__version__}",
        "erfa": getattr(erfa, "__version__", "unknown"),
        "iersData": "astropy-iers-data finals2000A.all (IERS_Auto)",
        "iersSampleCount": int(len(iers)),
        "leapSecondTable": [
            {"year": int(row["year"]), "month": int(row["month"]), "tai_utc": float(row["tai_utc"])}
            for row in leap[-8:]
        ],
        "convention": "Astropy TEME -> ITRS (GMST82, polar motion, s'=0) -> GCRS (IAU 2006/2000A)",
        "velocityMethod": "Astropy FunctionTransformWithFiniteDifference, dt=1 s, symmetric",
        "cases": [transform_case(case) for case in CASES],
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(payload['cases'])} fixtures to {OUTPUT}")
    knack = payload["cases"][0]
    print("KnackSat-2 GCRS km", knack["gcrfPositionKm"])
    print("KnackSat-2 GCRS km/s", knack["gcrfVelocityKmS"])


if __name__ == "__main__":
    main()
