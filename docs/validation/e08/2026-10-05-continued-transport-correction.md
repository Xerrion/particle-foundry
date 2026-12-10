# E08 record: continued transport correction

This record supports the transport, density and donor-budget corrections that
let the scene complete 3,600 outer ticks and 60 model seconds within the
unchanged `1e-5` gates. The source is `4b41fcc` plus the shader, native
regression, browser fixture and documentation changes of this correction. The
scope is required-GPU Headless Chrome 154 on the Apple M5 Pro host, the ignored
native GPU fixtures and local `MISE_JOBS=1 mise run ci`. It establishes bounded
numerical stability for this scene and horizon, not physical motion stability or
performance promotion.

## Continued transport correction on 5 October 2026

The live PR preview passed 300 ticks, then rejected an invalid transport cell
at tick 366. A longer required-GPU fixture now targets 3,600 completed ticks
and 60 model seconds, with checkpoints beyond ticks 125, 366 and 1,144.

Temporary GPU diagnostic records identified two distinct normal-f32 cancellation
cases. These records were removed after diagnosis; production retains its
four-byte transport status and strict invalid-cell and orphan-marker guards.

At tick 366, liquid owned mass was `0x2582b62b`. The outgoing phase equalled
the owned amount, and incoming phase `0x195ddc65` was less than half an ULP
of that inventory. Reassociation of the plain gather subtraction/addition
returned zero phase but a nonzero marker. The
[gather shader](../../../engine/crates/sim-gpu/shaders/transport_gather.wgsl)
now uses explicit nested `fma` boundaries for both the small-opposing-flow
and near-exhaustion branches. An exact GPU regression covers both X and Y
transfer with the measured incoming pair and with no inflow.

The first extended run then reached tick 1,144. Its carrier outgoing phase
sum exactly equalled owned phase `0x2494cccd`, but the two outgoing marker
shares summed to `0x2c3c6a34` rather than owned marker `0x2c3c6a35`.
The remaining marker was one ULP, `2.1684043e-19`, with no retained carrier
phase. The [donor budget](../../../engine/crates/sim-gpu/shaders/transport_donor_budget.wgsl)
now uses explicit `fma` boundaries for its complement and recomplement,
so both rounded operations remain in the shared two-face marker ledger.
These measured cases involve normal values, not subnormal flushing.

