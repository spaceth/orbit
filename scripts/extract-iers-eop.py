#!/usr/bin/env python3
"""Extract a compact IERS finals2000A table for browser OEM generation.

Bulletin B values are preferred when present, matching Astropy IERS_Auto.
"""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path


def parse_float(text: str) -> float | None:
    stripped = text.strip()
    if not stripped:
        return None
    return float(stripped)


def extract(path: Path) -> dict:
    samples = []
    for raw in path.read_text(encoding="ascii").splitlines():
        if len(raw) < 68:
            continue
        mjd = parse_float(raw[7:15])
        xp_a = parse_float(raw[18:27])
        yp_a = parse_float(raw[37:46])
        dut1_a = parse_float(raw[58:68])
        if mjd is None or xp_a is None or yp_a is None or dut1_a is None:
            continue
        xp_b = parse_float(raw[134:144]) if len(raw) >= 144 else None
        yp_b = parse_float(raw[144:154]) if len(raw) >= 154 else None
        dut1_b = parse_float(raw[154:165]) if len(raw) >= 165 else None
        polar_flag = raw[16] if len(raw) > 16 else " "
        ut1_flag = raw[57] if len(raw) > 57 else " "
        use_b = xp_b is not None and yp_b is not None and dut1_b is not None
        samples.append(
            {
                "mjd": mjd,
                "xpArcsec": xp_b if use_b else xp_a,
                "ypArcsec": yp_b if use_b else yp_a,
                "dut1": dut1_b if use_b else dut1_a,
                "source": "B" if use_b else ("P" if polar_flag == "P" or ut1_flag == "P" else "A"),
            }
        )

    if not samples:
        raise SystemExit(f"No EOP samples parsed from {path}")

    return {
        "source": "IERS finals2000A.all",
        "sourceUrl": "https://datacenter.iers.org/data/9/finals2000A.all",
        "iersReadme": "https://maia.usno.navy.mil/ser7/readme.finals2000A",
        "extractedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "bulletinPreference": "Bulletin B when present, otherwise Bulletin A, including predictions",
        "interpolation": "linear in MJD; UT1-UTC leap-second jumps removed before interpolation",
        "startMjd": samples[0]["mjd"],
        "endMjd": samples[-1]["mjd"],
        "sampleCount": len(samples),
        "mjd": [sample["mjd"] for sample in samples],
        "xpArcsec": [sample["xpArcsec"] for sample in samples],
        "ypArcsec": [sample["ypArcsec"] for sample in samples],
        "dut1": [sample["dut1"] for sample in samples],
        "eopSource": "".join(sample["source"] for sample in samples),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("finals", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    payload = extract(args.finals)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
    print(
        f"Wrote {payload['sampleCount']} samples "
        f"MJD {payload['startMjd']} to {payload['endMjd']} -> {args.output}"
    )


if __name__ == "__main__":
    main()
