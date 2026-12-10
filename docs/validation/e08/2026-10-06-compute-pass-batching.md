# E08 record: compute-pass batching

This record supports grouping ordered compute dispatches into fewer passes with
unchanged shader arithmetic. The fixed one-model-second browser workload took
7.6 percent less time, and the real-time target remained unmet. The baseline is
PR16 source `47b6042`, whose engine and web trees match main `494b7a0`. The
batched run uses branch `codex/gpu-pass-batching` over that main revision with
source fingerprint
`791fa3f9e61bf3ffe3492d142af618287f0d13c30dd6fecc9c77c638783a4316`. The scope is
Headless Chrome 154 with `BrowserWebGpu` on one Apple Metal adapter, the native
GPU suite, full pinned CI and required browser qualification. The record also
contains the later priority decision and the XER-63 and XER-64 tracking split.

## Compute-pass batching checkpoint on 6 October 2026

This bounded [XER-64 performance change](https://linear.app/xerrion/issue/XER-64/run-the-experimental-gpu-scene-in-real-time)
groups ordered compute dispatches into fewer passes.
It preserves shader arithmetic, finite iteration and closure budgets, pressure
readback cadence, candidate rejection and accepted-pressure caching. Each full
32-iteration pressure batch uses one pass instead of 256. Transport retains all
256 closure rounds and its X/Y flux, donor-budget and gather stages in one pass.
Copies and compact readbacks remain outside those passes.

The [pressure solve encoder](../../../engine/crates/sim-gpu/src/pressure/solve.rs)
and [transport encoder](../../../engine/crates/sim-gpu/src/transport/encoding.rs)
retain their existing owners. Supporting modules separate setup, buffers,
bindings and readback. Native fixtures move into their owners' `tests/` modules.
Their assertions and hardware-ignore attributes remain unchanged. All changed
Rust files have at most 326 lines.

### Fixed browser workload and measured result

The baseline uses PR16 source `47b6042`; its engine and web trees match merged
main `494b7a0`. The batched run uses `codex/gpu-pass-batching` over that main
revision, with the scoped source/test changes. Their SHA-256 fingerprint is
`791fa3f9e61bf3ffe3492d142af618287f0d13c30dd6fecc9c77c638783a4316`.
The ignored `artifacts/xer-63/batching-profile/source-state.json` records sorted
repository-relative paths with path/NUL/bytes/NUL hashing.

Each fresh 480 x 270 scene paints Water radius 4 at `(240,100)` and completes
60 outer ticks, or one accepted model second. The fixture checks the actual
selected nonfallback adapter in each scene. Both revisions use Headless Chrome
154 with BrowserWebGpu on the same Apple Metal adapter. Cases run serially,
without concurrent test jobs.

| Fixed workload case         | Baseline wall seconds | Batched wall seconds |
| --------------------------- | --------------------: | -------------------: |
| Uninstrumented before trace |                26.676 |               25.409 |
| Instrumented trace          |                26.512 |               24.247 |
| Uninstrumented after trace  |                26.862 |               24.074 |

The two uninstrumented controls average 26.769 seconds before and 24.741 seconds
after. This measured duration reduction is 7.6 percent, approximately 1.08 times
the prior speed. The batched workload advances about 0.0404 model seconds per
wall second. The immediate real-time target remains unmet. These samples do not
establish full-game FPS, a general performance distribution or M7 promotion.

Both traces retain 888 accepted substeps, 915 candidate attempts and 27 rejected
retries. Dispatch counts match exactly for each stage. Total compute passes fall
from 2,584,229 to 23,633. Pressure batches still encode 1,616,384 dispatches;
sealed candidate stages still encode 956,175 dispatches.

The batched trace records inclusive compact-map completion waits of 15.435
seconds following pressure batches and 6.669 seconds following sealed stages.
These include preceding GPU execution, transfer completion and callback delivery.
They are not exclusive shader timings or GPU percentages. Render timing covers
host submission. Diagnostic helpers and raw reports remain ignored under
`artifacts/xer-63/batching-profile/`; normal application code adds no telemetry.

### Verification and remaining gate

Independent static review approved the final pressure/transport source without
findings. It checked dispatch order, binding resources, publication boundaries,
all moved fixture assertions and the pinned wgpu dependency rules. The shader
sources are unchanged.

Full pinned `mise run ci` passed in 50.84 seconds: 459 TypeScript tests and 187
Rust tests. It omitted 44 explicitly ignored hardware fixtures. Formatting,
Clippy, types, builds, generated freshness and documentation checks passed.
Default browser smoke selected BrowserWebGpu and passed its executed checks.
Focused native pressure and transport qualification passed all 21 fixtures,
including CPU parity, conservation, nonfinite rejection, exhaustion and cache
preservation after a rejected probe.

The complete native GPU unit suite passed all 43 explicitly enabled fixtures.
This includes four 300-tick Water/Air brush cases, the maximum radius-16 brush,
coupled rollback, clean retry, cache ownership, density, shear and transport
parity. It completed in 674.41 seconds. These are stability and correctness
checks; their runtime does not establish an isolated performance comparison.
The separate native requested-cell probe fixture also passed.

Required BrowserWebGpu qualification passed 3,600 exact-rest ticks, 300
surface-perturbation ticks and 300 normal Water-brush ticks. Rest fields remained
unchanged. The normal brush completed 2,200 accepted substeps, 2,250 candidate
attempts and 50 retries. Its maximum sampled final residual was `4.999633e-6`
and divergence was `5.000368e-6`, below the unchanged final `1e-5` gates.
Maximum relative inventory drift was `5.232706099e-7`. Changed pool pixels at
ticks 50 and 300 confirmed rendered water response. These observations cover
the last accepted substep of each completed tick, not every internal solve.
The report is
`artifacts/validation/browser/gpu-batching-sustained-2026-10-06/result.json`.
Hardware qualification overlapped the native suite. Its wall time is not a
performance comparison; the fixed benchmark above ran without that contention.

Commands from the repository root:

```text
mise run ci
mise run test:browser artifacts/validation/browser/gpu-batching-sustained-2026-10-06 --require-gpu --sustained-gpu
```

Native hardware command from `engine/`:

```text
cargo test --locked --offline -p particle-sim-gpu --lib -- --ignored --test-threads=1 --nocapture
cargo test --locked --offline -p particle-sim-gpu --test probe -- --ignored --test-threads=1
```

The batching checkpoint retains the real-time performance gap. Reducing actual
pressure and transport work needs another bounded implementation and the same
before/after fixture. XER-64 retains the open real-time target. XER-63 owns the
separate pressure-stop defect. This evidence does not complete E09 or M7,
switch the default backend, or establish a production rollout.

### Subsequent priority decision and pause

After the batching checkpoint, the user selected real time as the primary
outcome and accepted modest reductions in calculation precision. The
[controlling performance decision](../../plans/fluid-gpu-redesign/plan.md#interactive-performance-priority-on-6-october-2026)
authorizes measured, bounded interactive approximations. The unchanged `1e-5`
gates above describe the executed batching checks, not an immutable precision
requirement for future interactive configurations.

The user then requested documentation and Linear updates, with implementation
to continue later. No lower-precision solver or transport change was made.
The next resumed checkpoint compares cheaper pressure and closure settings
against this fixed workload and records speed, visible behavior and error.

Current tracking is split by outcome: XER-64 owns this performance checkpoint,
PR #17 and the real-time precision decision. XER-63 retains the stability
defect and its dated evidence. XER-38 owns the later full-sandbox validation.
Prior XER-63 comments retain the original performance records with links to
the new owner. No performance implementation resumed during this tracking split.
