# E08 record: continuous GPU brush strokes

This record supports continuous capsule painting for paused pointer drags. The
earlier comb followed the stamped input geometry, and equal-input point and
segment painting produce identical subsequent fields. No simulation speedup is
established. The reference is commit `43a1d8e`, whose engine matches main
`360d514`. The signed source commit is `c85c80f` and the candidate WASM SHA-256
is `9115944212753a1cebebc77d78b199528032dfe5251fe18b07fe7e2765b5c09c`. PR #28
merged at `8c963f83051058f1c77c121b50ba0f11b8e17b19`. The scope is an Apple
Metal-3 adapter with Chrome 155, full `mise run ci`, the native paint tests, a
required hardware browser run and a local UI drag. Public deployment was not
verified.

## Continuous GPU brush strokes on 14 October 2026

### Cause and controlled reproduction

The public `/gpu.html` observation used overlapping Water radius-4 clicks while
paused. A drag created only its first disk because the page handled `pointerdown`
without connecting later pointer positions. The resulting line already had
regular scallops before simulation. At about 0.566 accepted seconds it formed a
comb near the pool. The later 0.747-second image showed repeated splash ridges.
The public observation did not identify its deployed binary or establish a
numerical defect.

The local reproduction uses reference commit `43a1d8e`, whose engine matches main
`360d514`. The frozen WASM SHA-256 is
`da31eb15220bd7dc8f2f453a3fd2e3e026521931ad4c6161896c7c762d87e834`.
The [activity fixtures](../../../web/benchmarks/gpu-activity/fixtures.ts) define the
inputs. `water-line` places 45 radius-4 disks at `y=89`, with centers
`x=118+round(i*236/44)` for `i=0..44`. It contains 1,757 added water cells.
`flat-line` fills `x=114..358`, `y=85..93`. `flat-line-thin` fills the same columns
and `y=86..92`, giving 1,715 cells, 2.39% less water than the stamped line.
The translated fixture shifts each original stamp one cell right.

Read the liquid lower edge at a volume fraction greater than 0.5, in columns
150 through 322 and rows 80 through 241. At tick 24, or 0.4 accepted seconds:

| Observation                                               | Result                                                                           |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Dominant stamped-edge wavelength before and after falling | 5.40625 cells, matching the 5/6-cell stamp spacing                               |
| Mode amplitude                                            | 0.43880 to 1.43692 cells                                                         |
| Before/after Fourier phase change                         | -0.00222 radians                                                                 |
| Before/after edge correlation                             | 0.87847                                                                          |
| Thin flat control                                         | Edge at y165..166, standard deviation 0.1970 cells versus 1.5408 for stamps      |
| One-cell translation, after alignment                     | Correlation 0.99036; 165 of 173 edge columns identical, eight differ by one cell |

The dominant teeth follow the painted geometry. These results do not establish
that its amplification violates the fluid model, and they do not exclude smaller
numerical errors. The close-mass flat control also removes the repeated pattern.
At tick 45, or 0.75 accepted seconds, the thicker flat control produces a broad
impact and splash without the repeated comb. Control masses differ, so this is
not an equal-mass numerical-accuracy comparison. Surface tension and wetting
remain outside the implemented model.

### Retained correction

The [pointer owner](../../../web/src/app/gpu-paint-pointer.ts) connects successive
accepted pointer positions while the scene is paused. A final pointer-up segment
covers a last position without a move event. The stroke retains its initial
radius and material. Reset, resume, hidden state, cancellation, lost capture and
unavailable scene state end the stroke. An observed position outside the canvas
also ends it. Re-entry cannot connect to the old stroke. Coordinate-button and
single-click painting retain their existing point behavior.

The [engine adapter](../../../web/src/engine-client/wasm.ts) exposes `paintStroke`.
The [WASM owner](../../../engine/crates/wasm/src/browser_scene.rs) validates the
request and rejects busy or disposed state. The
[paint stage](../../../engine/crates/sim-gpu/src/scene/paint.rs) commits one detached
GPU generation per segment. The
[paint shader](../../../engine/crates/sim-gpu/shaders/scene_paint.wgsl) selects the
continuous capsule around the segment. It retains exact integer endpoint disks.
Radius zero selects the cell interiors crossed by the segment, excluding corner
ties. A zero-length segment retains the original one-cell point behavior.
Both endpoint orderings select the same cells.

