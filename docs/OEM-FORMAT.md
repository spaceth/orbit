# OEM format

Generated files follow CCSDS 502.0-B-3 OEM KVN.

Default version is OEM 2.0. OEM 3.0 uses the same KVN structure for the fields this tool writes.

## Declared frame and units

- `CENTER_NAME = EARTH`
- `REF_FRAME = TEME`
- `TIME_SYSTEM = UTC`
- Position: km
- Velocity: km/s

TEME is the native SGP4 frame. The files do not label TEME coordinates as GCRF, J2000, EME2000, or ICRF.

## Segments

Continuous samples from one reconstruction source stay in one metadata block. Nearest-epoch switches start a new block. Hermite interpolation of degree 3 is declared when a segment has at least four states.

## Interoperability with ephemeris.spaceth.co

The Spaceth Ephemeris viewer parses OEM 2.0/3.0 KVN and evaluates EME2000, GCRF, and ICRF segments. A TEME file opens in the inspector. Playback currently requires a supported inertial frame. This archive therefore prefers a correctly declared TEME file over an unverified frame conversion.

## Downloads

- GP JSON is CelesTrak keyword JSON, not a CCSDS message
- `.omm` downloads are serialized CCSDS OMM KVN
- `.oem` downloads are generated locally in the browser
