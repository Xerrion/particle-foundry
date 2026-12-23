# E08 record: M5 Pro single-sweep comparison with the frozen reference

The single-sweep candidate passed the equal-time field budgets at tick 60
against the frozen reference. It completed the headless seeded fixture faster
in both measured modes but remained far short of real time. It is still a
local [XER-64](https://linear.app/xerrion/issue/XER-64) candidate.

## Setup

The reference was built from exact commit
`a08ee18b89718e79c5c1cb134f52b00df6e72251`. Its WASM SHA-256 was
`dec0131bb1ed4175be78ea9ba6509aa1ecf4bbbbdb04236c4794fd782a7adc3c`.
The candidate was local commit `f5f1174a69e53ac837a71454052cebe2d3f80d0d`,
with the [single-sweep coarse cycle](2026-12-20-m5-pro-single-sweep-pressure.md).
Its WASM SHA-256 was
`53722834294a4b5379171c75bfc7c6fe094ca551c41ac6018758295d513f9c92`.

The same M5 Pro, macOS 27.3 build `26C62`, and Chrome `159.0.8154.113` ran both
builds, reference first and candidate second. Both browsers selected non-fallback
Apple WebGPU (`metal-3`). The benchmark implementation was identical across the
revisions. From each checkout, run the [activity runner](../gpu-benchmark-runbooks.md#transport-activity-measurements)
with `--mode baseline --fixture brush --ticks 60 --warmup-ticks 10 --repeats 1`.
The fixture resets and paints one radius-4 Water disk at `(240, 100)` at tick 0.
Each build ran one uninstrumented throughput trial and one separate
animation-frame-paced trial. Checkpoint transfers were outside the timed interval.

## Timing and accepted work

| Mode                  | Reference wall s | Candidate wall s | Wall-time reduction |
| --------------------- | ---------------: | ---------------: | ------------------: |
| Throughput            |          17.8395 |          16.2079 |                9.1% |
| Animation-frame-paced |          17.0164 |          16.4657 |                3.2% |

Each trial accepted `1.0000000000000013` model seconds by tick 60. The candidate
accepted 863 substeps with nine retries. The reference accepted 880 substeps
with eight retries. The candidate's reported maxima at completed ticks were
38 pressure iterations, `4.9505e-6` scaled residual, and `4.9420e-6` scaled
divergence. The reference reported 32, `4.9906e-6`, and `4.9888e-6`, respectively.
Both builds passed the runtime and benchmark checks. There was one match per
mode, so this is not evidence of a repeatable speedup at this interval.

## Equal-time fields

All painted tick-0 payloads matched exactly. At tick 60, the throughput and
paced runs of each build produced identical field payloads, excluding the PFCP
header. Both cross-build comparisons gave the same results. The liquid fraction
comparison uses 122,330 nonwall cells. Face RMS covers both committed MAC face
arrays. Inventory drift is relative to the painted tick-0 inventories.

| Property                          |  Observed |     Limit |
| --------------------------------- | --------: | --------: |
| Maximum candidate inventory drift | `7.24e-7` |    `1e-5` |
| Mean liquid volume-fraction error | `3.63e-4` |    `1e-3` |
| Liquid centroid distance (cells)  |   0.00189 |         1 |
| Combined face velocity RMS (m/s)  |   0.02595 | < 0.05277 |

Candidate maximum relative cell-volume error was `5.32e-6`. The largest
local face-speed difference was 2.12 m/s. The latter is not an acceptance
threshold and is not represented by the RMS alone.

This is the 60-tick fixed-seed comparison. It did not replay a 300-tick active
brush run or measure production real time, displayed FPS, or input latency.
The additional retry and the local velocity difference merit checking in a
longer active workload before promotion. No runtime change was pushed.

The reference artifacts are in
`artifacts/worktrees/frozen-reference/artifacts/validation/gpu-activity/m5-reference-a08ee18-brush-60/`
in the main checkout. Candidate artifacts and `frozen-reference-comparison.json`
are in
`artifacts/worktrees/realtime/artifacts/validation/gpu-activity/m5-single-sweep-f5f1174-brush-60/`.