Selected fluid cells receive the requested phase at full cell volume and zero
markers. Fixed walls, unselected state and both velocity fields remain unchanged.
A successful segment increments the state revision once without advancing time.
Invalid coordinates or radius leave committed state unchanged. The command does
not download the world. Simulation transport, pressure, gravity, viscosity and
rendering shaders retain their previous behavior and limits.

The retained capsule contains 2,173 added water cells. At tick 24 its lower edge
in columns 150 through 322 is at y167..168, with standard deviation 0.31267 cells.
The interior columns 160 through 312 are flat at y167 and pass the declared
maximum two-cell edge-range check. The tick-45 capture shows a broad impact and
splash without the repeated comb. Its two runs each complete 3,885 substeps;
maximum relative inventory drift is `1.173e-6` and cell-volume error is `2.144e-6`.
The different mass from the original stamped input remains a comparison limit.

### Equal-input performance comparison

The `continuous-line` reference paints a radius-4 disk at every integer x from
118 through 354, at y89. The `stroke-line` candidate paints the same horizontal
capsule in one command. Compare complete initial and final field hashes, excluding
the checkpoint header because the paint revision counts differ.

Both use the same hardware browser, 480 x 270 grid, ten warm-up ticks and three
throughput plus three animation-frame pacing runs. Each run completes 24 ticks,
or 0.4 model seconds. Reset, painting and checkpoints are outside the simulation
timer. The final queue probe is inside. Timing variation allowance is the greater
of 5% or the three-run range divided by its median. A range above 10% triggers a
repeat. Render submissions and intervals are presentation proxies. They do not
qualify displayed FPS or input-to-photon latency.

Paint measurements exclude reset completion. Host time ends after command enqueue.
Queue-completion time includes painting, one render and a 16-byte probe. This
comparison isolates input cost from the advancing-scene cadence.

The candidate WASM SHA-256 is
`9115944212753a1cebebc77d78b199528032dfe5251fe18b07fe7e2765b5c09c`.
Chrome 155 selects the Apple Metal-3 hardware adapter, with
`isFallbackAdapter=false`. The completed comparison records:

| Mean measurement                                    | Reference: 237 point commands | Candidate: one segment |
| --------------------------------------------------- | ----------------------------: | ---------------------: |
| Wall seconds for 0.4 model seconds, throughput runs |                       13.9342 |                13.2508 |
| Render submissions/s, separate pacing runs          |                        8.0497 |                 8.1826 |
| Pacing interval p50                                 |                     133.27 ms |              132.77 ms |
| Pacing interval p95                                 |                     150.53 ms |              145.57 ms |
| Model seconds/wall second, pacing runs              |                       0.02927 |                0.02975 |
| Paint host enqueue, all six measured resets         |                      3.267 ms |               0.167 ms |
| Paint, render and queue completion, all six resets  |                     12.183 ms |               2.100 ms |

The 4.90% shorter throughput mean falls inside the minimum 5% variation
allowance. Pacing submissions increase by 1.65%, within the reference pacing
range/median of 6.85%. No simulation speedup is established. The final reference
series runs without another GPU workload or CPU build. The candidate throughput
and pacing variation are 2.99% and 4.70%; no series exceeds the 10% repeat trigger.

The earlier reference without additional setup probes averages 14.0113 seconds
and 7.8846 pacing submissions/s. The preliminary reference with setup probes
averages 13.9164 seconds and 8.2589 submissions/s. A brief native lint job may have
overlapped its setup, so the clean reference supersedes it in the table. All
series remain recorded. None supports a meaningful FPS improvement. The shared
60 displayed FPS and real-time target remain unmet.

A long segment avoids resampling the path into 237 individual GPU commands.
The paint comparison measures that equal-field construction cost. A UI stroke
still has one initial point command and one segment per accepted pointer sample.
These numbers do not represent the cost of every possible user drag.

All six reference and candidate runs retain 794 accepted substeps, 795 attempts
and one retry. Complete field SHA-256 values match across runtimes:

- Initial: `cb62d0ace753150d2c10abce41fce4d490eefccecaceb4af2eb80edbbb031b9b`.
- At tick 24: `5d72c667401fb8dd431f63582b0c1524a8b2f4dbc8137635ecd086c212477d6f`.

Maximum relative inventory drift is `3.858e-7`. Maximum relative cell-volume
error is `1.860e-6`. The pressure limits, finite/nonnegative fields and accepted-time
checks pass. The point-painted baseline and single-command capsule therefore
produce identical subsequent simulation on this fixture. This does not qualify
the realism of every possible liquid surface or the complete sandbox.

### Evidence and delivery

Local artifacts are under `artifacts/validation/water-line/` and
`artifacts/xer-64/water-line-fix/`. The latter contains the frozen baseline WASM,
protocol, complete-field images and reproducible edge/translation analysis.
The final comparison uses `baseline-continuous-clean-24` and `candidate-stroke-24`.
The latter ran before the source commit; its preserved WASM hash and site assets
identify the executed runtime. The clean reference uses the committed harness
with the frozen pre-change WASM. `candidate-stroke-45` supplies the later splash
capture. `flat-line-shift` is available as a fixture but was not executed.
The original interrupted `baseline-flat-24` run has only its initial checkpoint
and supplies no completed timing result. `baseline-flat-24-resumed` replaces it.

The [UI regressions](../../../web/tests/app/gpu-main.test.ts) cover sparse pointer
events and lifecycle cancellation. The
[native stroke tests](../../../engine/crates/sim-gpu/src/scene/paint_stroke_tests.rs)
cover geometry, reversal, radius zero, fixed walls and atomic rejection.
Signed source commit `c85c80f` contains the retained implementation and fixtures.
Full `mise run ci` passes with 500 TypeScript and 201 ordinary Rust tests, lint,
types, builds, generated-file freshness, browser smoke and documentation checks.
The focused native paint command passes all eight tests with hardware tests
included. Independent source review reports no actionable finding.

The required hardware browser run uses
`mise exec -- bun web/scripts/test-browser.ts artifacts/validation/browser/water-line-stroke --require-gpu --sustained-gpu`.
It passes lifecycle, rejected-state isolation, rendering, reset, paint, probes,
checkpoint and stale-reply checks. The sustained rest fixture completes 3,600
ticks with zero inventory drift. The normal Water-brush fixture completes 300
ticks, with maximum relative inventory drift `9.530e-7` and visible pool response.
These checks qualify the executed fixtures on this adapter. They do not qualify
all ignored native hardware fixtures or other devices.

A native in-app-browser drag on the local production build paints a continuous
Water radius-4 line from approximately cell (118,89) to (354,89). The paused
initial view has no disk scallops. Resume and pause reach tick 34 at 0.567
accepted seconds without a step failure. The visible line forms a smooth arch
at pool contact without the earlier repeated teeth. Screenshots and accessible
state are saved as `ui-drag-initial` and `ui-drag-paused` in the correction
artifacts. This UI check is qualitative, separate from the fixed-time field
analysis and Chrome timing series. Public deployment of this correction has not
been verified.

XER-64 remains In Progress. This correction addresses input geometry in the
limited preview. Full-sandbox physics, responsive painting during simulation,
real time and 60 displayed FPS remain open.

### Merge delivery on 14 October 2026

[PR #28](https://github.com/Xerrion/particle-foundry/pull/28) is merged at
`8c963f83051058f1c77c121b50ba0f11b8e17b19`, after its diagnostic dependency
[PR #27](https://github.com/Xerrion/particle-foundry/pull/27). The final signed
integration head is `3b24949ba0c6c3412a51830b7bbf82a56651106e`. Its complete file
tree is identical to the qualified `f5e31f3` head; the integration commit records
the squashed dependency without changing source or evidence. All six hosted CI
jobs and SonarCloud pass on that final head. The merge adds no new physical or
performance qualification. Public deployed behavior remains unverified.

This bounded correction is delivered. XER-64 remains In Progress because real
time and 60 displayed FPS are unmet. Pressure convergence and completion
synchronization remain proposed work and were not started as part of this merge.
