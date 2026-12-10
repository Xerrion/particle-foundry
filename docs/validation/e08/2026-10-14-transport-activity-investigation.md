# E08 record: transport activity investigation

This record supports the decision to stop exact inactive-region scheduling for
the current transport closure. The sampled interacting scenes change every
region that contains fluid. The investigation starts from PR #26 merge
`360d514d61d0ca7fbb44358b0a3feaaf8f1e4a1e` on branch
`codex/transport-activity-profiling`, with frozen WASM SHA-256
`da31eb15220bd7dc8f2f453a3fd2e3e026521931ad4c6161896c7c762d87e834`. It is
delivered in PR #27, merged at `4274ba5bd9c3804823eb33a316eb07684b8d447a`. The
scope is an Apple `metal-3` adapter with Chrome 155.0.8059.80, the required
real-browser GPU smoke and full pinned CI. Engine source is unchanged.

## Transport activity investigation on 14 October 2026

**Decision: stop exact inactive-region scheduling for the current transport
closure.** The sampled interacting scenes change every 16 x 16 region that
contains fluid, including carrier air. There is no eligible fluid region to
remove in those samples. This checkpoint adds measurement tools and evidence;
it retains the existing engine and numerical limits. It demonstrates no new
runtime speedup. Tolerance-based approximations need a separate error budget
and physical validation before they can become candidates.

### Source and measurement protocol