The diagnostic reports are
`artifacts/validation/xer-63/browser-diagnostic3600-b/result.json` and
`artifacts/validation/xer-63/browser-diagnostic1144-b/result.json`.
[WGSL floating-point rules](https://www.w3.org/TR/WGSL/#floating-point-evaluation)
permit reassociation and may expand `fma` into multiple operations. The
hardware regressions establish behavior on the tested adapters; they do not
establish a portable guarantee for every backend. The pressure, volume,
phase association and conservation gates remain unchanged.

A later 128-round candidate approached the frozen cell-volume gate. At the
rejected cell, tracked closure residual was `8.861744e-6`, with the existing
`1e-6` initial-packing allowance. The gathered f32 volume differed by
`1.0004442e-11` m3 from the `1e-6` m3 cell, just beyond the unchanged gate.
The component mean fill remained `1.0000000174`, so this was a local margin
failure. Closure now measures the difference of the same separately rounded
raw face fluxes used by transport. Its fixed budget is 256 rounds; the derived
four-face CFL reserve is `0.01024`. Each face correction remains bounded to
`1e-5` cell widths per round, and the hard face CFL cap remains `0.5`.

The larger correction budget exposed a separate density validity issue.
Normal liquid masses `0x04be3c58` and `0x04be3cf8`, about `4.4724e-36` kg,
produce subnormal physical volumes after division by the water density.
The density shader's positive-phase test could therefore reject a valid
normal mass when that intermediate volume was flushed to zero. It now
validates phase positivity in cell units, `(mass / cell_volume) / density`.
The original physical-volume finiteness and absolute closure checks remain.
No phase or marker is floored, dropped or rewritten by this density stage.
The native regression includes both measured liquid masses and the symmetric
carrier case. The diagnostic report is
`artifacts/validation/xer-63/browser-density256/result.json`.

At tick 2,195, a corrected two-outlet carrier ledger was rejected by the
donor's subtraction-based budget check. Its outgoing amounts
`0x2214f209` and `0x2494f20a` rounded to the owned phase `0x2499999a` when
added, exactly as gather consumes them. Subtracting the larger outlet from
inventory first rounded the available small outlet to `0x2214f200`, so the
alternative comparison falsely rejected that same ledger. Both preliminary
and corrected donor-phase checks now compare the rounded outgoing sum against
owned phase, matching gather and the shared marker budget. The exact case is
covered on both axes. The strict sum limit remains the owned phase, with no
extra tolerance. The diagnostic report is
`artifacts/validation/xer-63/browser-donor2195/result.json`.

The local pair correction uses relaxation `1.75` within the same fixed budget.
An uncapped exact pair update is a convex mix with weights `0.125` and `0.875`;
it preserves the pair sum and local bounds while multiplying the difference
by `-0.75`. Clipping only reduces that mixing weight. Ordered disjoint passes
therefore preserve the component sum and contract the residual norm in exact
arithmetic. This improves redistribution without adding passes or changing
the physical face correction cap. Floating-point velocity and flux rounding
still require the final measured gates; no unconditional f32 convergence
guarantee is assumed.

### Required-GPU long-run result

The final required-GPU command was
`mise run test:browser artifacts/validation/xer-63/browser-pair-relaxed3600 --require-gpu --sustained-gpu`.
It passed all 3,600 completed outer ticks and reached
`59.99999999999787` model seconds, with 3,475 ticks beyond the original
pressure failure and 3,234 beyond the first later transport failure.
The source is `4b41fcc` plus this correction's shader, native regression,
browser fixture and documentation changes. Headless Chrome 154 ran on the
Apple M5 Pro host. The actual canvas adapter reported `BrowserWebGpu` but
redacted its identity, as in the earlier hardware run.

For ticks 3 through 3,600, the run accepted 10,706 detached candidates in
10,742 attempts, including 36 bounded retries. The timed segment advanced
59.9666667 model seconds in 303.1149 wall seconds. Advance latency was
81.1 ms at p50 and 123.5 ms at p95. The workload ran at 0.1978 model seconds
per wall second, below real time. This establishes bounded stability for
this limited scene's numerical gates and this tested horizon, not physical
motion stability, performance promotion or
whole-sandbox frame rate. The default sandbox remains on the legacy backend.

The maximum recorded true scaled pressure residual was `9.990085e-6` and
the maximum corrected divergence was `9.9918425e-6`, within the unchanged
`1e-5` gates. The maximum recorded solve used the unchanged 512-iteration
budget. These observations record the last accepted substep of each completed
tick; they do not report every accepted or rejected internal substep.

Stamped explicit checkpoints at ticks 2 and 3,600 compared all liquid mass,
carrier mass and both marker inventories before the later paint test.
Their maximum relative drift was `1.4299498e-6`, below the unchanged
`1e-5` conservation limit. Every downloaded phase and marker quantity was
finite and nonnegative, and no zero phase owned a nonzero marker.
The snapshots copied 7,263,600 bytes outside the timed advance segment.
Compact completion records copied 3,168,184 accepted bytes and 5,616 rejected
bytes, plus 248 bytes for the separately checked first two ticks. These byte
counts exclude uploads, GPU-internal copies and rendering.

The same run passed rendering after every completed tick, zero-time paint,
reset, stale advance/probe/capture rejection and ownership/lifecycle checks.
The ignored JSON report records all 14 pressure checkpoint samples, precise
sampling scopes, inventory totals and timing metadata.

The final ignored native command was
`cd engine && cargo test --locked -p particle-sim-gpu -- --ignored --test-threads=1 --nocapture`.
All 36 GPU unit fixtures and the native probe fixture passed. This includes
both exact cancellation cases, the aligned two-outlet phase guard, tiny normal
liquid and carrier density validation, pressure headroom, forced rejection,
retry accounting, reset and committed-state rollback. The native scene still
covers 300 ticks; it completed them in 541 accepted substeps, with its existing
periodic full-checkpoint conservation comparisons. Its final residual was
`4.854202e-6` and corrected divergence `4.842877e-6`. The native log is
`artifacts/xer-63/native-long-correction.log`. The 3,600-tick claim is the
separate browser qualification above.

Final local `MISE_JOBS=1 mise run ci` passed on this correction with Bun 1.3.12,
Node 24.15.0, Python 3.14.7 and Rust 1.98.1. The same unmodified startup fixture
passed in this sequential full run. All 459 TypeScript tests, default Rust
checks/tests, formatting, Clippy, builds, browser smoke, generated-asset
freshness and documentation checks passed. The ignored CI log is
`artifacts/xer-63/ci-long-correction.log`. Required-GPU sustained browser and
ignored native evidence remain separate from the ordinary CI path.
Independent static review approved the complete correction after the density
fixture tolerance was aligned with its f32 scale.
