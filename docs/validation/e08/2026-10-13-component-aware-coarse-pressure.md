# E08 record: component-aware coarse pressure

This record supports the component-aware coarse pressure preconditioner. It
passed native screening, the frozen equal-time field comparison and required
sustained browser qualification, and the final pair reduced mean duration by
49.57%. The source is `a8b86c16d28b182eaa303a028874987d01954e6f`, based on main
`b2cfea0a9478d7f0926f8ce74a4b3e647ad2bcce` from PR #22. The qualified WASM
SHA-256 is `44cd217da4d984823428925d61de3d4f784d9ee549622883f601480d4a763c84`.
PR #23 merged at `d2115699523ffd7d2224e0f8ebe8b964fe34320e`. The scope is an
Apple `metal-3` adapter with HeadlessChrome 155 and pinned Bun 1.3.12, the
native GPU fixtures, full local CI and a public deployment UI check. Real time
remained unmet.

## Component-aware coarse pressure on 13 October 2026

**Scope:** XER-64 pressure-method source `a8b86c16d28b182eaa303a028874987d01954e6f`,
based on merged main `b2cfea0a9478d7f0926f8ce74a4b3e647ad2bcce` from PR
[#22](https://github.com/Xerrion/particle-foundry/pull/22). The default sandbox
remains legacy TypeScript. The experimental GPU candidate passes native
screening, the frozen equal-time field comparison and required sustained browser
qualification. Real time remains unmet.

### Method and precision prerequisite

The [pressure owner](../../../engine/crates/sim-gpu/src/pressure.rs) selects
`PressureMethod::Coarse`. Its [hierarchy](../../../engine/crates/sim-gpu/src/pressure/coarse.rs)
uses dyadic, component-aware aggregates and one symmetric V-cycle per PCG
preconditioner application. Two weighted Jacobi sweeps before and after
restriction/prolongation use damping `2/3`. Each aggregate selects the minimum
active component root; omitted components retain fine smoothing. Neighbor
edges preserve fine conductances, and the final fine correction uses original
apertures. This preconditioner changes no physical state owner.

The fixed symmetric smoother follows the
[CG requirement described by hypre](https://hypre.readthedocs.io/en/stable/solvers-boomeramg.html#smoother-options).
No hypre dependency is added. The protocol was recorded before GPU
qualification in `artifacts/xer-64/coarse-pressure/protocol.md`.

Preliminary Rust experiments distinguish f32 stagnation from f64 convergence.
A native regression then demonstrates that the first compensation expression
loses four quarter-ulp updates. Explicit `fma` expressions preserve their sum.
The final [shader](../../../engine/crates/sim-gpu/shaders/pressure_pcg.wgsl) stores
large and small dynamic pressure terms and evaluates both residual contributions.
Both terms publish into the starting-guess cache only with an accepted scene.
This is a tested f32 representation, not a universal f64 guarantee.

The unchanged native smooth 480 x 270 fixture accepts in 39 PCG iterations
instead of 1024. Compensated point scaling alone needs 14 on that fixture,
but its browser brush comparison is slower than the retained reference.
Small-fixture convergence therefore does not select the browser profile.
All twelve native pressure tests pass, including partial aggregates,
preconditioner symmetry/positive work, cross-component isolation, sub-ulp
updates, current density after rejection and preserved accepted guesses.

The coarse profile uses eight iterations per completion batch. The application
cap stays 512, final pressure gates stay `1e-5`, closure rounds stay 256,
and volume/CFL, inventory, source accounting and rejection gates stay fixed.
Coarse coefficients rebuild for each projection. Every V-cycle resets its
scratch; it introduces no additional compact or full-field host readback.
For 480 x 270, level buffers add 7,607,688 bytes plus level uniforms.
The two pressure terms and accepted guess add another 1,036,800 resident bytes.

### Exploratory browser comparison

All runs use the same Apple hardware WebGPU adapter (`apple`, `metal-3`,
`isFallbackAdapter: false`) and HeadlessChrome 155. A ten-tick warm-up precedes
fresh 480 x 270 scenes, Water radius 4 at `(240,100)`, rendering per advance
and a final queue probe. Explicit full checkpoints remain outside the timer.
Historical RTX timings remain separate.

| Profile                      | Three wall-second durations for one model second | Mean    |
| ---------------------------- | ------------------------------------------------ | ------- |
| Retained reference           | 21.7422, 21.5794, 21.7918                        | 21.7045 |
| Compensated point control    | 22.8439, 22.6146, 22.3619                        | 22.6068 |
| Compensated coarse candidate | 14.1378, 14.1206, 14.0974                        | 14.1186 |

The coarse candidate reduces mean duration by 34.95%, about 1.54 times the
throughput. These exploratory runs precede the final pinned qualification.
Their first benchmark metadata still reports the old batch; the actual coarse
batch is eight as recorded in the protocol. Final metadata now declares the
coarse method, compensation, smoothing count and batch explicitly.

The separate 300-tick coarse run advances five model seconds in 35.2973 wall
seconds, with 2,218 accepted substeps, 2,273 attempts and 55 retries.
Its maximum inventory drift is `9.52363e-7`. The 60-tick trace has 880 accepted
substeps and eight retries, versus the reference's 888 and 27. Pressure-PCG
dispatches fall from 1,721,856 to 1,300,992; preparation dispatches increase.
Coarse dispatches use different grid sizes. Counts do not establish exclusive
GPU shader durations. Recorded pressure maxima sample only the last accepted
substep of each completed tick, not every internal solve.

### Final pinned browser measurement

The final artifact uses pinned Bun 1.3.12 and the same browser, adapter and
fixture. The reference uses its frozen PR #21 WASM and original benchmark
metadata, without rebuilding candidate code into the reference. The candidate
follows immediately after that reference. A separate final candidate series
precedes the pair. No other GPU workload runs concurrently.

| Series                 | Three wall-second durations for one model second | Mean    |
| ---------------------- | ------------------------------------------------ | ------- |
| First final candidate  | 14.5628, 14.5650, 14.4752                        | 14.5343 |
| Paired reference       | 29.3805, 27.8076, 27.7914                        | 28.3265 |
| Paired final candidate | 14.2791, 14.2788, 14.2945                        | 14.2841 |

The final pair reduces mean duration by 49.57%. The reference varies from its
earlier 21.7045-second mean, so the exploratory 34.95% reduction and final pair
remain separate measurements. These runs establish neither a universal speedup
nor exclusive GPU pass timings. Candidate duration remains about fourteen wall
seconds per model second, and every series reports `targetMet: false`.

The paired 300-tick candidate advances five model seconds in 35.5993 wall
seconds, versus 50.7887 for its reference. The first final candidate takes
35.8144 seconds. Candidate substeps, retries and inventory drift reproduce the
exploratory counts above. Reports are under `artifacts/validation/browser/`:
`coarse-final-reference-2026-10-13`, `coarse-paired-candidate-2026-10-13`
and `coarse-final-benchmark-2026-10-13`.

### Frozen equal-time accuracy comparison

The reference and candidate start from identical painted field bytes and end
at one accepted model second. The comparison excludes only the diagnostic
header and uses 122,330 initially nonwall cells. All fields are finite,
inventories are nonnegative, and the following recorded limits pass:

| Check                                  | Candidate difference or drift | Frozen limit    |
| -------------------------------------- | ----------------------------- | --------------- |
| Maximum relative inventory drift       | `7.03523e-7`                  | `1e-5`          |
| Mean liquid volume-fraction difference | `3.39776e-4`                  | `1e-3`          |
| Liquid centroid displacement           | `0.002331` cells              | One cell        |
| Face-velocity RMS difference           | `0.0207985` m/s               | `0.0527739` m/s |

The maximum local face-velocity difference is `0.809575` m/s, and the liquid
mass L1 difference is `0.0415648` kg. Fields are not byte-identical. Bulk and
RMS limits do not imply a uniform local error bound. No failed limit was
relaxed after observing output. Captures, helper scripts, source controls
and `field-comparison-final.json` remain under `artifacts/xer-64/coarse-pressure/`.
The final WASM capture reproduces the earlier candidate field hash exactly.

### Delivery verification

Full local CI with the pinned Bun 1.3.12, Node 24.15.0 and Rust 1.98.1 passes:
489 TypeScript tests, 200 Rust tests, formatting, lint, types, builds,
reporting, generated freshness and documentation checks. The log is
`artifacts/xer-64/coarse-pressure/pinned-ci.log`. The local shell prepends
the pinned tools because this host's inherited PATH otherwise selects Homebrew.
All 45 explicitly enabled native GPU fixtures and the native probe pass separately.
The final focused run also passes all twelve pressure tests.

Required hardware browser qualification passes with
`mise run test:browser artifacts/validation/browser/coarse-qualified-2026-10-13 --require-gpu --sustained-gpu`,
using the same pinned task shell. Chrome 155 uses the Apple `metal-3` adapter
with `isFallbackAdapter: false`. Checks cover 3,600 exact-rest ticks, 300 surface
perturbation ticks, 300 normal Water-brush ticks, rendering, pause/reset,
stale replies, explicit checkpoints and rejected-candidate isolation.
The report is `artifacts/validation/browser/coarse-qualified-2026-10-13/result.json`.

The qualified WASM SHA-256 is
`44cd217da4d984823428925d61de3d4f784d9ee549622883f601480d4a763c84`.
The frozen reference comes from merged PR #21 runtime; PR #22 changes only docs.
Other browser adapters, RTX and production runtime remain unqualified.

### PR #23 merged and public deployment checked

The user approved merge after trying the preview. PR
[#23](https://github.com/Xerrion/particle-foundry/pull/23) merged at main
`d2115699523ffd7d2224e0f8ebe8b964fe34320e`. All six
[main CI jobs](https://github.com/Xerrion/particle-foundry/actions/runs/38382993949)
pass. Production serves WASM SHA-256
`6c856dc4ce90e24ded0f377af3b5600949ccb9d6ea5f11904c3a49d1a811a189`,
whose embedded pressure shaders exactly match this merged source. Its binary
differs from the local build. Public root/GPU pages return `200`, WASM uses
`application/wasm`, missing assets return `404`, and HTTP redirects to HTTPS.

The public GPU UI passes reset, Water radius-4 paint at `(240,100)`, cell
inspection, resume and pause. The painted scene reaches 3,222 ticks and 53.700
accepted model seconds without a visible error. The pool renders after the
painted water falls. These checks establish the observed deployed UI behavior;
they do not qualify complete production inventories or other devices.
Container revision inspection is unavailable because the configured SSH signing
agent fails. The served asset, embedded sources and screenshot are recorded in
`artifacts/xer-64/transport-closure/`.
