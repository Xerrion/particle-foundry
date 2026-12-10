# E08 record: browser completion batch comparison

This record supports 64 pressure iterations per completion batch in browser
builds. The repeated comparison reduced mean duration by 22.0% with
byte-identical complete fields. The starting revision is
`3aa3be505c9e81ce85954fdf4ae399506e564b12` and the application change is
`be5f523cbe41fd06f851df72780a51c056c98268`. PR #21 merged at
`57fb9eaad2db627c4495c07058d6117e86d0a92a`. The scope is the RTX 5070 Ti with
Chrome 155.0.8059.39, full pinned local CI and a required RTX browser run.
Native Metal fixtures, other adapters and deployed runtime behavior were not
verified.

## Browser completion batch comparison on 7 October 2026

The user continued XER-64 and requested first-principles reasoning. The clean
starting revision is `3aa3be505c9e81ce85954fdf4ae399506e564b12`.
The target and numerical constraints remain those of the
[interactive performance decision](../../plans/fluid-gpu-redesign/plan.md#browser-completion-batches-on-7-october-2026).
This comparison uses the same RTX 5070 Ti, Chrome 155.0.8059.39, adapter selection,
480 x 270 scene, radius-4 Water brush, 10-tick warm-up and accepted-time method
as the preceding comparison. No pressure tolerance or transport limit changes.

### Measured premises

The ignored `artifacts/tools/gpu-host-costs.js` helper records synchronous
WebGPU method durations and mapping-promise lifetimes. Its isolated harness is
`artifacts/tools/profile-host-gpu.ts`; results are in
`artifacts/validation/gpu-performance-2026-10-07/host-costs/result.json`.
It wraps only the measured run, after warm-up. Its scope includes paint and the
two explicit checkpoints, which remain outside the throughput timer. Promise
lifetimes include queued GPU execution and browser completion delivery.

The instrumented one-second workload takes 31.3180 wall seconds. It has the
reference's 858 accepted substeps, 867 attempts and nine retries. The final field
payload is byte-identical to the reference. No mapping remains pending or fails.
Measured method durations total about 1.46 seconds, including buffer creation
at 0.1282 seconds, bind-group creation at 0.1043 seconds, compute bind selection
at 0.3538 seconds and dispatch calls at 0.3146 seconds. These method measurements
exclude surrounding WASM orchestration and include instrumentation overhead.

| Mapping label                      | Count | Copied bytes | Total promise lifetime, seconds |
| ---------------------------------- | ----- | ------------ | ------------------------------- |
| Pressure completion                | 7,405 | 236,960      | 20.3245                         |
| Scene stage status                 | 867   | 17,340       | 6.4323                          |
| CFL                                | 858   | 6,864        | 1.5447                          |
| Final probe                        | 1     | 16           | 0.0008                          |
| Explicit checkpoints outside timer | 2     | 7,263,600    | 0.0712                          |

The profile supports testing fewer pressure completion boundaries. It does not
support claiming that all wait time is CPU overhead. The earlier GPU timestamps
already show substantial pressure and transport execution cost. Instrumented
runs are diagnostics and do not qualify throughput.

### Bounded experiment and alternative

Change only pressure iterations per submitted batch. The solver still executes
the ordered PCG stages and stops updating the solution when convergence is
recorded. The host reads the same 32-byte record after a larger bounded batch.
The 512-iteration cap, independent final true-residual and divergence checks,
accepted-guess publication, stage-status checks and retry isolation remain.
Larger batches can execute additional padded dispatches after convergence.

Single uninstrumented screening runs take 22.0403 seconds with 64 iterations,
24.1099 with 128, and 25.6019 with 256. Each accepts exactly 858 substeps in
867 attempts with nine retries and produces the same complete field payload.
Larger batches copy fewer records, but the largest tested batch is slower than 64. This is evidence against selecting the largest batch solely by map count.
Screening results remain separate from repeated qualification results.

The selected implementation uses 64 iterations in browser builds and retains
32 in native builds. It adds no tuning API or state owner. The browser benchmark
records `pressureBatchIterations: 64`. Future required-adapter regressions are a
reason to repeat this scheduling comparison. A stronger pressure method or
transport correction remains the credible alternative for reducing the GPU
work itself; this scheduling experiment does not qualify such a method.

### Repeated comparison

The unchanged 32-iteration baseline takes 28.0544, 28.1184 and 28.3275 wall
seconds per accepted model second, with mean 28.1668. The final 64-iteration
browser candidate takes 22.0001, 21.8748 and 22.0154, with mean 21.9634.
The candidate reduces mean duration by 22.0%, about 1.28 times the throughput.
The repetitions use fresh scenes and the same fixture and timing method.

All six final 3,631,800-byte field payloads have SHA-256
`d040104bc6c34405edbc90b32016ce43b7f2ceb4364fbfca28f885dd8682fe9d`.
Only the 108-byte diagnostic header is excluded from field comparison.
Each run has 858 accepted substeps, 867 attempts, nine retries and 132 rendered
frames. Maximum observed pressure iterations remain 457. Sampled completed-tick
residual and divergence remain `4.999607e-6` and `4.9998926e-6`.
Maximum relative inventory drift is `4.46093e-7`; maximum relative cell-volume
error is `1.17224e-6`. The selected candidate therefore needs no numerical
accuracy relaxation for this comparison.

Accepted compact readback bytes fall from 256,088 to 174,040 and rejected
bytes from 5,076 to 2,772. Full checkpoints remain outside the timer.
Records and frozen WASM artifacts are under
`artifacts/validation/gpu-performance-2026-10-07/` in `batch32-repeat/`,
`batch32-wasm/`, `batch64-repeat/` and `batch64-final-wasm/`.
The baseline build uses the starting source. Screening builds change only
`ITERATIONS_PER_BATCH`; the final build changes browser scheduling and benchmark
metadata as described above. These measurements establish improvement on the
recorded RTX adapter. They remain much slower than the real-time target.

The application change is committed at
`be5f523cbe41fd06f851df72780a51c056c98268`. Full pinned local CI passes in
`artifacts/validation/gpu-performance-2026-10-07/batch-full-ci.log`: 489
TypeScript tests, 200 Rust tests, 44 ignored hardware fixtures, Rust and browser
lint/type checks, generated artifacts, builds, reporting and documentation.
The ordinary browser smoke reports GPU unavailable. Required RTX GPU checks
and the production-bundled benchmark are recorded separately below.

### Browser verification and limits

At application source `be5f523cbe41fd06f851df72780a51c056c98268`, the
production-bundled benchmark passes the executed numerical checks and records
`targetMet: false`. Its result is
`artifacts/validation/browser/gpu-batch64-benchmark-2026-10-07/result.json`.
Three one-second runs take 22.1473, 22.2423 and 22.2747 wall seconds.
The separate 300-tick run advances five accepted model seconds in 56.5100 wall
seconds, or 0.0884799 model seconds per wall second. It has 2,273 accepted
substeps, 2,282 attempts, nine retries and maximum relative inventory drift
`5.02218e-7`. These later durations are separate from the repeated comparison.

The instrumented dispatch trace counts 1,558,528 bounded PCG dispatches, up from
1,454,080 with the smaller batch. Total dispatches rise from 2,371,305 to
2,475,753; transport remains 893,877. PCG completion boundaries fall from 5,680
to 3,044. Including initialization and final checks, pressure mappings fall
from 7,405 to 4,769. The gain occurs despite additional padded GPU work.
Dispatch counts establish submitted work, not exclusive GPU durations.

Static review finds no change to shader arithmetic, numerical gates, maximum
iterations, state publication, accepted time or staging-buffer ownership.
Each mapping still owns a fresh buffer, so cancellation cannot leave shared
staging mapped for a later batch. The repeated field comparisons support the
scheduling change on this fixture; they do not establish parity on every device.
Native Metal hardware fixtures, other browser adapters and deployed runtime
behavior remain unverified. Native builds retain the previous scheduling.
XER-64 remains In Progress because real time is unmet.

The required RTX browser run also passes at the same application source:
`artifacts/validation/browser/gpu-batch64-qualified-2026-10-07/result.json`.
It qualifies 3,600 ticks of exact rest, 300 surface-perturbation ticks, 300 normal
Water-brush ticks, visible rendering, pause/reset, stale observations and the
small E07 rejected-candidate isolation fixture. The Water run again reports
2,273 accepted substeps, 2,282 attempts, nine retries and `5.02218e-7` maximum
inventory drift. Surface-perturbation drift stays within `6.13380e-8`.
This is local browser GPU evidence, separate from ordinary CI's unavailable
GPU result and from public production behavior.

### Merged delivery

PR [#21](https://github.com/Xerrion/particle-foundry/pull/21) merged on
7 October 2026 at `57fb9eaad2db627c4495c07058d6117e86d0a92a`.
The reviewed head is `cb23ac6bf9d50e6f0bd5970cdd40f8a3bd6937d7`.
All six [main CI jobs](https://github.com/Xerrion/particle-foundry/actions/runs/37628485878)
pass at that merge revision. XER-64 records the merge and remains In Progress.
The real-time target and deployed browser runtime remain unqualified.
