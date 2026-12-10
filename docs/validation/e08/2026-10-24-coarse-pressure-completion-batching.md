# E08 record: coarse-pressure completion batching

This record supports 16 coarse-pressure iterations per completion batch in
browser WASM, with native builds at eight. The median paired duration reduction
was 11.9836% with identical complete fields. The comparison starts from clean
main `571429438413c2c9ca98244d9738b195e19a67f0` with uncommitted variant
changes, identified by the frozen WASM hashes. The delivered working-tree patch
SHA-256 is `99c86a18ad0c7515a5bbf944cbfbc8b6d44b484982ec151923411f54521490e1`.
The scope is Windows 11 build 26200 with an RTX 5070 Ti, NVIDIA driver 610.88,
HeadlessChrome 155 and Bun 1.4.3, three native GPU regressions, a required
sustained browser check and full CI. It does not establish real time or
displayed FPS.

## Coarse-pressure completion batching on 24 October 2026

XER-97 retains 16 coarse-pressure iterations per completion batch for browser
WASM. Native builds retain eight. This compile-time policy needs no runtime
selector or exported API. The browser choice is faster than eight and 32 in
each of three matched rounds. It does not establish real time or displayed FPS.

### Source, environment and frozen protocol

The comparison starts from clean main
`571429438413c2c9ca98244d9738b195e19a67f0`. Each variant has uncommitted
solver and benchmark-metadata changes. Revision alone does not identify it.
Ignored `artifacts/xer-97/variants/batch8/`, `batch16/` and `batch32/` preserve
`solve.rs`, `gpu-browser.ts`, generated WASM and manifests with all three hashes.
The analyzer verifies those source snapshots and WASM against their manifests.

| Coarse batch | Frozen WASM SHA-256                                                |
| ------------ | ------------------------------------------------------------------ |
| 8            | `be187eeac4e3c80704d3080a3cecf9fa43ab70a0915a71c5dac57e8b3c98bc35` |
| 16           | `9f0a6c78fa72a1886997ad90b103e6cf4b8e7cc1e0124b547e427d82add97f63` |
| 32           | `970a81a49a1727f3642e7554c058708df669cb4c34a4ebbecb1314d14f161e9d` |

The host is Windows 11, build 26200, with an RTX 5070 Ti and NVIDIA driver
610.88. Host identity comes from the supplied workstation setup. Chrome reports
`HeadlessChrome/155.0.0.0`; Bun is 1.4.3. WebGPU selects NVIDIA/Blackwell with
`isFallbackAdapter: false` and backend `BrowserWebGpu`. Browser adapter fields
do not independently identify the exact GPU model or driver version.
These fresh Windows measurements are not comparisons against the historical
Linux results or their field hashes.

The protocol in `artifacts/xer-97/protocol.json` freezes:

1. Three sequential rotations: `8,16,32`, then `16,32,8`, then `32,8,16`.
2. The `brush` fixture, 60 measured ticks, 10 warmup ticks and one repeat.
3. Uninstrumented baseline mode without activity, profile or browser tracing.
   Each launch also records one separately timed requestAnimationFrame pacing run.
4. Unchanged arithmetic, convergence guards, pressure cap 512, pressure gates
   `1e-5`, timestep, CFL/volume gates, transport rounds and atomic publication.
5. A retention gate requiring every paired throughput duration to improve,
   median paired reduction of at least 5%, exact complete fields and progress,
   and fully reconciled simulation transfers.

Only the coarse completion schedule changes. Converged PCG solution/search
updates and coarse cycles remain guarded. Trailing encoded slots cannot add
effective iterations after convergence. No tolerance is widened to accept
different fields. Builds and checks do not overlap timed measurements.

### Throughput and separate pacing observations

Every measured run completes 60 outer ticks and
`1.0000000000000013` accepted model seconds. Durations below exclude warmup,
paint, checkpoint capture and checkpoint transfer. They include the final
queue probe. Each row pairs a candidate with the eight-iteration control in
the same round, not with the nearest run from another platform.

| Round | Batch 8 wall s | Batch 16 wall s | Batch 16 reduction | Batch 32 wall s | Batch 32 reduction |
| ----- | -------------- | --------------- | ------------------ | --------------- | ------------------ |
| 1     | 22.3670        | 19.8630         | 11.1951%           | 20.0450         | 10.3814%           |
| 2     | 22.7594        | 19.7637         | 13.1625%           | 20.8552         | 8.3667%            |
| 3     | 22.2454        | 19.5796         | 11.9836%           | 20.7783         | 6.5951%            |

Paired reduction is `1 - candidateWallSeconds / controlWallSeconds`.
The median is 11.9836% for batch 16 and 8.3667% for batch 32.
Both meet the frozen gate. Batch 16 is the retained browser schedule because
it is faster than 32 in all three rounds. Fewer pressure maps alone do not
determine wall time. The retained measurements advance about 0.0503 to 0.0511
model seconds per wall second, far below real time.

| Round | Batch 8 pacing wall s | Batch 16 pacing wall s | Batch 32 pacing wall s |
| ----- | --------------------- | ---------------------- | ---------------------- |
| 1     | 23.3454               | 19.9093                | 19.9368                |
| 2     | 23.6281               | 19.7292                | 19.7323                |
| 3     | 22.0625               | 20.0671                | 20.4589                |

