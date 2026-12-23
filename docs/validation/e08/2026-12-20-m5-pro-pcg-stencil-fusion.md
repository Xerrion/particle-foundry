# E08 record: M5 Pro pressure-stencil fusion

Do not retain the fused pressure stencil. It reduced encoded dispatches and
preserved checkpoint fields, but the uninstrumented browser run did not get
faster. [XER-64](https://linear.app/xerrion/issue/XER-64) still owns real-time
simulation.

## Setup

The control used merged `main` commit `3000f7b98bff8edf2e29d67cb49331444d040304`.
The candidate used that commit plus an uncommitted Rust and WGSL patch. The
patch combines the PCG stencil and its lane-local denominator reduction in one
dispatch. It retains the reduction tree and stores the stencil result for the
solution update. It does not change timestep, iteration limits, tolerances or
candidate acceptance.

Both builds used the same Apple M5 Pro, macOS 27.3 build `26C62`, and Chrome
`159.0.8154.113` with non-fallback Apple WebGPU. The two WASM SHA-256 values were
`13681f9a1162b221a29695c3433ffd44c705f64edf88d51c26471b264c5e4065` (control)
and `bef2b948491fd09757e6e5f590a57ad196e44b1abe0c0cc509e71c380a9b28b1` (fused).

Use the [activity runner](../gpu-benchmark-runbooks.md#transport-activity-measurements)
with `--fixture brush --ticks 3 --warmup-ticks 3 --repeats 3 --mode baseline`.
The baseline ran three uninstrumented throughput trials and three separate
pacing trials per variant. Separate profile runs sampled every eighth pass.
These are scaled headless diagnostics, not the production preview throughput
gate or a displayed-frame measurement.

## Results

| Metric                           | Control |  Fused |
| -------------------------------- | ------: | -----: |
| Median throughput trial, wall ms |   454.2 |  448.5 |
| Median pacing trial, wall ms     |   399.8 |  537.9 |
| Profiled compute dispatches      |  49,800 | 49,128 |

Throughput trial durations overlapped: 387.1 to 474.3 ms for the control and
390.2 to 537.8 ms for the fused build. The small median difference does not
establish a gain. All recorded control and candidate trials matched the complete
before and after field hashes, accepted time (0.05 s), candidate counts, and
readback bytes. The fusion patch and both WASM builds are preserved under
`artifacts/worktrees/realtime/artifacts/xer-64/` in the main checkout. No
runtime change was retained.

The control pressure journal retained all events. The first candidate hit
512 pressure iterations and was rejected. It used 32 of 42 PCG batches and
367.4 ms of the instrumented run. The five successful candidates took 23 to 32
iterations each. This establishes that the cold-start retry is expensive in
this sample. It does not establish how much of a longer run it accounts for.
Measure rejected and accepted pressure costs separately before changing the
retry policy or preconditioner.

Raw control and fusion exports, build manifests, checkpoints and profiles are
under `artifacts/worktrees/realtime/artifacts/validation/gpu-activity/m5-pcg-*` in the
main checkout.
