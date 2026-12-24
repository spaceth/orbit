# Orbit reconstruction

All reconstruction runs in the browser with satellite.js SGP4. Mean elements are never interpolated directly, and a two-body propagator is not used.

## Method A — nearest epoch SGP4

Default scientific reference method.

```
i* = argmin_i |t - t_i|
x(t) = SGP4(m_i*, t - t_i*)
```

Ties prefer the earlier epoch, then the higher revision, then the record id. The same preference applies when several revisions share an epoch inside a bracketing pair. Model switches start a new OEM segment so interpolation does not bridge a discontinuity.

For nearest-epoch reconstruction the switch time is the midpoint of the two source epochs. Each neighboring segment writes its own SGP4 state at that switch. Extra nodes outside the usable interval may be added only to support interpolation. The two SGP4 solutions are not blended.

## Method B — bidirectional quintic blending

Experimental heuristic.

```
w(u) = 6u^5 - 15u^4 + 10u^3
dw/dt = 30u^2(1-u)^2 / T
r = (1-w) r_A + w r_B
v = (1-w) v_A + w v_B + (dw/dt)(r_B - r_A)
```

`T` is in seconds. Position is kilometres. Velocity is kilometres per second. This is not precise orbit determination.

## Method C — previous epoch SGP4

Forward-only propagation from the latest record with `t_i <= t`. A true historical knowledge replay also requires filtering by `first_seen_at`.

## Quality

Adjacent-model disagreement is reported as position and velocity differences, optionally in RTN. For adjacent solutions A and B, \(D(t) = \|\mathbf{r}_B(t) - \mathbf{r}_A(t)\|\). Both states are evaluated at the same timestamp. Because a common rotation preserves Euclidean distance, TEME and GCRF position disagreement agree within numerical tolerance. Those numbers are not covariance and not absolute accuracy. Large disagreement is not treated as proof of a maneuver.

After reconstruction, each TEME state is transformed to GCRF at its own timestamp. See `docs/REFERENCE-FRAMES.md`.