Pacing results have separate exact field/progress/transfer checks. They do not
enter the throughput retention gate. Each measured run submits 132 renders.
The retained pacing runs report 6.58 to 6.69 render submissions per second,
which are presentation proxies, not measured displayed FPS or input latency.
Three interleaved rounds qualify this bounded fixture and machine only.

### Complete fields, accepted progress and transfer reconciliation

The analyzer compares complete PFCP field payloads byte for byte before any
numeric difference calculation. It reads the five declared field lengths from
the format owned by `engine/crates/sim-gpu/src/checkpoint.rs` and checks committed
stamps with `web/benchmarks/gpu-checkpoint.ts`. It also checks the declared
lengths and generation against the reported stamp.

All nine baseline launches, their separate pacing runs and all three accounting
profiles have identical complete before and after fields:

- Before SHA-256:
  `b1fcc12f98efc9d40671a805de7d6d40b043d5cae19694f72c8ce46c4cfee8b7`.
- After SHA-256:
  `6c56e0a6fea501a92e3c08044af64b1aecb627cfa20c3b3422d2b349eb1713aa`.

Thus every field has zero bit differences and zero absolute/relative numeric
differences. The fields cover mass, passive markers, derived density and both
face-velocity arrays. Complete-checkpoint and individual-field hashes remain in
`artifacts/xer-97/analysis.json`. Whole-checkpoint hashes also include reset stamps
and need not match across throughput and pacing epochs.

All runs accept 861 substeps in 861 attempts, with no refinement retries,
zero rejected readback bytes and a state-revision increase of 861. Accepted time,
completed ticks and render submission counts match exactly. No new physical state
owner, normal-frame field readback or rejection path is introduced.

| Batch | Initialization maps | PCG batch maps | Final-gate maps | Total pressure maps | Pressure bytes | Accepted readback bytes |
| ----- | ------------------- | -------------- | --------------- | ------------------- | -------------- | ----------------------- |
| 8     | 861                 | 2,426          | 861             | 4,148               | 132,736        | 156,844                 |
| 16    | 861                 | 1,438          | 861             | 3,160               | 101,120        | 125,228                 |
| 32    | 861                 | 863            | 861             | 2,585               | 82,720         | 106,828                 |

Public accepted readback accounting includes pressure completion records.
Each accepted substep also reads an 8-byte CFL result and a 20-byte stage status.
Thus every row reconciles as `28 * 861 + 32 * pressureMaps`.
Batch 16 removes 988 pressure maps and exactly 31,616 accepted readback bytes.
The non-pressure contribution stays 24,108 bytes. Each run separately records
the same 16-byte final queue probe and 7,263,600 explicit checkpoint bytes.

Three separate profile-mode captures corroborate these counts with complete
pressure journals and zero dropped events. Their candidate outcomes, complete
fields, accepted progress and public transfer totals match the corresponding
baseline runs. Rejected transfers reconcile as
`20 * rejectedCandidates + 32 * rejectedPressureMaps`, which is zero here.
Additional diagnostic staging is separate from public simulation accounting.
Profile durations do not support the performance claim.

### Reproduction, checks and delivery boundary

Raw baseline directories are
`artifacts/validation/gpu-activity/xer-97-round<1|2|3>-batch<8|16|32>-2026-10-24/`.
`artifacts/xer-97/run-order.json` records their actual execution order.
Separate journal captures use
`artifacts/validation/gpu-activity/xer-97-profile-batch<8|16|32>-2026-10-24/`.
The frozen protocol, run order, variant manifests and each runner's
`protocol.json` preserve launch parameters, WASM identity and source provenance.

The baseline runner uses the following arguments after installing each frozen
WASM variant. Set `CHROME_BIN` to
`C:/Program Files/Google/Chrome/Application/chrome.exe`. Use a new output
directory when repeating a run:

```text
mise exec -- bun web/scripts/run-gpu-activity.ts <new-evidence-directory> --mode baseline --fixture brush --ticks 60 --warmup-ticks 10 --repeats 1
```

The separate accounting captures change mode to `profile` and add
`--sample-every 64`. A throwaway Bun analyzer completed with exit code zero
through `mise exec -- bun`. It checked source/WASM manifests, full PFCP payload
bytes and per-field hashes, exact progress, complete journals and reconciled
accepted/rejected transfers before applying the frozen paired-duration gate.
`artifacts/xer-97/analysis.json` retains its complete output. Temporary launch and
analysis scripts are removed after capture, not introduced as maintained tools.

Its output reports a stable control, complete transfer evidence and eligible
schedules 16 and 32. The final retained WASM build is byte-identical to frozen
batch 16, as recorded in `artifacts/xer-97/final-wasm.json`. Native batching stays
eight because these timings qualify the browser only.

Three explicit native GPU regressions pass on the final source. Run from
`engine/`, each command executes one test with zero failures:

