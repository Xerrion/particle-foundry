# E08 record: packed transport-pair comparison

This record supports dispatching only the interior faces of each transport
parity. Mean duration fell by 12.63% with identical complete fields. The source
is `f2920ff55c14e69b61eaf140c74f898ba5c24c3e` from PR #23 main
`d2115699523ffd7d2224e0f8ebe8b964fe34320e`. The qualified WASM SHA-256 is
`cf21b7c670e68b15197cb0df5635e3c1d201a64c5e7ab9bde88af84127b4c48d`. PR #24
merged at `372d6ffeb023559549213ccb9a18ee5a6d676a87`. The scope is an Apple
`metal-3` adapter with Chrome 155 and pinned Bun 1.3.12, the native transport
tests, full local CI, required browser qualification and preview and production
UI checks.

## Packed transport-pair comparison on 13 October 2026

**Scope:** XER-64 scheduling source `f2920ff55c14e69b61eaf140c74f898ba5c24c3e`,
from merged PR #23 main `d2115699523ffd7d2224e0f8ebe8b964fe34320e`.
The candidate changes transport invocation placement and preserves its
numerical method. The default sandbox still uses the legacy engine.

### Method and frozen gates

Previously each parity pass dispatched a complete face grid, then discarded
boundaries and the other parity. The encoder now dispatches only that parity's
interior faces. Dense ordinals reconstruct the original physical face IDs.
U-even, U-odd, V-even and V-odd order, disjoint pair ownership, all 256 closure
rounds and every correction expression remain. Zero-length axes return before
division. The new native regression covers `5 x 3`, `1 x 5` and `5 x 1` grids,
checking closure in every cell, nonnegative phase/marker amounts and conservation.

Pressure uses the merged coarse method and eight-iteration completion batch.
Its cap stays 512 and final gates stay `1e-5`. Transport correction headroom,
volume/CFL, inventories, accepted time, source accounting and atomic publication
remain fixed. No new normal-frame readback or physical state owner is added.
The protocol in `artifacts/xer-64/transport-closure/protocol.md` requires identical
complete fields before retention; no failed limit changes after output.

### Paired browser comparison

Both series use pinned Bun 1.3.12, Chrome 155 and the Apple `metal-3` hardware
adapter, with `isFallbackAdapter: false`. A ten-tick warm-up precedes fresh
480 x 270 Water radius-4 scenes at `(240,100)`. Rendering occurs per advance,
and a final queue probe completes the timed interval. Explicit checkpoints,
inventory validation and SHA-256 calculation remain outside that interval.
The reference uses frozen merged WASM; the candidate follows it. No other agent
GPU qualification runs concurrently. Historical timing series remain separate.

| Profile                 | Three wall-second durations for one model second | Mean    |
| ----------------------- | ------------------------------------------------ | ------- |
| Merged coarse reference | 15.5842, 15.6713, 15.9222                        | 15.7259 |
| Packed parity candidate | 13.7952, 13.7220, 13.7001                        | 13.7391 |

Mean duration falls by 12.63%. The separate 300-tick candidate advances five
model seconds in 34.2423 wall seconds, versus 36.9104 for the reference.
Both report `targetMet: false`; real time remains unmet.

The 60-tick transport trace falls from 1,859,877,816 to 931,015,608 workgroups.
Dispatch counts are identical, including 915,528 transport dispatches.
Pressure-PCG workgroups stay 618,255,792. Counts describe dispatched work and
cannot establish exclusive shader times. Temporary timestamp instrumentation
does not complete, and its output is excluded from performance claims.

For each 60-tick run, both profiles record 880 accepted substeps, 888 attempts,
eight retries and 160,224 compact readback bytes. The 300-tick profiles retain
2,218 substeps, 2,273 attempts, 55 retries and 396,856 compact bytes. Pressure
observations still sample only the last accepted substep of each completed tick.

### Complete-field identity

Both profiles validate checkpoint shape, tick, accepted time and state revision.
SHA-256 excludes only the 108-byte diagnostic header and covers all phase
amounts, associated markers, derived density and MAC face velocities.
Initial hashes match. Final hashes match for the warm-up, all three one-second
runs, the trace and the five-second sustained run. All fields remain finite,
nonnegative amounts and inventory limits pass.

One-second field hash:
`3472d84b4db2ef573cf966624805cab7a20e579773631f545ecf09adceeceec1`.
Five-second field hash:
`fa49dc93a1df7b361c796a91ef38b48d6e2d8e2237499a3f4ab03c967d417c37`.
The comparison also checks identical dispatch, substep, attempt, retry,
readback and pressure-iteration observations. The reference remains at the
precision established by PR #23; identity here compares these two scheduling
profiles, not the older point-preconditioned solver.

### Verification and artifacts

All twelve explicitly enabled native transport tests pass with Rust 1.98.1.
Full pinned local `mise run ci` passes: 489 TypeScript tests, 200 ordinary Rust
tests, formatting, lint, types, builds, reporting, generated freshness and docs.
Ordinary Rust tests omit hardware fixtures; they do not supply native GPU proof.
Required browser GPU qualification passes with
`mise run test:browser artifacts/validation/browser/packed-qualified-2026-10-13 --require-gpu --sustained-gpu`
and the pinned task shell. Chrome 155 uses the same Apple hardware adapter.
Checks cover 3,600 exact-rest ticks, 300 surface-perturbation ticks, 300 normal
Water-brush ticks, rendering, pause/reset, stale replies, checkpoints and
rejected-candidate isolation. Brush inventory drift stays below `9.53e-7`.

The qualified candidate WASM SHA-256 is
`cf21b7c670e68b15197cb0df5635e3c1d201a64c5e7ab9bde88af84127b4c48d`.
Benchmark reports are `artifacts/validation/browser/packed-reference-2026-10-13/result.json`
and `packed-candidate-2026-10-13/result.json`. Protocol, logs, frozen source,
WASM controls and `comparison.json` stay in `artifacts/xer-64/transport-closure/`.
Other adapters, RTX and a production deployment of this candidate remain unqualified.

### PR #24 merged delivery

PR [#24](https://github.com/Xerrion/particle-foundry/pull/24) merged at main
`372d6ffeb023559549213ccb9a18ee5a6d676a87` on 13 October 2026.
All six [main CI jobs](https://github.com/Xerrion/particle-foundry/actions/runs/38394840473)
pass. The reviewed head is `cc95824c24b0d2f6268dddb06fb1146bb089d97a`.
Its native PR preview serves the exact packed-pair shader and passes reset,
Water radius-4 paint, inspection, resume and pause. The painted scene reaches
1,107 ticks and 18.450 accepted model seconds without a visible error.
These observed public UI checks are separate from full local inventory
qualification. The preview screenshot and served WASM hash are recorded in
`artifacts/xer-64/transport-closure/delivery-manifest.json`.
Public production now serves the same WASM hash as that preview:
`f91eb82905aaedc6ba282c3f16b4b1eef47424844fb65e9670f9874d4e4dfedf`.
The embedded pair shader exactly matches merged main. Production passes reset,
Water radius-4 paint at `(240,100)`, cell inspection, resume and pause. The painted
scene reaches 162 ticks and 2.700 accepted model seconds without a visible error.
The served asset, UI state and screenshot are recorded in
`artifacts/xer-64/transport-parameters/production.json` and `production-gpu.jpg`.
Exact container revision and complete production inventories remain unverified.
