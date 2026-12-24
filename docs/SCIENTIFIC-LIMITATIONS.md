# Scientific limitations

The archive stores public GP/OMM snapshots. It does not receive spacecraft telemetry.

SGP4 propagation from those snapshots accumulates error as the epoch ages. Atmospheric drag, manoeuvres, and force-model differences are not independently estimated here.

Nearest-epoch reconstruction can jump when the selected element set changes. Quintic blending removes that jump mathematically and does not create a dynamically consistent orbit. Previous-epoch propagation uses only earlier epochs, which is still not a full knowledge-cutoff replay unless `first_seen_at` is applied.

Native SGP4 output is TEME of date. Default OEM export transforms those states to GCRF with the convention in `docs/REFERENCE-FRAMES.md`. Frame-transformation residuals are not absolute orbit accuracy.

Model disagreement is a comparison of two SGP4 solutions. It is not a covariance, not a calibrated uncertainty, and not proof of a manoeuvre.

CelesTrak asks users to follow its usage policy and to prefer CSV. Redistribution of the public GP records is done with attribution to CelesTrak. CelesTrak does not publish a named data license.

These products are for research, education, historical analysis, and visualization. They are unsuitable for operational navigation or collision avoidance.