```sh
cargo test --locked -p particle-sim-gpu pressure_rejection_preserves_committed_bytes_and_retry_matches_clean_run -- --ignored --test-threads=1
cargo test --locked -p particle-sim-gpu partial_aggregates_keep_symmetry_positive_work_and_cross_wall_isolation -- --ignored --test-threads=1
cargo test --locked -p particle-sim-gpu pressure_journal_matches_candidate_results_without_extra_readback_or_state_changes -- --ignored --test-threads=1
```

These cover atomic rejection/retry equivalence, coarse-operator symmetry,
positive work and wall isolation, and journal/state/readback equivalence.
They exercise the retained native batch-eight policy, not a native batch-16
performance claim.

The required sustained browser GPU check passes with the retained WASM:

```text
mise run test:browser artifacts/validation/browser/xer-97-sustained-2026-10-24 --require-gpu --sustained-gpu
```

It uses the same `CHROME_BIN` setting and reports `BrowserWebGpu: pass`.
The run completes 3,600 hydrostatic-rest ticks with zero inventory drift and
zero face velocity at the checked captures. A 300-tick surface perturbation
has maximum relative inventory drift `2.6155262e-7`. A separate 300-tick normal
Water-brush fixture accepts 2,165 candidates without retries or rejected bytes,
with maximum drift `9.8712503e-7`. Its observed pressure maxima stay below
`1e-5`, and canvas captures show the brush and original pool responding.
Rest throughput does not qualify moving-water real time.

The raw report is under the command's output directory. The command log is
`artifacts/xer-97/sustained-browser.log`.

The first full-CI attempt fails at `docs:check`, before other jobs execute.
Three preserved audit files in the local checkout contain CRLF bytes that
differ from canonical HEAD: `audit-fire.cjs`, `run-review.py` and the fluid/GPU
plan's `audit.cjs`. Removing only the 94, 69 and 437 extra CR bytes reproduces
the corresponding HEAD hashes exactly. Their canonical HEAD content already
matches the preserved manifests. The operation that introduced those local
line endings is not established.

After backups, the local copies are restored byte for byte from HEAD. Verified
lengths and hashes match the existing expectations. No historical content,
archive, manifest, validator or integrity baseline is changed to obtain a pass.
`artifacts/xer-97/ci-first.log`, `integrity-diagnosis.json` and
`integrity-restoration.json` preserve the failure and repair evidence.

The second full-CI attempt passes documentation integrity and handbook checks,
then fails Biome formatting on three pre-existing CRLF copies:
`reporting-sdk-worker.mjs`, `App.svelte` and `button.svelte`.
The prior line-ending policy omitted `.mjs` and `.svelte`. After backups, these
three copies are also restored to exact HEAD bytes. The permanent induced fix
adds only `*.mjs text eol=lf` and `*.svelte text eol=lf` to `.gitattributes`.
No JavaScript/Svelte content or semantics change. `artifacts/xer-97/ci-second.log`
and `frontend-newline-restoration.json` preserve the failure and repair proof.

The final full-CI command passes with exit code zero in 181.86 seconds:

```sh
env CHROME_BIN='C:/Program Files/Google/Chrome/Application/chrome.exe' mise run --jobs 1 ci
```

`artifacts/xer-97/ci-final.log` records 528 passing browser-code tests with no
failures, Biome, Rust formatting/Clippy/workspace tests, type checks and builds,
WASM/catalogue freshness, browser GPU availability and reporting smoke, plus
documentation integrity and handbook checks. The handbook suite runs 13 tests
with one expected skip for unavailable Windows file-symlink permission.
The default Rust suite does not replace the three explicitly executed GPU
regressions recorded above.

After full CI, the final WASM still matches measured batch 16 byte for byte.
`artifacts/xer-97/final-wasm.json` records `verifiedAfterFullCI: true` and the
same SHA-256. The local implementation and required local checks are complete.

The initial delivery attempt failed because the guard blocked `git switch`
in the shared checkout. That failure did not prohibit feature-branch creation.
With the guard still enabled, `git worktree add` created the separate worktree
`E:/Projects/particle-foundry-xer-97` and branch
`perf/xer-97-pressure-completion-batches` from
`571429438413c2c9ca98244d9738b195e19a67f0`.
The shared `E:/Projects/particle-foundry` checkout remains on `main`,
with its existing edits unchanged.

The verified `final-working-tree.patch` was applied in the isolated worktree.
Its SHA-256 is
`99c86a18ad0c7515a5bbf944cbfbc8b6d44b484982ec151923411f54521490e1`.
This resolves the checkout-isolation blocker without disabling or bypassing
the guard. Full CI also passes in the isolated worktree, including 528
browser-code tests. Its freshly generated WASM is byte-identical to measured
batch 16. `artifacts/xer-97/isolated-ci-final.log` and
`isolated-validation.json` record that delivery verification.
[XER-97](https://linear.app/xerrion/issue/XER-97) records live PR and review
status. These checks do not authorize a merge or deployment.

XER-96 is the next unselected measurement task for displayed frames and
interaction. XER-98's final qualification remains blocked. Neither task is
started by this comparison.
XER-64's real-time target remains unmet. This experiment does not change the
TypeScript default or establish full-sandbox readiness.
