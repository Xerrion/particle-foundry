# E08 record: resident candidate-buffer reuse

This record supports resident candidate storage in the coupled scene owner.
Repeated duration fell by 5.26% and API buffer creations fell by 62.81%, with
identical complete fields. The work continues draft PR #25 from base
`ba140c9aba94f4aa21da88cdec5c7c88c784181a`, with runtime reference main
`372d6ffeb023559549213ccb9a18ee5a6d676a87`. The signed source commit is
`117409186355553848a54faa8e98d18b099c3fa1` and the qualified WASM SHA-256 is
`da31eb15220bd7dc8f2f453a3fd2e3e026521931ad4c6161896c7c762d87e834`. The scope is
an Apple `metal-3` adapter with Chrome 155 and pinned Bun 1.3.12, 47 native
fixtures, required browser qualification, full pinned CI and a PR 25 preview
smoke check on 14 October 2026.

## Resident candidate-buffer reuse on 13 October 2026

**Scope:** XER-64 continues draft PR #25 from base `ba140c9aba94f4aa21da88cdec5c7c88c784181a`.
Runtime reference is merged PR #24 main `372d6ffeb023559549213ccb9a18ee5a6d676a87`.
The candidate reuses allocation storage and preserves the numerical method.

### Owner and frozen acceptance

Previously each detached attempt allocated transport, momentum, derived density,
optional viscosity and gravity candidates. The
[candidate set](../../../engine/crates/sim-gpu/src/scene/coupled/candidate.rs) now
belongs to the existing `GpuCoupledScene` for its lifetime. Mutable advance
borrowing permits one active candidate. Stage encoding clears statuses and
rewrites consumed storage fields for every accepted or rejected attempt.
Accepted inventory still copies into the alternate committed generation only
after every stage and pressure gate passes. The physical state owner and two
committed generations retain their roles.

