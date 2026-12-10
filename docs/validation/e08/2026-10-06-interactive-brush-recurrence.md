# E08 record: interactive brush recurrence

This record supports the pressure starting-guess and accepted-pressure cache
correction for a normal floating Water brush that failed on merged main
`848b2150dd5679dd405efe537962953e9c2e3de1`. The evidence uses branch
`codex/gpu-interactive-pressure` with signed revision
`b840be9b38e96cf7f339af6126d7315e32f7fa81` in PR #16. The scope is native Metal
fixtures, required `BrowserWebGpu` runs on Chrome 154, full sequential CI,
hosted CI run 37430787727 and a UI smoke check of the PR 16 preview. At the time
of the record, merge and production promotion were pending user approval.

## Interactive brush recurrence on 6 October 2026

XER-63 was reopened after a normal brush interaction failed on merged main
`848b2150dd5679dd405efe537962953e9c2e3de1`. Production accepted 1,246 rest
ticks, then a paused Water brush with radius 4 at `(240, 100)`. The first
post-paint tick exhausted all five candidates. Its final duration was
`0.0010416666` s, true scaled residual `8.74667e-5`, and iteration count 512.
The printed zero divergence was an initialized status field. Correction and
the divergence gate had not executed.

A fresh native Metal scene reproduced the same first-step failure with
residual `8.797548e-5`. Its complete committed checkpoint and progress were
unchanged after rejection. The baseline log and checkpoint are under
`artifacts/xer-63/interactive-recurrence/`. Earlier rest and one-cell surface
qualification remain valid for their inputs. They did not cover this normal
floating brush. The earlier ordinary smoke painted a floating brush, then
reset without advancing it.

### Pressure starting guess and iteration coefficients

The previous hydrostatic guess integrated each column's actual face density.
A detached water drop therefore added a large pressure offset throughout the
air below it. The dynamic solve had to cancel that offset over long columns.
The actual Jacobi diagonal improved the residual only slightly. A bounded
trace still fell from `3.5427096` to `7.971431e-5` at the smallest candidate
duration through 512 iterations.

The revised guess integrates a shared light-fluid reference for each open
vertical row. A separate dispatch selects the minimum actual density among
open vertical faces. Column integration still resets at closed faces. The
row reference remains separate from the actual density-dependent operator.
Both true residual and vertical correction use the same reference-to-actual
face-density ratio. A uniform hydrostatic row has an exact ratio of one,
which retains the gravity cancellation needed for exact rest.

The density-scaled diagonal approximation remains unchanged. The exact
Jacobi experiment regressed the frozen full-size smooth predictor at its
existing 1,024 iteration cap and was removed. A resident GPU cache retains
the dynamic pressure from accepted substeps.
Initialization measures a fresh true residual against current fields and
that starting guess. Residual, search, norms and status are initialized anew.
The cache is promoted in the coupled commit encoder after all rejection
hooks. Rejected candidates preserve it. Reset constructs a new owner, and
zero-iteration probes clear only the working guess.

The default 512 cap, five candidate attempts, both final `1e-5` gates, CFL,
viscosity, gravity and accepted-time accounting remain unchanged. The pressure
guess supplies no physical wave source. Startup and reset remain exact rest.

### Interactive verification

An intermediate native default Water brush probe completed 300 ticks and 2,168 accepted
substeps. Its final residual was `4.985319720e-6` and corrected divergence
`4.983192866e-6`. Sampled phase and marker inventories met their `1e-5`
relative conservation limit, with measurable velocity and phase movement.
This run took 216.19 wall seconds, including native checkpoint readbacks at
each accepted substep. It is validation timing, not an interactive FPS claim.
The log is `artifacts/xer-63/interactive-recurrence/native-accepted-warm.log`.
It predates removal of the exact-diagonal experiment and the final matched
gravity cancellation correction, so it is diagnostic evidence only.

