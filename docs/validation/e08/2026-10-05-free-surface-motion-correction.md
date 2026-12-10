# E08 record: free-surface motion correction

This record supports the phase-face reconstruction correction and the
zero-velocity production seed. After the correction, the moving native fixture
loses kinetic energy, the rest scene stays exactly at rest and a one-cell
surface perturbation passes its energy and inventory bounds. The source is
branch `codex/gpu-pressure-sustained` at `76fd43c` plus the described changes.
The test-helper follow-up is `8c0485a` plus the shared-test-helper and evidence
update. The scope is the ignored native GPU fixtures, required-GPU Headless
Chrome 154 with `BrowserWebGpu`, pinned sequential CI and a visual smoke check
of the PR 12 preview.

## Free-surface motion correction on 5 October 2026

The user observed waves beginning near tick 200 and motion that did not settle.
The original four-face velocity loop was applied only at construction or reset.
It was not a repeated source. The renderer samples committed liquid mass;
it does not add a wave animation. Passing pressure and inventory gates in the
earlier 3,600-tick record did not establish physical motion stability.

The original moving native seed had initial MAC kinetic energy
`8.000001248e-9` J. At tick 300 it reached `1.574165732e-3` J, about 196,771
times the initial energy. Its maximum column-height change reached
`0.804748` cells. A zero-velocity seed stayed exactly at rest through 300
ticks. Removing gravity made the original moving seed lose kinetic energy,
while halving the step duration did not remove the growth. These diagnostic
logs are under `artifacts/xer-63/wave-diagnostic/`; they are not acceptance
results for the final source.

The defect was in the [phase-face reconstruction](../../../engine/crates/sim-gpu/shaders/transport_face.wgsl).
Each directional sweep previously inferred its own strip normal from that
direction's gradient. A small lateral variation beside a nearly horizontal
surface could therefore drain a whole thin phase through a tangential face.
The corrected CPU and GPU paths select the dominant liquid-fraction gradient
as the axis-aligned normal, with X chosen on exact ties. Tangential sweeps
carry the donor's phase proportions; normal sweeps retain the geometric strip
overlap. Shared face accounting, marker association, gravity, viscosity,
outer-clock duration, pressure gates and the iteration cap remain unchanged.
This is a bounded strip approximation, not general PLIC reconstruction.
Near ties can select different axes after f32 rounding.

The [production seed](../../../engine/crates/sim-gpu/src/scene/demo.rs) now starts
and resets with zero face velocity. The exact original four-face loop remains
in the ignored native moving fixture. At ticks 50, 125, 200 and 300, its kinetic
energy must remain within 5% of the initial value. The final 300-tick run
measured `1.852776823e-9` J, a 76.8% reduction from the initial value. Its
maximum column-height change was `2.974633162e-4` cells. The rest fixture
measured exactly zero velocity and unchanged phase masses and markers through
300 ticks, including tick 200. All 38 ignored native GPU unit fixtures and
the separate native probe passed. The new transport fixture checks both axes,
both flow signs, thin-phase flux, CPU parity, conservation and marker ownership.
The final native log is `artifacts/xer-63/native-rest-orientation.log`.
All 15 focused CPU transport tests also passed; their log is
`artifacts/xer-63/wave-diagnostic/cpu-transport-final.log`.

These results use branch `codex/gpu-pressure-sustained` at `76fd43c` plus the
interface, seed, regression and documentation changes described here. Native
MAC kinetic energy uses arithmetic face density and one cell volume per
interior face, matching the CPU metric. Cell-center potential-energy
diagnostics do not reconstruct subcell phase centroids. The moving fixture
does not establish a complete mechanical-energy ledger or every possible
perturbation, geometry, adapter or later migration gate.

### Browser rest and surface-perturbation result

The final required-GPU command was
`mise run test:browser artifacts/validation/xer-63/browser-rest-surface3900 --require-gpu --sustained-gpu`.
It passed on Headless Chrome 154 with the canvas adapter reporting
`BrowserWebGpu`; the adapter identity was redacted. Explicit committed
checkpoints at ticks 0, 2, 200, 300 and 3,600 had identical phase mass and
marker fields and exactly zero face velocity. All four inventory totals were
unchanged. All recorded rest pressure residuals, corrected divergences and
iteration counts were zero. The rest run completed 60 model seconds.

At tick 3,600, a radius-zero brush replaced exactly cell `(240, 241)` with
water above the flat pool. The fixture compares every phase and marker slot,
verifies the one-cell edit and zero-time revision, and requires initial
kinetic energy zero. It then completed 300 additional ticks. At 50, 125,
200 and 300 ticks after paint, MAC kinetic energies were respectively
`1.193268397e-5`, `7.582978130e-6`, `9.268505144e-6` and `9.009422758e-6` J.
Each sample was below `9.774390635e-5` J, twice the estimated excess
gravitational potential energy of the added cell above its spread equilibrium.
At least one sample must exceed `1e-12` J, so a frozen painted pool cannot
pass as moving water. The maximum relative inventory drift was
`9.104028646e-8`, below `1e-5`. Every completed tick passed the final pressure
and divergence gates and rendered successfully.

The bump is an external inventory edit, so conservation starts from its
post-paint checkpoint. Kinetic energy can oscillate as waves exchange it with
potential energy; the sampled bound does not establish monotonic damping,
complete settling, or a full mechanical-energy balance. Rest and perturbation
each download five explicit checkpoints, or `18,159,000` payload bytes.
The 3,598-tick rest timing segment took `34.8489` wall seconds for
`59.9666667` model seconds, excluding the intermediate checkpoints. This
quiet workload is not comparable to the earlier moving-scene throughput
and is not a whole-sandbox performance result.

Final pinned sequential `mise run ci` passed all 459 TypeScript tests,
default Rust checks/tests, formatting, lint, builds, WASM and catalogue
freshness, ordinary browser smoke and documentation checks. Its log is
`artifacts/xer-63/ci-rest-orientation.log`. The required-GPU JSON report is
`artifacts/validation/xer-63/browser-rest-surface3900/result.json`.
Independent static review approved the combined change after the browser
fixture verified actual paint and movement and aligned the inclusive
pressure boundary with the engine.

The test-only follow-up extracts the identical sustained and perturbation
pressure gates into one helper after SonarCloud reported duplicated code.
It retains all runtime checks, inclusive `1e-5` limits and the 512 cap.
Full pinned sequential CI passed again; its log is
`artifacts/xer-63/ci-pressure-helper.log`. The unchanged 3,600-tick rest and
300-tick perturbation qualification passed again using that helper, with
the report in `artifacts/validation/xer-63/browser-pressure-helper3900/result.json`.
This source is `8c0485a` plus the shared-test-helper and evidence update.

A refreshed [PR preview](https://sand-pr-12.xerrion.io/gpu.html) visibly kept
a flat water surface through 4,613 ticks and 76.883 model seconds, then
accepted a one-cell water edit and continued for 1,123 more ticks. Its
refreshed JavaScript and WASM asset names changed. The exact deployed
container revision was not independently inspected. The visual observation
and screenshots are in `artifacts/xer-63/preview-rest-surface.md` and
`artifacts/xer-63/preview-rest.jpg`; this deployment smoke remains separate
from the controlled field and energy checks above.