Only unmapped storage is reused. The 20-byte mapped status staging remains
unique to each attempt. Submitted reads/writes stay on the same queue, with
resource dependencies enforced by the WebGPU/wgpu synchronization model.
[WebGPU usage scopes](https://www.w3.org/TR/webgpu/#programming-model-synchronization)
remain separate per compute dispatch. Dropping an advance future submits no
later commit. New queued work overwrites the old candidate fields before it
consumes them. Reset builds a complete new owner for the new epoch.

The old oversized coupled file is divided into lifecycle, stepping, clock,
readback and validation modules plus their existing tests. The source API,
shader arithmetic and dispatch order remain. Every changed source file stays
below the repository's 400-line limit.

The protocol in `artifacts/xer-64/buffer-reuse/protocol.md` is recorded before
implementation. Pressure configuration, 256 closure rounds, CFL/volume limits,
finite/nonnegative fields, inventories, accepted time, source accounting and
atomic rejection retain their gates. Complete field identity, repeated duration
improvement and native/browser acceptance are required for retention.

### Native isolation checks

The [new reuse fixture](../../../engine/crates/sim-gpu/src/scene/coupled/tests/reuse.rs)
fills every candidate buffer with a NaN bit pattern before valid encoding.
It cancels an advance after submitted stage work and separately after pressure
before commit. Committed metadata and bytes stay unchanged. Three subsequent
poisoned/reused candidates match a fresh owner byte for byte at equal accepted
time. All eight coupled GPU fixtures pass, including the existing numerical
refinement, pressure rejection, stage faults and CPU parity checks.

### Measurement scope

The allocation trace remains separate from throughput timing. A second
[preview pacing workload](../../../web/benchmarks/gpu-pacing.ts) follows the real
preview's `requestAnimationFrame`, `advance(8)`, render and reschedule policy.
It records render-submission cadence, p50/p95 intervals, long intervals,
brush-call to render submission/GPU completion, and model seconds per wall
second. Reset CPU/GPU completion costs and construction latency are separate.

Submission cadence and the next animation callback are presentation proxies.
They do not qualify display scanout, physical input-to-photon latency or 60
visible FPS. Buffer request sizes and the fixed candidate footprint do not
measure peak driver-resident memory. Full fields and accepted-time accounting
are checked separately from those timing observations.

### Paired hardware browser result

Both series use pinned Bun 1.3.12, Chrome 155 and the same nonfallback Apple
`metal-3` adapter. Frozen reference WASM precedes the candidate. A ten-tick
warm-up, three fresh 60-tick runs, separate allocation/dispatch trace and fresh
300-tick run retain the original workload. The added pacing series uses three
fresh 60-tick scenes after those throughput runs. No other GPU validation runs
concurrently. Checkpoint validation and hashing stay outside timing intervals.

| Profile                          | Three wall-second durations per model second | Mean    |
| -------------------------------- | -------------------------------------------- | ------- |
| Per-attempt candidate allocation | 13.8123, 13.9435, 13.9063                    | 13.8874 |
| Resident candidate reuse         | 13.2125, 13.1592, 13.1004                    | 13.1574 |

Repeated duration falls by 5.26%. The candidate's separate 300-tick run takes
32.5677 wall seconds for five model seconds, versus 35.3221 for the reference.
Complete checkpoint fields match after warm-up, all three runs, the trace,
300 ticks and all three pacing runs. Dispatch/workgroup totals, accepted time,
substeps, attempts, retries, readback bytes and pressure observations match.
One-second field hash remains
`3472d84b4db2ef573cf966624805cab7a20e579773631f545ecf09adceeceec1`.
Five-second hash remains
`fa49dc93a1df7b361c796a91ef38b48d6e2d8e2237499a3f4ab03c967d417c37`.
Finite values, nonnegative quantities, volume closure and inventory gates pass.

The 60-tick trace reduces API buffer creations from 48,012 to 17,854, a 62.81%
reduction. Cumulative requested sizes fall from 26,349,160,368 to 62,166,740
bytes. The 34 retained candidate buffers request 29,635,844 bytes once per scene,
including viscosity. Those fixed buffers previously allocated once per attempt.
These figures are allocation requests and a fixed storage footprint. They do
not measure peak driver memory or exclusive allocation/GPU duration.

### Preview-policy frame and brush observations

The following values are means across three independent pacing runs.
For interval percentiles, the table averages each run's p50 and p95. They
use the same Water radius-4 workload and serial preview scheduling policy.

| Observation                                | Per-attempt reference | Resident candidate |
| ------------------------------------------ | --------------------- | ------------------ |
| Render submissions per wall second         | 9.47                  | 10.12              |
| Median interval between render submissions | 113.57 ms             | 106.80 ms          |
| p95 interval between render submissions    | 146.63 ms             | 136.63 ms          |
| Accepted model seconds per wall second     | 0.07070               | 0.07550            |
| Brush call to render submission            | 0.20 ms               | 0.13 ms            |
| Brush call to bounded GPU completion       | 7.43 ms               | 3.17 ms            |
| Brush call to next animation callback      | 5.63 ms               | 0.23 ms            |
| Reset call CPU duration                    | 8.10 ms               | 8.07 ms            |
| Reset through bounded GPU completion       | 13.47 ms              | 13.97 ms           |

Render cadence improves by 6.80%. The nominal 60 FPS interval is 16.7 ms;
the observed p95 remains far above that budget. Brush/callback samples depend
on animation phase and queue scheduling. They show the executed observations,
not an isolated causal effect of buffer reuse or physical input latency.
Single initial construction samples are 995.2 ms and 191.5 ms respectively.
They include cold/warm driver and pipeline effects and do not establish a
repeatable startup improvement. Reset timings above are the repeated measure.
The optimization moves candidate storage creation to construction/reset and
retains it until that owner is dropped. No free-memory or scanout claim follows.
Both profiles report `targetMet: false`. Real time and visible 60 FPS remain open.

### Required hardware qualification and artifacts

All 47 explicitly enabled native sim-gpu fixtures plus the native probe pass.
They include the new reuse/cancellation fixture, numerical/pressure/stage
rejection, all transport and momentum regressions, large-grid pressure,
300-tick Air/Water and larger-brush interactions, and full-scene rendering.
The log is `artifacts/xer-64/buffer-reuse/native-all.log`.

Required browser hardware qualification passes with
`mise exec -- bun web/scripts/test-browser.ts artifacts/validation/browser/reuse-qualified-2026-10-13 --require-gpu --sustained-gpu`.
The same Chrome/Apple hardware run covers 3,600 exact-rest ticks, 300 surface
perturbation ticks, 300 normal Water-brush ticks, rendering, pause/reset, stale
replies, checkpoints and rejection isolation. Water accounting retains 2,218
accepted substeps, 2,273 attempts, 55 retries and 396,856 compact readback bytes.
The qualified WASM SHA-256 is
`da31eb15220bd7dc8f2f453a3fd2e3e026521931ad4c6161896c7c762d87e834`.

Paired reports are `artifacts/validation/browser/reuse-reference-2026-10-13/result.json`
and `reuse-candidate-2026-10-13/result.json`. The required qualification report
is `reuse-qualified-2026-10-13/result.json`. Protocol, source/WASM controls,
logs and `comparison.json` remain in `artifacts/xer-64/buffer-reuse/`.
Other adapters, RTX, production of this candidate, physical input/display
latency and complete-sandbox feature coverage remain unqualified.

### Qualified revision and delivery state

Signed source commit is `117409186355553848a54faa8e98d18b099c3fa1`.
Its candidate-storage/module/pacing changes exactly match the qualified source
patch in `artifacts/xer-64/buffer-reuse/qualified-source.patch` has SHA-256
`ccd113a28f8e877d908a4cd86eed33278e4902a0ab4ce9e5f23f268a43a18638`.
Full pinned `mise run ci` passes with 489 TypeScript and 200 ordinary Rust tests,
formatting, lint, types, builds, reporting, generated freshness and docs.
The log is `artifacts/xer-64/buffer-reuse/pinned-ci.log`.
All changed code files are below 400 lines. The extracted clock, validation and
readback bodies match the original source apart from visibility and formatting.

The signed source is pushed to draft
[PR #25](https://github.com/Xerrion/particle-foundry/pull/25).
The signer retry succeeded on 14 October 2026. This bounded checkpoint remains
unmerged. XER-64 stays In Progress because real time and visible 60 FPS are unmet.

### Native PR preview verification on 14 October 2026

Coolify reports the source preview ready for deployment `mi2af6plddbdueanejypeznu`.
A fresh agent-owned tab at
[the PR preview](https://sand-pr-25.xerrion.io/gpu.html) loads BrowserWebGpu.
Reloading after deployment replaces the previous WASM asset with
`particle_wasm_bg-BeXTvaKz.wasm`, SHA-256
`2b705917531d090a6c47dc5073daff44e597f844f0440db7298f1cbc83aa6a9d`.
That public binary contains the new coupled stepping/readback/lifecycle module
paths. Its packaged build differs from the frozen local qualification binary;
the running container revision was not inspected.

Pause and reset produce epoch 2 at tick zero. A Water radius-4 brush at
`240, 100` changes the inspected cell from zero water and `1.200e-6` kg air to
`1.000e-3` kg water and zero air, while tick and model time remain zero.
Resume then pause completes 184 ticks and 3.067 model seconds without a visible
step failure. The rendered surface responds to the brush. Screenshot, visible
state, public binary and verification record remain in
`artifacts/xer-64/buffer-reuse/preview-gpu.png`, `preview-state.txt`,
`preview-runtime.wasm` and `preview-verification.json`.
This is a deployed preview smoke check. It adds no production, display-FPS,
cross-device or full-sandbox qualification.