The first required browser run detected a tiny nonzero resting velocity after
backend multiplication/subtraction fusion. The matched-density correction
now recognizes the exact stored gravity predictor before applying the dynamic
pressure gradient. Native 300-tick rest and the basic required BrowserWebGpu
fixture passed again with unchanged phase fields and exactly zero velocities.
The report is
`artifacts/validation/xer-63/browser-interactive-rest-final/result.json`.

The final required BrowserWebGpu run passed the retained 3,600 rest ticks,
300 one-cell surface-perturbation ticks and 300 ticks after the ordinary
floating brush. The latter used 2,200 accepted substeps and 50 detached
refinement retries. Maximum recorded residual and divergence were
`4.999633e-6` and `5.000368e-6`; the largest recorded iteration count was 451.
Maximum relative inventory drift was `5.232706099e-7`, below `1e-5`.

Actual PNG snapshots changed 936 and 876 pixels inside the original pool's
world rows 242 through 254 at ticks 50 and 300. The air and fixed floor are
excluded from this check. This establishes visible water response for the
fixture, not a minimum wave amplitude or every input. Its report is
`artifacts/validation/xer-63/browser-interactive-final3/result.json`.
The full run took 104.20 wall seconds on Chrome 154 with Bun 1.3.12.

All 37 ignored stage tests and the native probe passed, including the new
accepted-cache test, rejection/retry, stage faults, disconnected components,
zero-iteration hydrostatic rest, stale status and final headroom checks.
The log is `artifacts/xer-63/interactive-recurrence/native-stage-final2.log`.
Full sequential CI passed 459 TypeScript tests, default Rust checks and tests,
formatting, lint, builds, ordinary browser smoke and documentation checks.
Its log is `artifacts/xer-63/interactive-recurrence/ci-final.log`.
The final WASM and catalogue freshness checks also passed with pinned Bun;
their log is `artifacts/xer-63/interactive-recurrence/pinned-freshness-final.log`.

The final six native scene fixtures passed, each through 300 ticks. They retain
the original moving loop and exact-rest checks, and add Water radius 4 above
the pool, Water radius 4 at its surface, Air radius 4 inside the pool and
Water radius 16 above the pool. Together with the stage suite, all 43 ignored
native GPU unit fixtures and the native probe passed. The larger scene suite
took 1,336.94 wall seconds, including per-substep checkpoints. This is
validation timing, not a production performance result. Its log is
`artifacts/xer-63/interactive-recurrence/native-demo-final.log`.

[PR #16](https://github.com/Xerrion/particle-foundry/pull/16) contains signed
revision `b840be9b38e96cf7f339af6126d7315e32f7fa81`. GitHub verified its
signature and all six hosted CI jobs passed in
[run 37430787727](https://github.com/Xerrion/particle-foundry/actions/runs/37430787727).
SonarCloud's quality gate passed. Independent review found no correctness
or security defect. Its five fixture-only suggestions concern complexity,
three necessary sequential awaits and an equivalent membership check.

The native Coolify preview deployed that exact revision successfully and
served [the GPU page](https://sand-pr-16.xerrion.io/gpu.html) over HTTPS.
An in-app browser kept the scene at rest for 1,096 ticks, accepted a radius-4
canvas click at `(234, 96)` and continued for 2,703 more ticks. A second
radius-4 Water edit at `(240, 241)` then continued from tick 3,799 to 9,576,
with visible surface movement and no GPU-step error. This UI smoke remains
separate from the controlled checkpoint and inventory qualification.
Its screenshots are
`artifacts/xer-63/interactive-recurrence/preview16-surface-before.jpg` and
`artifacts/xer-63/interactive-recurrence/preview16-surface-after.jpg`.

The evidence uses branch `codex/gpu-interactive-pressure`, based on main
`848b2150dd5679dd405efe537962953e9c2e3de1`, with the scoped pressure, cache
and regression changes in `b840be9`. Merge and production promotion remain
pending user approval; XER-63 remains In Progress.
