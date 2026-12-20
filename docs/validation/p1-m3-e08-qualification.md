# Qualify the experimental GPU scene

This protocol covers the Water-brush workload in the experimental `/gpu.html`
scene at 480 × 270 and 1×. Run the stages in order:

1. **Stage 1: browser simulation ([XER-64](https://linear.app/xerrion/issue/XER-64)).**
   Pass the short and active throughput runs and the browser-side quality checks.
   No optical tag, external camera, clock alignment or physical HID is required.
2. **Stage 2: final qualification ([XER-98](https://linear.app/xerrion/issue/XER-98)).**
   Prepare the [physical capture and clock alignment](#measure-the-physical-display)
   only after Stage 1 passes. Measure simulation, displayed frames and physical
   input response together in the active runs.

Keep the stage results separate. Browser logs do not establish displayed FPS,
display stalls or physical input latency. If Stage 1 fails, report its result
and stop before Stage 2. If the required equipment or calibration is
unavailable, report Stage 2 as blocked.

[XER-96](https://linear.app/xerrion/issue/XER-96) defined the original measurement
protocol. The [shared gameplay target](../plans/fluid-gpu-redesign/plan.md#final-gameplay-target-clarified-on-13-october-2026)
defines full-sandbox acceptance. The [E08 evidence](p1-m3-e08.md) records
executed runs. Each stage result applies only to the recorded build and
host, GPU, browser and display configuration.

## Baseline and warm-up

Use a headed browser on a stable release with a clean profile. Open the
production build of `/gpu.html` in the foreground. Verify that the preview
selects a hardware WebGPU adapter, not a software fallback. Set browser zoom to
100%. Keep the entire canvas and controls visible throughout each run. Stage 1
has no fixed refresh rate, HDR or variable-refresh requirement.

The [Windows RTX 5070 Ti comparison for XER-97](p1-m3-e08.md#coarse-pressure-completion-batching-on-24-october-2026)
is historical benchmark evidence. No specific operating system, GPU vendor,
browser brand, display resolution or OS scaling is required.

Before each series, record the configuration in the run manifest:

- Host model, OS build, GPU model and driver version. If the driver has no
  separate version, identify it by the OS build.
- Browser name, exact build, flags and profile settings. Record the backend
  and evidence of the hardware adapter selected by the preview.
  Browser-specific adapter diagnostics are optional.
- Display model, native resolution and active mode (resolution and refresh
  rate). Record OS scaling, device pixel ratio, browser zoom, and HDR and
  variable-refresh settings.
- Input method and schedule for each run type. For Stage 2, also record the
  physical input device and capture setup.

Record the commit, build and WASM hashes, and solver settings for each build.
Keep the hardware and configuration fixed within each stage, including its
candidate and reference comparisons. If a configuration changes, repeat the
affected series. For Stage 2, recalibrate before repeating. Do not combine
measurements from different configurations.

Before each run, complete 10 untimed ticks of the seeded Water fixture using
the same browser path. Pause and wait for idle. Reset to a fresh epoch with
zero time, zero velocity and the default pool. Apply a single radius-4 Water
click at cell `(240, 100)` while paused. Wait for the rendered seed and confirm
that the Water commit leaves the accepted clock at zero. Use cell centers
mapped through the actual canvas bounds for all pointer inputs.

## Run order and acceptance windows

Use the normal production preview scheduler and rendering path for every timed
run in both stages. Do not drive the solver directly or substitute the isolated
benchmark. Keep checkpoint readback, profiling and trace capture outside the
timed intervals.

### Stage 1: browser simulation

Use the same [prepared seed](#baseline-and-warm-up) for every run. Trusted
browser pointer automation may operate the canvas and controls through the
normal UI. Do not inject commands or dispatch synthetic DOM events. Keep the
optical tag off throughout Stage 1.

1. **Short throughput, three runs.** Resume at tick 0. Measure from the Resume
   handler to publication of completed tick 60 in the same epoch. Each run
   must finish in at most 1 wall second at the fixed 60-tick model clock. Turn
   detailed logging off before Resume. Use only the
   [throughput endpoints](#instrumentation-switches) for the timed measurement.
2. **Active interaction, three runs.** Follow the
   [active workload](#active-workload-for-both-stages). Turn detailed logging
   on before Resume to capture accepted time and committed commands. For each
   paint click, subtract the Resume handler's `monoMs` from the input row's
   `domTimeStamp`. Require each offset to differ from its scheduled offset by
   at most 10 ms. This measures timing on the browser clock only.
3. **Quality and controls.** Apply the
   [simulation quality checks](#check-simulation-quality) to the short and
   active evidence. Run the [controls workload](#controls-workload) separately
   from the throughput intervals. Check the browser state transitions without
   scoring physical response time.

### Active workload for both stages

1. From the prepared seed, take the Resume handler as the start of one
   continuous five-wall-second window.
2. Send ten radius-4 Water clicks at 0.5, 0.9, 1.3, 1.7, 2.1, 2.5, 2.9, 3.3,
   3.7 and 4.1 wall seconds after Resume. Use cells `(80 + 32i, 80)` for
   integer `i` from 0 to 9. Keep simulation and rendering active throughout.
3. Score the last successful `advance` publication in the run's epoch at or
   before the five-second deadline. It must record at least 300 completed ticks
   and at least five accepted model seconds. Require all ten scheduled commands
   to commit within the window. Record each command and its `commitTick`.

Use the elapsed wall window and the live scene's `epoch`, `stateRevision`,
completed `tick` and `acceptedTimeS` at publication. Use actual publication
times for threshold crossings. Account for clock uncertainty. Any terminal
step or draw failure, lost paint command or hidden tab fails the applicable
run. A capture fault invalidates a run. Keep its artifacts and reason before
repeating it.

### Controls workload

Run three times outside the active window. From the prepared seed, send Pause,
Resume and Reset at 1, 2 and 3 wall seconds after the initial Resume. Check
that Pause reaches a visible paused state and stops the clock. Check that
Resume advances the clock. Reset must publish a fresh epoch and its seed.
A callback captured before the epoch change must leave the new epoch untouched.

The [current preview](../../web/src/gpu-main.ts) accepts Water brush input from
real pointer events while the simulation advances. A bounded queue holds at most
64 paint commands. A full queue rejects new input and shows a message. The page
commits queued commands in input order after the next completed outer tick.
The Rust owner refuses paint inside an outer tick. Reset discards commands from
the old epoch. Pause finishes the open outer tick before it stops the clock.
A paused click at a completed tick still commits at once, so it can seed the
fixture.

## Measure the physical display

Start Stage 2 only after the candidate build and solver settings pass Stage 1.
Use one display at a fixed 120 Hz. Disable HDR and variable refresh. Record
the optical configuration. The Stage 1 result does not transfer to a different
display mode.

Use an external camera with a verified timebase at 240 samples per second or
faster. Capture the canvas, controls and an LED synchronized to the physical
input switch. Use a constant exposure and retain original frame timestamps.
Drive every page click, including setup and controls, through the physical USB
HID device. Record the input time and match paint and control clicks by
`inputId`, using the [page pointerdown ordinal](#instrumentation-switches).
Flash the LED with timestamped timer pulses before and after the series. Map the
camera samples to the input timer with those pulses. Use timestamped round trips
to map the browser monotonic clock to the same timer. Record both clock bounds
and their drift.

Put a sequence tag in the same canvas draw as each rendered scene frame.
The tag must identify the committed epoch and revision through the draw log.
Place it outside the brush detection regions. Decode the tag from the physical
display recording. Count a tag once at its first visible sample. Repeated
samples of that tag represent the same frame. Use a known 120 Hz calibration
sequence to verify that capture and decoding can identify consecutive scans.
Reject dropped camera samples or unreadable tags that make the count ambiguous.

Bracket each optical transition between the last old and first new sample.
Include camera sampling, clock alignment and any scanout difference between
the regions used for paired measurements. Record the resulting lower and upper
bounds. A scored result needs at most 8.5 ms interval uncertainty, defined as
the difference between the estimate and its farther bound. A rate uses the
minimum and maximum counts consistent with the boundary samples. Divide these
by the longest and shortest possible observation windows, respectively.
Keep the full five-second window. Apply the 50 ms stall cap to the initial
and final gaps as well as the gaps between displayed frames.

1. **Paired overhead.** Run three short pairs, with the optical tag and detailed
   logging on in one arm and both off in the other. Use the same `throughput`
   endpoints in both arms. Divide the absolute wall-duration difference by the
   off duration for each pair. The median change must be at most 2%. If it
   exceeds 2%, revise the capture setup and repeat calibration before scoring.
   Require each of the three off runs to meet the short throughput limit on
   the optical configuration.
2. **Active qualification.** Run the [active workload](#active-workload-for-both-stages)
   three times with the optical tag and detailed logging on. Check the scheduled
   offsets against physical HID event times aligned to the Resume handler.
   Allow at most 10 ms of input-generator jitter. Score throughput, displayed
   FPS, frame intervals, command acceptance and visible Water response in the
   same runs.
3. **Controls.** Run the [controls workload](#controls-workload) with the optical
   tag and detailed logging on. Score command acceptance and the visible effects
   of Pause, Resume and Reset against the limits below.
4. **Quality.** Apply the [simulation quality checks](#check-simulation-quality)
   to the short off runs and active runs.

For the brush, use the first Water-colored change in the target brush footprint.
Compare those pixels to the immediately preceding scene frame and match the
change to the accepted command. Use the visible Pause or Resume state and the
first reset seed for controls. Measure command latency from the input event's
DOM timestamp to published command acceptance on the browser monotonic clock.
For paint, use `commitMs - domTimeStamp`, not the queue acceptance time.
For controls, use the `domTimeStamp` from the matched control row.
This interval includes delay before the handler runs. Measure visible latency
from the physical switch event to the first changed pixels. A render submission,
animation callback, command acknowledgment and paint-message update are
diagnostics. See [the animation callback contract](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
and [physical click-to-display timing](https://www.nvidia.com/en-sg/geforce/news/reflex-latency-analyzer-360hz-g-sync-monitors/).

| Measurement               | Limit                                                     |
| ------------------------- | --------------------------------------------------------- |
| Displayed scene frames    | At least 60 FPS in each active run                        |
| Displayed frame intervals | p95 at most 25 ms and maximum at most 50 ms               |
| Water brush acceptance    | p95 at most 33.4 ms and maximum at most 50 ms             |
| Visible Water response    | p95 at most 50 ms and maximum at most 100 ms              |
| Control response          | Acceptance at most 50 ms and visible effect within 100 ms |

Report p50, p95 and maximum for frame and response intervals. Use nearest-rank
percentiles. Evaluate frame intervals per run and pool the 30 brush inputs for
percentiles. Apply maximum limits to every event. For upper-limit metrics,
the conservative upper bound must meet the limit. For FPS and throughput, use
the conservative lower bound. If a valid measurement interval crosses a limit,
its result is inconclusive. Keep that evidence and repeat with more precise
capture. A result entirely outside the limit is a failure.

## Instrumentation switches

The [qualification recorder](../../web/src/qualify/) is opt-in. Without
`qualify=1` in the URL, `/gpu.html` behaves as before: it loads no recorder
chunk, installs no `window.gpuQualification` and makes no `drawStamp` or
`setOpticalTag` call. The [runbook](gpu-benchmark-runbooks.md#gpu-preview-qualification-page)
lists the steps.

| Parameter   | Effect                                                    |
| ----------- | --------------------------------------------------------- |
| `qualify=1` | Loads the recorder and installs `window.gpuQualification` |
| `tag=1`     | Draws the optical frame tag from the first frame          |
| `log=1`     | Enables detailed logging from page start                  |

Each parameter accepts `0` or `1`. Any other value stops the page with an error.
Without `log=1`, detailed logging starts off.
`gpuQualification.setTag(enabled)` and `gpuQualification.setLogging(enabled)`
switch the tag and detailed logging separately without a reload.
A tag change takes effect at the next draw. `snapshot()` returns the log as
plain JSON with `capacity`, `overflowed`, `startedAtMonoMs`, `timeOrigin`,
build identity, adapter and display details. `clear()` empties the rows and
removes the pending and completed throughput timing. It does not change the
logging switch or restart the pointerdown ordinal.

The [recorder](../../web/src/qualify/log.ts) exports two fields independently
of detailed logging. All monotonic timestamps are in milliseconds on the
`performance.now()` clock. `domTimeStamp` is the DOM `event.timeStamp` on
the same clock.

- **`throughput`** holds the latest completed Resume-to-tick-60 pair since
  `clear()`, or `null` if there is none. Its fields are `resumeMonoMs`,
  `tick60MonoMs`, `epoch`, `resumeTick` and `tick60`. Each Resume starts a
  new attempt. The endpoint is the first successful `advance` publication
  in the same epoch that reaches `resumeTick + 60`. Pause, Reset, a hidden tab,
  an epoch change or a terminal failure cancels a pending attempt. Switching
  detailed logging does not cancel it. A completed pair can still be present
  if a failure occurs after it.
- **`failures`** lists terminal step and draw failures. Each row has `monoMs`,
  `kind` (`step` or `draw`) and `detail`, limited to 1024 UTF-16 code units.
  A skipped draw and an expected stale advance rejection due to Reset are not
  terminal failures. Reject a run with any terminal failure even if its other
  records meet the limits.

The four detailed tables are:

- **Publications** log `epoch`, `stateRevision`, completed `tick` and
  `acceptedTimeS` at each status publication. The kind is `start`, `advance`,
  `paint`, `probe`, `reset`, `pause` or `resume`.
- **Draws** log the result of each completed `render()` call. A `presented`
  draw logs `drawSeq`, `epoch`, `stateRevision`, `tick` and `tagged`. A draw
  that `render()` declined logs `skipped`. A presented draw with no stamp
  logs `unstamped`. The page reads draw stamps only during detailed logging.
- **Inputs** log one row for each paint command: `inputId`, `segment`,
  `domTimeStamp`, `acceptedMs` and `queueDepth`. The `command` object copies
  the queued cell `x` and `y`, `radius`, `material` (`water` or `air`) and,
  for a drag segment, `from: {x, y}`. A prequeue refusal has `command: null`.
  A commit adds `commitTick`, `commitMs` and `commitRevision`. A refused input
  or a failed commit logs `rejected` with a reason. Reset, an epoch change or
  an earlier failed commit can remove a queued command. That command logs
  `discarded` and has no commit.
- **Controls** log the Resume, Pause, Reset and hidden-tab handlers when
  they start. A pointer-triggered control logs the `inputId` of the triggering
  `pointerdown`. A keyboard activation or other control without a matching
  pointerdown logs `inputId: null`.

`inputId` counts every `pointerdown` event on the page, from 1, after the
recorder loads, even when detailed logging is off. Number the HID clicks the
same way, starting with the first click after page load. Count setup clicks
and clicks on Pause, Resume and Reset. Send no other pointer input to the
page during a series. A drag keeps the `inputId` of its `pointerdown` for every
segment. The Paint at cell button logs `inputId` 0 for its paint command.

Each detailed table and the failure list hold up to `capacity` rows (32,768).
If a table runs out of rows, the recorder sets `overflowed` and freezes the
detailed tables. Throughput timing continues. Failure capture continues until
the failure list is full. No table wraps. Reject an overflowed run and retain
its export. Call `clear()` before you enable detailed logging again.

The optical tag is the reflected Gray code of the low 32 bits of `drawSeq`.
`drawSeq` starts at 1 and counts each presented draw. Reset does not restart
it. Bit `i` is a square of 4 × 4 scene cells in row `i / 16` and column
`i mod 16`. Bit 0 has its top left cell at scene cell `(408, 258)`, with the
origin at the top left. The bits cover x 408 to 471 and y 258 to 265. A set bit
is white and a clear bit is black. A black border one scene cell wide surrounds
the bits. The tag is outside the brush regions. The scene draw call draws it in
the same render pass.

## Check simulation quality

Use commit `a08ee18b89718e79c5c1cb134f52b00df6e72251` as the baseline.
Its browser profile uses 512 PCG iterations, pressure residual and divergence
limits of `1e-5`, 256 transport closure rounds, and coarse completion batches
of 16. Freeze the candidate settings before measurement. Retain the `1e-5`
cell-volume closure gate, the 0.5 transport CFL limit, the donor budgets and the
transaction checks in the [E08 acceptance contract](../plans/fluid-gpu-redesign/plan.md#candidate-error-budgets-on-7-october-2026).

Log the seed at tick 0 before every timed interval. Replay the `committed` input
rows from the measured epoch on both builds. Use the recorded `command`, not the
scheduled pointer coordinates. Apply each command at its `commitTick` in original
row order. Use the direct point or stroke operation between ticks. A stroke
starts at `from` and ends at `(x, y)`. Check the committed command against the
planned fixture before scoring. A replay of a mismapped command does not fix a
run. Compare fields at tick 60 in short replays and tick 300 in active replays.
Also compare the fields at each active run's final captured tick if it differs
from 300.

After the wall window, stop at the first idle, completed-tick boundary. Capture
the committed state with its stamp. Match that stamp and field payload to the
same-build replay before scoring the reference comparison. Keep the checkpoint
readback outside the timed interval.

| Property                                      | Limit                                           |
| --------------------------------------------- | ----------------------------------------------- |
| Relative liquid, carrier and marker drift     | At most `1e-5` after accounting for painting    |
| Mean absolute liquid volume-fraction error    | At most `1e-3` over nonwall cells               |
| Liquid centroid distance from the reference   | At most one cell                                |
| Face-velocity RMS error against the reference | Less than `0.01 × sqrt(2 × 9.80665 × 1.42)` m/s |

Evaluate liquid and carrier marker inventories separately. For each inventory,
subtract the net mass change from paint commands from the measured change.
Divide the absolute difference by the expected inventory after painting.
An expected zero inventory must stay zero. Require
finite fields, nonnegative amounts, exact hydrostatic rest, visible Water
motion and atomic rejection. Use the [sustained browser GPU checks](../../web/tests/browser/gpu-interactive.ts)
for checkpoint, visibility and stability checks. Keep their extra reads and the
[benchmark pacing diagnostics](../../web/benchmarks/gpu-pacing.ts) outside the
scored timing runs.

Keep the run manifests, browser logs, accepted stamps, numerical checkpoints
and per-run results under `artifacts/validation/`. For Stage 2, include the raw
camera frames, HID input log and clock bounds. Link the Stage 1 evidence from
XER-64 and the Stage 2 evidence from XER-98. Report local, merged and deployed
runs with their own build identities and results.
