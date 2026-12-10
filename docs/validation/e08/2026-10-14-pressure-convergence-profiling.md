# E08 record: pressure convergence and completion profiling

This record supports the XER-80 pressure journal and profiling tools. The
measured journal shows convergence in 7 to 34 iterations and supports a bounded
comparison of coarse completion batches. Disabled diagnostics leave complete
fields unchanged. The implementation is Git revision `9ee8ece` plus the
uncommitted changes in `final-code-snapshot/manifest.json`, with candidate WASM
SHA-256 `dae181b203b7d53ef7311346f5e356931681059973685fc7b2f28efd0f0f3200`. The
integration for PR #31 merges main `a8d9cc256e4f7cd7e5e2a94b4575a0ba8a81429a`
into profiling head `d8c533f17477cdfd91de33c579afd944bc553030`. The scope is the
RTX 5070 Ti with NVIDIA `615.78.08` and Chromium 154.0.8037.97, full
`mise run ci`, one explicit native journal regression and a required sustained
browser run.

## Pressure convergence and completion profiling on 14 October 2026

**Selected item:** [XER-80](https://linear.app/xerrion/issue/XER-80/profile-pressure-convergence-and-gpu-completion-timing),
a sub-issue of XER-64 under P1/M3/E08. The user selected profiling after the
fresh RTX baseline and requested separate sub-issues for completed and remaining
work. XER-64's description now contains the task and acceptance checks only;
historical progress is preserved in comments. The
[work split](../../remaining-work.md#xer-64-work-split-on-14-october-2026)
records the issue ownership. This item introduces diagnostic tooling and a
measured next-step recommendation. It does not change the solver or implement
the next optimization.

### Diagnostic contract and capture

The scene owns an optional bounded
[pressure journal](../../../engine/crates/sim-gpu/src/pressure/journal.rs).
Diagnostics are disabled by default and make no clock reads in that state.
Enable accepts a capacity from 1 through 65,536. Records retain the prefix and
count subsequent dropped events. Candidate records identify epoch, outer tick,
candidate, attempt, committed-state revision, accepted time before the candidate
and encoded timestep. Each initialization, PCG batch and final-gate record copies
the existing eight status words with map-start and map-complete times. Word 3
contains the residual bits, word 4 the divergence bits, word 5 the completed
iteration count, word 6 the convergence flag and word 7 the invalid flag. Decode
floating values as little-endian f32 bits; raw u32 storage preserves nonfinite
status values without invalid JSON.

Candidate outcomes distinguish acceptance, numerical rejection and terminal failure.
A successful pressure final gate alone does not mean that the candidate was
published. The pressure journal adds no submissions, maps or shader dispatches.
The browser adapter requires idle enable, drain and disable operations. Drain
before disable, which clears the record; reset clears the configuration as well.

The existing API-cost profiler now retains ordered host submit, map and advance
spans and sampled shader timestamp pairs, each with advance context. Host slots
are reserved when operations start, so asynchronous completion does not reorder
the prefix. Failed runs export available pressure and host records, retain the
original run error and report any secondary export error. Timestamp collection
on that failure path has a five-second limit. Partial results cannot pass a
completed-run acceptance check.

Timestamp sampling adds query resolves and staging copies to sampled command
buffers. It maps the diagnostic samples after the timer. The final run collects
219 timestamp batches containing 302 pass pairs, or 4,832 additional diagnostic
readback bytes. These bytes are separate from the unchanged simulation readback
accounting. Diagnostic allocation and command overhead remain inside the run's
wall duration even where the profiler excludes its own storage from engine API
counts.

Profile mode uses capacity 8,192 for each host, shader and pressure track. It
exports `result.json` and `profile-trace.json`. The latter uses separate host and
shader origins and can be loaded in Chrome or Perfetto. Host and browser pressure
times share `performance.now`. GPU timestamps remain in a separate clock domain;
their apparent horizontal difference from host events is not queue delay.
Native journal timing uses a separate `Instant` domain.

Optional `--browser-trace` records the newly launched isolated Chromium through
CDP. It starts before navigation and includes initialization, warmup and the
measured work until completion or the duration limit. Categories cover DevTools
tasks, frames, user timing, V8, GPU and Dawn. The recording retains a 32 MiB prefix
and allows at most 128 MiB of JSON output. Its duration option accepts 1 through
300 seconds. Capture metadata reports loss and stopping reason. Browser tracing
adds overhead even in baseline mode; that combination is marked diagnostic.
The capture cannot attach to an existing user browsing session.

The RTX launch environment is unchanged from the
[qualification above](2026-10-14-rtx-qualification-after-reboot.md#rtx-qualification-and-baseline-after-reboot-on-14-october-2026):
Chromium 154.0.8037.97, NVIDIA 615.78.08, RTX 5070 Ti and the NVIDIA-only Vulkan
loader with the ignored `chromium-rtx` wrapper. Browser adapter selection reports
NVIDIA/Blackwell and `isFallbackAdapter: false`. Workloads run sequentially without
concurrent builds or other validation workloads.

```sh
export PATH="/home/xerrion/.cargo/bin:$PATH"
export CHROME_BIN="$PWD/artifacts/xer-64/rtx-baseline-after-reboot-2026-10-14/chromium-rtx"
export VK_DRIVER_FILES=/usr/share/vulkan/icd.d/nvidia_icd.json
mise run bench:gpu-activity artifacts/validation/gpu-activity/<new-profile-run> \
  --mode profile --fixture brush --ticks 60 --warmup-ticks 10 --sample-every 64 \
  --browser-trace --browser-trace-seconds 120
```

The control WASM and glue are frozen under
`artifacts/xer-64/pressure-timeline-2026-10-14/reference-wasm/`. Their runtime
matches the completed fresh baseline. Direct
`mise exec -- bun web/scripts/run-gpu-activity.ts` runs avoid rebuilding that
frozen control. Restore the candidate glue and WASM before candidate validation.
Each run writes its exact WASM hash and options in `protocol.json`. The ignored
candidate WASM has SHA-256
`dae181b203b7d53ef7311346f5e356931681059973685fc7b2f28efd0f0f3200`.
The control retains the baseline's `d0b3c71a...` hash recorded above. The
`final-code-snapshot/manifest.json` and working-tree patch identify the uncommitted
implementation in addition to Git revision `9ee8ece`. Merged main `f47e2eb` has
the same tree as that starting revision. Isolated compiled sites preserve the
executed browser bundle and source map.

### Measurements and next bounded choice

The first enhanced profile in
`artifacts/validation/gpu-activity/rtx-pressure-timeline-2026-10-14/` completes
one model second in 20.1061 wall seconds with diagnostic hooks and CDP tracing.
The prior profiler-only control takes 21.4125 seconds. These single diagnostic
durations do not establish a speedup. Uninstrumented repeated control/candidate
overhead measurements use the same host harness, fixture, reset, warmup and
untimed checkpoints:

| Timing series                          | Three wall durations, seconds | Mean    | Range/median |
| -------------------------------------- | ----------------------------- | ------- | ------------ |
| Frozen control throughput              | 19.1767, 19.1395, 19.3232     | 19.2131 | 0.9579%      |
| Candidate, diagnostics off, throughput | 19.0470, 19.0101, 19.2763     | 19.1111 | 1.3976%      |
| Frozen control pacing                  | 19.3132, 19.5229, 19.7787     | 19.5383 | 2.3844%      |
| Candidate, diagnostics off, pacing     | 19.1491, 19.4173, 19.4740     | 19.3468 | 1.6733%      |

The off-state throughput mean differs by -0.5309%, within these series' spread.
No default-state timing regression or improvement is established. Each of the
six matched runs has identical complete before and after field payloads, plus
identical accepted-time, substep, retry and transfer accounting. The runs remain
sequential series rather than interleaved
samples, so drift is not excluded.

The final repaired profiler-only run in
`artifacts/validation/gpu-activity/rtx-pressure-timeline-final-2026-10-14/`
takes 20.1462 seconds, 5.4160% above the candidate's uninstrumented throughput
mean. All 219 timestamp batches are collected, with no pending batches or
validation errors; its complete fields and accounting match. The CDP profile is
5.2062% above the same baseline mean. These are single diagnostic overhead
observations. Their difference does not isolate CDP cost, and neither diagnostic
duration is used for the real-time performance target. Control and candidate
baseline evidence is under `rtx-profile-control-baseline-2026-10-14/` and
`rtx-profile-candidate-baseline-2026-10-14/` in the same GPU-activity directory.

The complete pressure journal contains 5,850 events with no drops: 854 candidate
beginnings, 4,142 pressure maps and 854 accepted outcomes. Its maps contain 854
initializations, 2,434 PCG batches and 854 final gates. Every candidate converges
in 7 to 34 iterations, averaging 19.3735; all final residual and divergence gates
pass. The batches encode 19,472 iteration slots while the convergence counters
report 16,545 completed iterations. The other 2,927 slots are guarded after
convergence; they are not additional effective PCG iterations.

| Diagnostic measurement                   | First enhanced run                                   |
| ---------------------------------------- | ---------------------------------------------------- |
| Inclusive pressure-map duration          | 12.0504 seconds for 4,142 maps                       |
| Pressure initialization map intervals    | 2.5494 seconds total, 2.9852 ms mean                 |
| PCG batch map intervals                  | 7.4852 seconds total, 3.0753 ms mean                 |
| Final-gate map intervals                 | 2.0671 seconds total, 2.4205 ms mean                 |
| Sampled PCG passes                       | 39 of 2,434, 1.1417 ms mean GPU duration             |
| Sampled transport passes                 | 14 of 854, 2.8758 ms mean GPU duration               |
| Engine command API calls                 | 2,213,791 dispatches, 6,837 submissions              |
| Instrumented command API call duration   | 0.8828 seconds summed across recorded API categories |
| Renderer-main occupied task wall time    | 2.2160 seconds in the measured window                |
| GPU-process-main occupied task wall time | 6.1388 seconds in the measured window                |

API times include diagnostic hook costs. Inclusive map intervals overlap shader
execution and browser/driver work. Sampled pass durations cannot be expanded into
an exclusive full-run GPU budget or subtracted from wall time to label a CPU
cost. Browser GPU-process tasks measure driver and host work, not GPU shader
execution. The browser task totals union `RunTask` intervals per thread; different
threads can overlap. Chrome user-timing markers map the host clock into the CDP
trace. The window uses the profile origin plus measured duration, with a
submillisecond timer-boundary approximation. It does not align shader timestamps.

The host prefix retains 8,192 events and reports 4,628 drops. Shader sampling
retains all 302 events. The complete pressure journal and the CDP trace cover the
run despite the custom host prefix ending after approximately 13 seconds. CDP
metadata reports 81,904,442 JSON bytes, no data loss and benchmark-complete stop
after 21.6123 seconds. Trace duration also includes setup and warmup.

The evidence supports a bounded comparison of coarse-pressure completion batches,
starting with the current eight iterations versus 16 and 32. On the observed
convergence counts, those schedules would use 2,434, 1,442 and 857 PCG completion
maps, while encoding 19,472, 23,072 and 27,424 iteration slots. These are static
predictions, not measured alternative schedules. Fewer waits trade against more
guarded dispatches and browser encoding work. Keep arithmetic, gates, timestep,
transport rounds and atomic rejection fixed; compare repeated duration and
complete fields before retaining a schedule. XER-97 owns that future experiment
and remains in Backlog. No implementation is activated by this recommendation.

### Numerical and verification boundary

Complete before/after payloads match the frozen profiler control byte for byte.
The final hash remains
`7bc723476c42f6860b66194f5997c3290ca901aabfc6e465578619c20b9de956`.
Both runs accept 854 substeps in 854 attempts, with no retries, 156,456 compact
accepted readback bytes and zero rejected bytes. The final 16-byte queue probe
and two full checkpoint payloads remain separate accounting categories.

The explicit native GPU regression
`pressure_journal_matches_candidate_results_without_extra_readback_or_state_changes`
passes. It compares clean and recorded fields, progress and accounting through
acceptance and numerical retry, then checks terminal failures before and during
pressure without state publication. Focused journal, host timeline, browser-trace
and failed-run export regressions pass. Independent review found the failed-run
export defect described above; its repair and regression pass follow-up review.
`mise run ci` passes on the recorded working tree. It includes 505 browser-code
tests, workspace Rust tests, format/lint/type checks, WASM/catalogue freshness,
builds, browser/WASM lifecycle and reporting checks, and documentation checks.
Its local browser smoke also reports `BrowserWebGpu: pass`. Default Rust checks
omit the ignored hardware fixtures; only the new journal fixture was executed
explicitly for this item. Logs remain in the ignored task directory.

The separate command
`mise run test:browser artifacts/validation/browser/rtx-profiling-sustained-2026-10-14 --require-gpu --sustained-gpu`
passes with the candidate WASM and NVIDIA-only launch environment. It checks
journal capacity, busy/disposed guards, drain/reset behavior and accounting
alongside existing scene advances. It also completes 3,600 exact-rest ticks with
zero inventory drift and face velocity, 300 surface-perturbation ticks with
maximum relative drift `3.7491020e-7`, and 300 normal Water-brush ticks with 2,191
accepted candidates, no retries and maximum drift `9.4488852e-7`. Rest pacing does
not qualify moving-water real time. Visible-response checks, reset, stale work,
rejection isolation and bounded continuation pass; page pause/resume buttons are
outside this harness's scope.

Final `mise run docs:render` and `mise run docs:check` regenerate and validate the
owning plan and documentation. Delivery proceeds on `codex/xer-80-gpu-profiling`
for review; its commit, PR and hosted CI are recorded in XER-80 comments.
The tools are not merged or deployed by these local checks. Real time, displayed
FPS, active interaction latency, full sandbox coverage and public deployment
remain unqualified by this profiler.

### Profiling integration with main on 14 October 2026

[PR #31](https://github.com/Xerrion/particle-foundry/pull/31) conflicted with the
merged Wood/Oil correction from [PR #32](https://github.com/Xerrion/particle-foundry/pull/32).
The integration merges main `a8d9cc256e4f7cd7e5e2a94b4575a0ba8a81429a`
into profiling head `d8c533f17477cdfd91de33c579afd944bc553030`. Conflict
resolution reconciles `docs/STATUS.md` and `docs/remaining-work.md`, retaining
the profiling evidence, XER-64's sub-issue ownership, merged XER-99 behavior
and planned Rust/GPU fire acceptance. The GPU HTML is regenerated from the
auto-merged canonical Markdown; it retains both the profiling instructions
and the playable-tempo requirement.

Profiling runtime, benchmark, bridge and diagnostic-test files remain identical
to `d8c533f`. Legacy runtime, catalogue and fire tests remain identical to
merged main `a8d9cc2`. No solver, transport or combustion policy is changed by
the conflict resolution.

Complete local `mise run ci` passes on that integrated working tree, including
527 TypeScript tests with zero failures, Rust workspace tests, format, Clippy,
lint/type checks, builds, reporting, WASM/catalogue freshness and documentation.
Browser smoke reports `gpu.status: pass`. The exact environment is:

```sh
env PATH=/home/xerrion/.cargo/bin:$PATH \
  CHROME_BIN=/home/xerrion/Projects/particle-foundry/artifacts/xer-64/rtx-baseline-after-reboot-2026-10-14/chromium-rtx \
  VK_DRIVER_FILES=/usr/share/vulkan/icd.d/nvidia_icd.json \
  mise run ci
```

The log is in ignored `artifacts/pr-31-integration-2026-10-14/ci.log`.
Final documentation-only evidence text passes a separate `mise run docs:check`.
The earlier sustained RTX and explicit native journal results keep their original
revision and artifact provenance; they were not rerun for this documentation
conflict resolution. This fresh smoke check does not replace sustained hardware
qualification or establish a new performance result. XER-80 comments record
the pushed integration revision and hosted checks. PR #31 is open for review and
unmerged; XER-99's legacy correction remains merged independently.
