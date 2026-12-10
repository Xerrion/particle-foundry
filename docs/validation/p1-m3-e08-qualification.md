# Qualify the experimental GPU scene

[XER-96](https://linear.app/xerrion/issue/XER-96) defines this protocol for
[XER-98](https://linear.app/xerrion/issue/XER-98). It covers the Water-brush
workload in the experimental `/gpu.html` scene at 480 × 270 and 1×.
The [shared gameplay target](../plans/fluid-gpu-redesign/plan.md#final-gameplay-target-clarified-on-13-october-2026)
defines full-sandbox acceptance. The [E08 evidence](p1-m3-e08.md) records
executed runs. This protocol records test conditions and limits.

## Baseline and warm-up

Use the Windows 11 build 26200 workstation with the discrete RTX 5070 Ti
(PCI `10de:2c05`) from the [XER-97 comparison](p1-m3-e08.md#coarse-pressure-completion-batching-on-24-october-2026).
Use headed Google Chrome Stable with a clean profile and the production build.
Require a foreground tab and a hardware WebGPU adapter on the RTX.
Use one 1920 × 1080 display at fixed 120 Hz, with variable refresh and HDR off.
Set OS scaling and browser zoom to 100%. Keep the entire canvas and controls
visible throughout each run.

Before calibration, lock the exact Windows revision, GPU driver, Chrome build,
display model and mode, browser flags, input device, capture setup, and input
schedule in the run manifest. Record the adapter and browser-reported backend.
Keep these settings constant across reference, candidate, and calibration runs.
Record the commit, build and WASM hashes, and solver settings for each build.
A changed host, display mode or browser requires a fresh calibration and series.

Before each run, complete 10 untimed ticks of the seeded Water fixture using
the same browser path. Pause and wait for idle. Reset to a fresh epoch with
zero time, zero velocity and the default pool. Apply a single radius-4 Water
click at cell `(240, 100)` while paused. Wait for the rendered seed and confirm
that the Water commit leaves the accepted clock at zero. Use cell centers
mapped through the actual canvas bounds for all pointer inputs.

## Run order and acceptance windows

1. **Short throughput, three runs.** Resume from the prepared seed and record
   the monotonic wall interval from the Resume handler to publication of
   completed tick 60. Use the normal preview scheduler and rendering path.
   Record only start and accepted-progress times. Disable optical frame tags,
   profiling, trace capture and checkpoint readback inside the timed interval.
   Each run must accept at least one model second per wall second.
2. **Active interaction, three runs.** Start from the same prepared seed and
   measure one continuous five-wall-second interval from the Resume handler.
   Require at least 300 completed ticks and five accepted model seconds within
   that interval. Keep rendering and simulation active throughout. Dispatch
   ten radius-4 Water clicks at 0.5, 0.9, 1.3, 1.7, 2.1, 2.5, 2.9, 3.3, 3.7 and
   4.1 wall seconds after Resume. Allow at most 10 ms of input-generator jitter.
   Use cells `(80 + 32i, 80)` for integer `i` from 0 to 9. Record the
   completed tick at which each paint command commits. Gate actual display
   cadence and brush response on these same runs.
3. **Controls, three runs.** Start from the same seed. Send Pause, Resume, then
   Reset at 1-second intervals after the initial Resume. Record a visible
   paused state and a stopped clock, followed by resumed progress. Reset must
   publish a fresh epoch and its seed. A callback captured before the epoch
   change must leave the new epoch untouched. Run these checks outside the
   active interval so deliberate pauses cannot mask throughput or stalls.

Use the elapsed wall window and the accepted state stamps from the live scene.
Log `epoch`, `stateRevision`, completed tick and `acceptedTimeS` at publication.
For threshold crossings, use the actual publication time and account for clock
uncertainty. Any step failure, lost paint command or hidden tab fails the
applicable run. A capture fault invalidates a run. Keep its artifacts and reason
before repeating it.

The [current preview](../../web/src/gpu-main.ts) accepts Water brush input from
real pointer events while the simulation advances. A bounded queue holds at most
64 paint commands. A full queue rejects new input and shows a message. The page
commits queued commands in input order after the next completed outer tick.
The Rust owner refuses paint inside an outer tick. Reset discards commands from
the old epoch. Pause finishes the open outer tick before it stops the clock.
A paused click at a completed tick still commits at once, so it can seed the
fixture. The measured active run is still pending. No active gate result exists.

## Measure the physical display

Use an external camera with a verified timebase at 240 samples per second or
faster. Capture the canvas and an LED synchronized to the physical input switch.
Use a constant exposure and retain original frame timestamps. Drive the clicks
through a physical USB HID device. Record the input time and use the same event
ID for the browser log. Flash the LED with timestamped timer pulses before
and after the series. Map the camera samples to the input timer with those
pulses. Use timestamped round trips to map the browser monotonic clock to the
same timer. Record both clock bounds and their drift.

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
and final gaps as well as the gaps between displayed frames. Run three paired
short controls with the tag and added logging enabled and disabled. If the
median absolute paired change in wall duration exceeds 2%, revise the capture
setup and repeat calibration before scoring.

For the brush, use the first Water-colored change in the target brush footprint.
Compare those pixels to the immediately preceding scene frame and match the
change to the accepted command. Use the visible Pause or Resume state and the
first reset seed for controls. Measure command latency from the input event's
DOM timestamp to published command acceptance on the browser monotonic clock.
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

## Check simulation quality

Use commit `a08ee18b89718e79c5c1cb134f52b00df6e72251` as the baseline.
Its browser profile uses 512 PCG iterations, pressure residual and divergence
limits of `1e-5`, 256 transport closure rounds, and coarse completion batches
of 16. Freeze the candidate settings before measurement. Retain the `1e-5`
cell-volume closure gate, the 0.5 transport CFL limit, the donor budgets and the
transaction checks in the [E08 acceptance contract](../plans/fluid-gpu-redesign/plan.md#candidate-error-budgets-on-7-october-2026).

Commit fixture paint commands between completed outer ticks. Replay the
recorded commands on both builds in the same order at the same completed ticks.
Use the reference scene's direct paint operation between tick calls for this
offline comparison. Compare fields at tick 60 in short replays and tick 300
in active replays. Also compare the fields at each active run's final captured
tick if it differs from 300.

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

Keep the run manifests, raw camera frames and input log, time bounds, accepted
stamps, numerical checkpoints and per-run gate results together under
`artifacts/validation/`. Link the evidence from XER-98. Report local, merged
and deployed runs with their own build identities and results.
