# OEM format

Generated files follow CCSDS 502.0-B-3 OEM KVN.

Default version is OEM 2.0. OEM 3.0 uses the same KVN structure for the fields this tool writes.

## Declared frame and units

- `CENTER_NAME = EARTH`
- `REF_FRAME = GCRF`
- `TIME_SYSTEM = UTC`
- Position: km
- Velocity: km/s

Native SGP4 output remains TEME of date. Each state is transformed to GCRF at its own timestamp before serialization. TEME, J2000, EME2000, GCRF, and ICRF are not treated as interchangeable labels.

A native TEME export can still be serialized as a separately identified research product. It is not the default CCSDS OEM download.

## Segments

Continuous samples from one reconstruction source stay in one metadata block. Nearest-epoch switches start a new block. Hermite interpolation of degree 3 is declared when a segment has at least four states.

Nearest-epoch model switches occur at the midpoint of the two source epochs. Each segment writes independent SGP4 states at that switch and, where needed, additional nodes outside `USEABLE_START_TIME` / `USEABLE_STOP_TIME` so interpolation does not have to cross a metadata boundary. Usable intervals of consecutive segments share only the switch epoch.

CCSDS OEM section 5.2.4.6 prohibits interpolation across separate ephemeris data blocks.

## Provenance comments

Header comments record the product type, browser-local generation, CelesTrak GP source, TEME input frame, GCRF output frame, propagator, gravity constants, reconstruction method, frame transformation, EOP source, leap-second data, sampling interval, source counts, actual extrapolation, software version, and Git commit.

Each metadata block begins with comments for source NORAD ID, OMM epoch, record ID, and SHA-256 hash. Blended segments list both sources.

## Interoperability with ephemeris.spaceth.co

The Spaceth Ephemeris viewer parses OEM 2.0/3.0 KVN and evaluates EME2000, GCRF, and ICRF segments. Default archive OEM downloads now declare GCRF so playback can use a standard inertial frame.

## Downloads

- GP JSON is CelesTrak keyword JSON, not a CCSDS message
- `.omm` downloads are serialized CCSDS OMM KVN, including a concatenated file of every record in the current archive date filter
- `.oem` downloads are generated locally in the browser
- The OEM ZIP also contains `ephemeris.oem`, `source-omm.json`, `provenance.json`, and `README.txt`
