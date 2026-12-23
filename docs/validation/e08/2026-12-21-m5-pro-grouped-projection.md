# E08 record: M5 Pro grouped pressure projection

Reject this grouped stepping variant for [XER-64](https://linear.app/xerrion/issue/XER-64).
The candidate passed the tick-18 field comparison but exceeded the existing
replay guard of 16 advance calls in tick 39. The frozen reference completed
300 ticks. Keep the existing projection after each accepted substep.

## Candidate and inputs

The candidate is merged `main` at `3000f7b98bff8edf2e29d67cb49331444d040304`
plus the local `candidate.patch` (SHA-256
`466a0cc78b21824a437352225bdcd761eeccca4427461b8c30c230a18ec4dbf5`).
The candidate WASM SHA-256 is
`ea3252b2eb2b4c1db170c203aa823cfce29a8bc4b68db9111134ab617e57536d`.
It retains the two-sweep preconditioner and all transport and pressure gates.
When there is time remaining in an outer tick, it advances a detached
transport and predictor state, remeasures the CFL bound, and takes a second
microstep before projecting once. A failed group leaves the committed state
unchanged. Numerical rejection retries from the committed state with one
smaller microstep. The candidate's accepted-substep counter counts projected
groups, not transport microsteps.

The M5 Pro browser replay used the same harness and captured Water trace as the
[single-sweep active replay](2026-12-20-m5-pro-single-sweep-active-replay.md).
The trace SHA-256 is
`388da46b9f536f6f686bef8aa49598fa7c78eb3a2b9b9d67496d0573ec3a4da9`.
The comparison reuses the saved complete reference capture from exact commit
`a08ee18b89718e79c5c1cb134f52b00df6e72251`, WASM SHA-256
`dec0131bb1ed4175be78ea9ba6509aa1ecf4bbbbdb04236c4794fd782a7adc3c`.
The candidate ran in isolated Chrome 159 with the `BrowserWebGpu` backend.
This comparison does not measure production timing.

## Outcome

Both builds applied all 11 Water commands in order and had identical painted
seed fields. At tick 18, the candidate had liquid fraction MAE `1.26e-4`,
centroid displacement `0.00616` cells and face velocity RMS `0.01314 m/s`.
All three met their budgets. Maximum paint-adjusted inventory drift across
both captures was `9.26e-8`.

The candidate reached 38 completed ticks and 0.6460 accepted model seconds
before the harness stopped it in tick 39. It recorded 1,307 accepted projected
groups and 1,269 refinement retries. The reference recorded 71 retries over
all 300 ticks. The candidate did not report a terminal solver error. The
harness stopped on the advance-call guard, and the analyzer could not score
ticks 60 or 300. The replay logs do not identify which stage rejected each
attempt. The result does not isolate a cause or rule out other stepping schemes.

WASM build, Rust formatting, scoped Clippy, and the native grouped-transaction
and pressure-rejection regressions passed. The experiment is not a runtime
change for delivery. Its patch, candidate report, captures, and `comparison.json`
are in
`artifacts/worktrees/grouped/artifacts/validation/browser/xer98-m5-grouped-active/`
in the main checkout. Its `rebuilt-wasm/` directory holds a rebuild of the
candidate WASM with the SHA-256 given above.