PR [#26](https://github.com/Xerrion/particle-foundry/pull/26) merged at
`360d514d61d0ca7fbb44358b0a3feaaf8f1e4a1e` on 14 October. All six
[post-merge CI jobs](https://github.com/Xerrion/particle-foundry/actions/runs/38582686189)
pass. This investigation starts from that revision on
`codex/transport-activity-profiling`. Engine and application source remain
unchanged. The frozen WASM SHA-256 is
`da31eb15220bd7dc8f2f453a3fd2e3e026521931ad4c6161896c7c762d87e834`.
Source snapshots, hashes, the initial protocol and later scope notes are in
`artifacts/xer-64/active-regions/`.

The isolated [browser harness](../../../web/benchmarks/gpu-activity.ts) uses
Chrome 155.0.8059.80 and the selected Apple `metal-3` adapter with
`isFallbackAdapter: false`. An initialization-only adapter hook records that
identity in every mode. Baseline runs install no timing instrumentation.
Independent review found and corrected the earlier description-based adapter
guard. The final `baseline-v2-*` reports supersede the preliminary timings.

All fixtures reset the 480 x 270 demo. Rest adds no paint. Brush adds Water
radius 4 at `(240,100)`. Dense adds 50 Water disks of radius 16, with x positions
24 through 456 and y positions 24 through 216, both at spacing 48 in row-major
order. All painting commits at zero model time. Rest and brush use ten warm-up
ticks, then three fresh 60-tick throughput runs and three fresh pacing runs.
Each pacing iteration awaits an animation callback, `advance(8)` and rendering.
Eight is a substep budget, not a tick count. Reset, paint and complete checkpoint
transfers are outside timing. A final same-queue probe is inside timing.

Before measurement, the screening allowance was the larger of 5% or the
three-run duration range divided by its median. A range above 10% required a
repeat. Rest and brush ranges are 2.99% and 2.18%, so both use the 5% allowance.
No scheduling candidate reached a timing comparison: activity screening already
rejected exact region sleeping in the normal interaction fixture.

### Activity and dependencies

The [observer](../../../web/benchmarks/gpu-activity/observer.ts) pins the exact
original pair shader, adds diagnostic storage separately from physical state
and retains all arithmetic and dispatch order. Each capture verifies that every
one of 258,450 interior faces was visited in all 256 rounds of each sampled
transport stage. It counts wall, closed-face, zero-delta and invalid returns,
writes, and changes to the stored f32 bit patterns. Shared faces mark both
endpoint regions. These counters cover the local residual pair stage only.

| Fixture and capture start tick        | Sampled stages | Changed regions | Changed non-wall face visits |
| ------------------------------------- | -------------- | --------------- | ---------------------------- |
| Rest at 0, 1, 10, 59                  | 2, 2, 2, 1     | 0 / 510         | 0%                           |
| Brush at 0                            | 2              | 0 / 510         | 0%                           |
| Brush at 1                            | 2              | 480 / 510       | 97.49%                       |
| Brush at 10                           | 2              | 480 / 510       | 94.37%                       |
| Brush at 59                           | 2              | 480 / 510       | 94.82%                       |
| Dense at 1, within the 10-tick screen | 2              | 480 / 510       | 91.34%                       |

The [demo geometry](../../../engine/crates/sim-gpu/src/scene/demo.rs) has a fixed
floor from row 255. The last 30 regions contain only that floor. Every other
region changes in every closure round of the interacting samples. Counts
aggregate two stages, including any rejected candidate. However, a 16 x 16
region can touch at most 544 interior faces per stage and round. Minimum
observed change counts per active region and round are 869, 885 and 887 in the
three later brush captures, and 728 in the dense capture. Each exceeds 544,
so both sampled stages must touch every fluid-containing region.

These are sampled windows, not a proof about every future scene. The first
brush capture is inactive, while the capture starting at the next tick is
active across the fluid domain. A region cannot remain asleep merely because
an earlier sample had no corrections. No captured region first activates in
a later closure round; the interacting captures are already broad in round
zero. The counters measure exact changes, including small roundoff changes.
They do not measure physical significance. Complete final-field identity does
not prove that intermediate validation or coupled work can be removed.

All completed activity and profile runs match their baseline's complete field
hashes before and after, accepted time, substeps, attempts, retries and compact
readback counts. Finite values, nonnegative quantities, volume and inventory
checks pass. The brush retains 880 accepted substeps, 888 attempts and eight
retries for one model second. Its final field hash is
`3472d84b4db2ef573cf966624805cab7a20e579773631f545ecf09adceeceec1`.

### Duration and sampled costs

| Measurement                                                        | Rest     | Normal Water brush |
| ------------------------------------------------------------------ | -------- | ------------------ |
| Mean wall seconds per accepted model second, three throughput runs | 0.4247   | 13.6638            |
| Mean render submissions per second, three pacing runs              | 60.66    | 9.50               |
| Mean per-run p95 render-submission interval                        | 18.07 ms | 145.87 ms          |
| Mean accepted model seconds per wall second during pacing          | 1.0110   | 0.07089            |

The brush remains about fourteen times slower than real time. Render-submission
cadence is far below 60 per second. These headless browser observations do not
qualify displayed FPS or physical input latency. Rest performance does not
qualify moving scenes. These are current baseline measurements, not a paired
optimization result against the earlier buffer-reuse checkpoint.

The separate 300-tick brush comparison completes five model seconds in 33.3552
wall seconds with continuous submission, and 32.9701 seconds under preview
pacing. Both runs retain 2,218 accepted substeps, 2,273 attempts and 55 retries.
Both reproduce the previously qualified complete-field hash
`fa49dc93a1df7b361c796a91ef38b48d6e2d8e2237499a3f4ab03c967d417c37`.
The report and full checkpoints are in `brush-300` beside the shorter reports.
These single long runs add equal-time coverage, not a repeated speedup claim.

The separate brush profile samples every 64th pass of each label. Fourteen of
888 transport passes average 4.288 ms. Forty of 2,541 pressure PCG batches
average 1.971 ms. Three of 134 render passes average 0.02185 ms; timestamps
include zero and quantized values, so small durations have limited precision.
These samples cannot be summed or extrapolated into an exclusive full-run
timing breakdown. They support keeping pressure and transport ahead of frustum
culling for this full-grid preview.

The same diagnostic records 2,306,474 dispatch calls and 7,085 submissions.
Wrapped API durations include 85.0 ms for bind-group creation, 218.2 ms for
bind-group setting and 184.3 ms for dispatch calls. Inclusive waits total
5.196 seconds for scene-stage status and 7.970 seconds for pressure completion.
Those waits overlap GPU execution and are not additional costs to add to GPU
times. The API measurements include hook overhead and do not cover all host
encoding work.

Activity-instrumented brush durations are 17.592 to 18.537 seconds, compared
with the uninstrumented median of 13.7618 seconds. The profile run takes
14.8961 seconds. This diagnostic overhead is excluded from performance claims
and is not a measurement of a production classifier. Because exact region
sleeping has no eligible fluid regions in the normal sampled workload, a
classifier, dependency propagation, region list and extra dispatches would add
work without removing those regions. No sparse prototype is retained.

### Dense coverage and decision limits

The supplemental dense screen completes ten ticks with 151 accepted substeps,
165 attempts and 14 retries. Its one throughput run takes 2.6268 seconds and
its one pacing run takes 2.5982 seconds for one sixth of a model second.
Activity and profile runs preserve its complete fields and accounting.
This is short coverage, not the frozen three-run 60-tick dense comparison.

The preliminary dense 60-tick series was stopped after the adapter review
correction. The corrected series completed one 60-tick checkpoint pair and was then
stopped manually during its second throughput run, after the normal brush
evidence had rejected exact region sleeping. No final timing report or complete
three-run/pacing series was produced. Preserve both partial directories and
their explicit stop records. Neither interruption establishes a simulation failure, a throughput
result or sustained dense-scene qualification. No numerical gate was changed.

The bounded result is to stop exact inactive-region scheduling for this solver.
Keep the complete coupled pressure solve, donor budgets, candidate
initialization, validation and atomic rejection. The next investigation should
use the measured pressure/transport work and accepted-substep counts. Any
approximation must declare its error limits and show a repeated gain before
retention. XER-64 remains In Progress. Real time, 60 displayed FPS, input latency,
other adapters and the complete sandbox remain unqualified.

Raw reports and complete checkpoints are under
`artifacts/validation/gpu-activity/`: `baseline-v2-rest`, `baseline-v2-brush`,
`activity-rest-{0,1,10,59}`, `activity-brush-{0,1,10,59}`, `profile-rest`,
`profile-brush`, `baseline-dense-10`, `activity-dense-1-of-10` and
`profile-dense-10`. The incomplete dense directories are `baseline-dense` and
`baseline-v2-dense`. `artifacts/xer-64/active-regions/` retains protocol, source
snapshots, the comparison helper, summary and handoff.

### Verification

The required real-browser GPU smoke passes with
`mise exec -- bun web/scripts/test-browser.ts artifacts/validation/browser/activity-tool-required-gpu --require-gpu`.
It covers WASM lifecycle, WebGPU ABI, numerical rejection isolation, canvas
rendering, reset, paint, probes, checkpoints and stale replies. The activity
and profiling modes also compile and execute on the identified Apple adapter.
Independent static review covers the complete new tool and shared checkpoint
extraction; its adapter finding is corrected and the final baseline rerun.
No engine source changes or new native GPU qualification are claimed. The
earlier 3,600-tick sustained fixture remains historical evidence for the same
frozen runtime binary.

Full pinned `mise run ci` passes with 489 TypeScript and 200 ordinary Rust tests,
formatting, lint, type checks, browser/reporting smoke, builds and generated-file
freshness. Its log is `artifacts/xer-64/active-regions/ci.log`. Documentation checks
pass again after the final evidence corrections. All added source files are
below 400 lines. The normal build excludes the diagnostic entrypoint. This
checkpoint is delivered in [PR #27](https://github.com/Xerrion/particle-foundry/pull/27),
merged on 14 October 2026 at `4274ba5bd9c3804823eb33a316eb07684b8d447a`.
Signed source commit is `f469d71abf5530f161283731c97658af9e4fb4d8`. All six hosted
CI jobs and SonarCloud passed on its final head `43a1d8e`. XER-64 and the
migration project's Linear description record the decision and measured limits.
