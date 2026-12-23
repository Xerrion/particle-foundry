# E08 record: M5 Pro real-time feasibility

Stop tuning the current substep schedule. At about 15 accepted substeps per
tick, each substep has a 1.1 ms budget. It currently uses 11.1 ms of GPU time
and 16.4 to 18.2 wall milliseconds. The tested transport and pressure changes
cannot close that gap. Real time requires about one pressure projection per
displayed tick. [XER-64](https://linear.app/xerrion/issue/XER-64) remains open.

The active-trace comparison also cannot distinguish solver error from
trajectory sensitivity. A one-ulp change to the reference failed the same
tick-60 and tick-300 field limits as the transport candidates.

## Setup

All runs used an Apple M5 Pro, macOS 27.3 build `26C62`, and Chrome
`159.0.8154.113` with non-fallback Apple `metal-3` WebGPU. The control is
merged `main` commit `3000f7b98bff8edf2e29d67cb49331444d040304`, WASM SHA-256
`13681f9a1162b221a29695c3433ffd44c705f64edf88d51c26471b264c5e4065`.
Each candidate is a local commit on its own experiment branch. None was pushed.

| Experiment                  | Local commit | WASM SHA-256                                                       |
| --------------------------- | ------------ | ------------------------------------------------------------------ |
| Closure residual probe      | `ce78a67`    | `515192b33c31004ebe81bc660f48673544aaddaef8219673592570b400b7ef37` |
| Segment transport closure   | `b86bb89`    | `41520393d24670d85e28103a4ebbcf613fe962d3b0ad9c92f34792999a36a83a` |
| Eight closure rounds        | `9113e4d`    | `399222c5bece1693b193501b41e4ea925187fb9b50738633a5c7c6f0fb592486` |
| One-ulp relaxation control  | `f868c5d`    | `0a387f49dca551f1743dac98cf6a7ebd8110822b6f6732062e5d5c9dcd98dc6d` |
| Fused coarse pressure tail  | `c03cb7c`    | `243596c5454dfa31676cbcddc8d45570f37615ffd286db18127151c4f74e19e2` |
| Stationary multigrid solver | `a64db2a`    | `6a9d12d73711d0813db7e13a16b61139c1201a9c7de94a2666ae1ce1fa37db6e` |

Run profiles with the [activity runner](../gpu-benchmark-runbooks.md#transport-activity-measurements)
using `--mode profile --fixture brush --ticks 8 --warmup-ticks 3 --repeats 1 --sample-every 1`.
That setting timestamps every pass. Run throughput comparisons with
`--mode baseline --fixture brush --ticks 16 --warmup-ticks 3 --repeats 1`.
The three throughput rounds rotated the order of the control, segment and
fused-tail builds. The 300-tick replays used the saved Water trace and
reference capture from the
[single-sweep active replay](2026-12-20-m5-pro-single-sweep-active-replay.md).
These are headless diagnostics. They do not score production throughput.

## Cost per accepted substep

The control profile recorded all 618 GPU passes with no dropped events.
After tick 1, the control used 4.33 ms of transport and 6.63 ms of pressure
GPU time per accepted substep, plus 0.17 ms for other stages. Uninstrumented
16-tick control runs took 18.24, 16.65 and 16.42 wall milliseconds per
accepted substep. The reference replay averaged 14.95 accepted substeps per
tick. The 16.67 ms tick budget therefore allows 1.11 ms per substep.

Removing transport entirely would still leave pressure about six times over
budget. The extra wall time also includes host synchronization. The pressure
loop maps its status after every 16-iteration batch.

## Transport closure

The probe sampled the maximum absolute volume residual over all nonwall cells.
Samples were taken at rounds 0, 1, 2, 4, 8, 16, 32, 64, 128 and 256. Its
replay matched the frozen reference payload exactly at ticks 18, 60 and 300,
including 4,485 accepted substeps and 71 retries. Every accepted substep
reached `1e-5` by round 1 and `1e-6` by round 8. Below `1e-7`, 1,098 accepted
substeps never reached the threshold, and 800 rose above it again after
reaching it. The last 248 rounds have no effect at the `1e-6` level.

The segment closure replaces 1,024 pair dispatches with 16 dispatches. It
corrects toward the mean residual of each contiguous open segment of up to
eight cells. Transport GPU time fell from 4.33 ms to 0.25 ms per accepted
substep. Throughput wall time fell 10.5%, 5.73% and 7.2% in the three 16-tick
rounds. Paced wall time fell 27.7%, 10.3% and 21.6%. All transport tests passed, including a new
wall and closed-aperture isolation check. The 300-tick replay finished with
2 retries instead of 71.

The fixed eight-round build kept the 256-round CFL reserve. It finished the
300-tick replay with four retries.

## Active-trace sensitivity

The one-ulp control changed only the pair relaxation from `1.75` to the next
larger f32 value. It and both transport candidates passed tick 18, then failed
mean liquid volume-fraction error and face RMS at ticks 60 and 300.

| Build           | Tick 60 MAE | Tick 60 RMS (m/s) | Tick 300 MAE | Tick 300 centroid (cells) | Tick 300 RMS (m/s) |
| --------------- | ----------: | ----------------: | -----------: | ------------------------: | -----------------: |
| One-ulp control |    0.006007 |            0.3871 |     0.001791 |                     0.781 |             0.2604 |
| Segment closure |    0.007621 |            0.4290 |     0.002599 |                     0.100 |             0.2543 |
| Eight rounds    |    0.008106 |            0.3927 |     0.001868 |                     0.121 |             0.2266 |

The MAE limit is `1e-3` and the RMS limit is `0.052774 m/s`. Inventory drift
stayed at most `1.20e-6` for all three builds. The size of the one-ulp
perturbation shows that these limits measure divergence of a sensitive
trajectory on this trace. They cannot show that either transport candidate
is less accurate than the reference. The earlier
[single-sweep rejection](2026-12-20-m5-pro-single-sweep-active-replay.md)
has the same limitation.

## Pressure

The fused tail ran the five smallest V-cycle levels in one workgroup.
Encoded dispatches fell from 112,614 to 83,038 in the eight-tick profile.
GPU time per PCG batch fell from 3.82 to 3.29 ms. All 16-tick field hashes
matched the control. Throughput changed by +4.89%, −2.58% and −8.64% across
the three rounds, so the result is not a reliable speedup.

The stationary multigrid build used the existing V-cycle as the solver,
without conjugate-gradient search directions. It passed all twelve pressure
tests. On the smooth 480 × 270 fixture it needed 673 iterations; the PCG
build needed 39 in the earlier
[coarse-pressure record](2026-10-13-component-aware-coarse-pressure.md).
In the eight-tick profile it avoided the first-tick rejection. After tick 1,
pressure took 7.99 ms per accepted substep instead of 6.63 ms.

## Decision and next step

Keep the merged solver. Do not promote these experiments. The segment closure
is the most useful candidate for later work. It needs a qualification method
that does not depend on matching one sensitive trajectory.

The next design moves to about one accepted step per displayed tick. It uses
conservative transport that stays stable beyond the current 0.5-cell CFL
limit and projects pressure once per tick. At the measured cost of one current
substep, one pressure projection plus transport fits in a tick before any
further optimization.

Prototype the large-step transport first in the Rust f64 reference. Check
mass and volume conservation, nonnegative amounts, hydrostatic rest, free fall
and a dam break. Replace the single-trajectory comparison with tolerances that
use a reference ensemble and declared physical outcomes. The protocol change
needs its own decision and must keep the current final thresholds until then.

The raw profiles, replays, comparisons, patches and frozen WASM are in the main
checkout under `artifacts/worktrees/<name>/artifacts/`, in `validation/` and
`xer-64/`.

| Experiment                  | `<name>`        |
| --------------------------- | --------------- |
| Closure residual probe      | `transport`     |
| Segment transport closure   | `segments`      |
| Eight closure rounds        | `eight`         |
| One-ulp relaxation control  | `ulp`           |
| Fused coarse pressure tail  | `pressure-tail` |
| Stationary multigrid solver | `direct`        |

The three rotated throughput rounds, including the fused tail runs, are under
`segments`. The one-ulp WASM is a rebuild in `ulp/artifacts/xer-64/rebuilt-wasm/`
with the SHA-256 in the setup table.
