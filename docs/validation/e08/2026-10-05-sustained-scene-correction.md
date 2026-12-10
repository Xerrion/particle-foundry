# E08 record: sustained scene correction

This record supports the XER-63 pressure, retry and transport correction that
let the unchanged 480 x 270 scene complete 300 outer ticks in a required-GPU
browser run. The implementation commit is `7c74fab` on branch
`codex/gpu-pressure-sustained`, based on `528279a`. The scope is Headless Chrome
154 with `BrowserWebGpu` on an Apple M5 Pro host with a redacted adapter
identity, the ignored native GPU fixtures and local `MISE_JOBS=1 mise run ci`.
It does not establish whole-sandbox FPS, performance promotion or stability
beyond 300 ticks.

## Sustained scene correction on 5 October 2026

[XER-63](https://linear.app/xerrion/issue/XER-63/fix-gpu-pressure-nonconvergence-during-sustained-browser-scene)
qualifies the unchanged 480 x 270 pool, carrier-air, wall and marker seed for
300 outer ticks in implementation commit `7c74fab` on branch
`codex/gpu-pressure-sustained`, based on `528279a`. These earlier local results
remain a dated record; the continued qualification below extends them.

The original browser scene rejected after tick 125 and 2.0833333 model seconds.
Its 512-iteration solve ended at true scaled residual `6.6534963e-6`, below the
final `1e-5` gate but above the internal `5e-6` stop margin. The reported zero
divergence preceded correction and was not a measured divergence result.
The ignored baseline report is
`artifacts/validation/xer-63/browser-before/result.json`.

The [pressure owner](../../../engine/crates/sim-gpu/src/pressure.rs) retains the
half-tolerance early stop and the default 512-iteration cap. At budget exhaustion,
a finite true residual inside the final gate permits correction and validation.
The component gauge, independent residual recomputation and measured corrected
divergence must still pass both unchanged `1e-5` gates before publication.
Zero-budget failure and invalid arithmetic still reject.

The [coupled owner](../../../engine/crates/sim-gpu/src/scene/coupled.rs) can halve a
numerically rejected candidate duration at most four times. Rejected candidates
leave committed fields, revision, generation and model time unchanged. Accepted
substeps retain their existing pause budget. Successful and paused replies count
attempts, retries and separate accepted/rejected completion readbacks.

The [transport owner](../../../engine/crates/sim-gpu/src/transport.rs) uses 128 fixed
local closure rounds. Disjoint pairs request half their residual difference,
with each shared correction bounded to `1e-5` cell widths per round. The
[CFL owner](../../../engine/crates/sim-gpu/src/cfl.rs) reserves the maximum four-face
closure adjustment below the unchanged hard `0.5` transport CFL gate. Closure
feedback uses the same absolute volume difference as final validation. Small
opposing amounts are combined before the inventory update; near exhaustion the
remaining inventory is resolved first. Both donor faces share one marker budget,
so exhausting a phase transfers its whole marker instead of leaving a rounded
orphan. The phase, marker and volume gates remain in force.

The required-GPU command was
`mise run test:browser artifacts/validation/xer-63/browser-final128 --require-gpu --sustained-gpu`.
The isolated Headless Chrome 154 run completed all 300 ticks, including 175 ticks
after the old failure boundary, and reached 4.999999999999988 model seconds.
It ran on an Apple M5 Pro host. The actual canvas adapter reported
`BrowserWebGpu`, but Chrome redacted its name and driver and returned vendor and
device zero. This establishes browser GPU execution without identifying the
adapter model.

For ticks 3 through 300, 543 accepted candidates advanced 4.9666667 model seconds
in 11.6066 wall seconds. No candidate retry was needed in this final run. Advance
latency was 45.1 ms at p50 and 65.6 ms at p95. Completion readbacks totaled
151,876 bytes, plus 248 bytes for the first two ticks. These counts exclude
command uploads, GPU-internal copies, rendering and the explicit full-state
capture. Pressure observations cover the last accepted substep of each completed
tick, not every internal substep. Their maximum residual was `7.592733e-6` and
maximum divergence was `7.6015426e-6`; after tick 125 their maxima were
`4.998515e-6` and `4.9975883e-6`. The largest recorded solve used 512 iterations.
Sample attempt counts describe the completing advance call. The report records
these sampling scopes explicitly.

The extended workload is materially more expensive than the historical 60-tick
sample. These timings describe this limited preview and one machine. They do
not establish whole-sandbox FPS, performance promotion or long-run stability
beyond 300 ticks. The default sandbox remains on the legacy backend.

The native command was
`cd engine && cargo test --locked -p particle-sim-gpu -- --ignored --test-threads=1 --nocapture`.
All 34 ignored GPU unit fixtures and the ignored native probe fixture passed.
The native Metal scene completed 300 ticks in 554 accepted substeps. Its
checkpoint comparisons retained both phase masses and markers throughout the
run. The suite also checks forced pressure rejection against committed bytes,
clean retry, exhausted refinement, accepted-substep pause limits, stage faults,
headroom, small-flow rounding and two-outlet marker exhaustion. The separate
smooth-pressure fixture uses its existing explicit 1024-iteration configuration;
it passed final residual `5.356604e-6` and divergence `5.3584035e-6`. This does
not change the scene's default 512-iteration budget. The ignored suite log is
`artifacts/xer-63/native-final128.log`.

Full local `MISE_JOBS=1 mise run ci` passed with Bun 1.3.12, Node 24.15.0, Python 3.14.7
and Rust 1.98.1. This includes 459 browser-code tests, the default Rust tests,
formatting, lint, type checks, builds, generated-asset checks, documentation
checks and the normal browser smoke. The separate required-GPU and ignored
hardware results above establish the sustained GPU evidence. The ignored CI
log is `artifacts/xer-63/ci-final-serial.log`.

A parallel full run passed in `artifacts/xer-63/ci-final3.log`. Two other parallel
attempts timed out in the existing all-stalled browser startup fixture. Its
helper and test are unchanged from the base revision; 40 isolated instrumented
cases passed on pinned Bun 1.3.12. The logs do not distinguish a stalled aborted
fetch from stalled server cleanup. The final sequential run executes the same
checks without suppressing the fixture. Parallel startup remains flaky and
requires a separate diagnostic; this correction does not claim to fix it.
