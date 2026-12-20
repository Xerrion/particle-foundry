# GPU benchmark runbooks

This page tells you how to run the browser measurements for the experimental
GPU scene. It does not record results. The [E08 evidence](p1-m3-e08.md) owns
executed runs, measured values and their limits. The
[qualification protocol](p1-m3-e08-qualification.md) owns the acceptance
requirements.

## Before every run

1. Run the commands from the repository root.
2. Give each run a new directory with the form `artifacts/validation/<group>/<new-run>`.
   [`evidence-output.ts`](../../web/scripts/evidence-output.ts) rejects other
   paths and never overwrites a prior run.
3. Use a machine with a real GPU adapter. The benchmark runners reject a fallback
   or unidentified adapter.
4. For the automated browser runners, set `CHROME_BIN` if Chrome is not at its
   default path.

## GPU browser benchmark

```text
mise run bench:gpu artifacts/validation/browser/<new-benchmark-run>
mise run test:browser artifacts/validation/browser/<new-sustained-run> --require-gpu --sustained-gpu
```

Run these commands one after the other. Both use the isolated test server in
[`test-browser.ts`](../../web/scripts/test-browser.ts) and share its port.

`bench:gpu` builds the WASM runtime and runs `test-browser.ts` with
`--require-gpu --benchmark-gpu`. The owning
[benchmark](../../web/benchmarks/gpu-browser.ts) places one Water disk at
(240, 100) with radius 4 in the 480 x 270 scene. It runs a 10-tick warm-up,
three fresh 60-tick runs, a separate instrumented dispatch trace and one
300-tick run. Each run renders after each advance and includes the final queue
probe. Checkpoints stay outside timing.

`status: pass` means that the executed checks passed. `targetMet` reports
separately whether the three 60-tick runs and the 300-tick run reach real time.
The dispatch trace counts encoded work. Its duration is excluded from
`targetMet`. [`gpu-checkpoint.ts`](../../web/benchmarks/gpu-checkpoint.ts) owns
the complete-field validation. Neither command replaces the scored production
preview series or measures displayed FPS or physical input latency.

## GPU preview qualification page

### Equipment readiness

1. Prepare one host, hardware WebGPU adapter, stable headed browser with a
   clean profile, and fixed-refresh display. Use the
   [protocol's configuration requirements](p1-m3-e08-qualification.md#baseline-and-warm-up).
   Check that the entire canvas and all controls fit at the required zoom.
   Record the display's native and active modes, OS scaling, and browser
   device pixel ratio. Keep the recorded configuration fixed across calibration,
   candidate and reference runs. A configuration change requires fresh
   calibration and a complete new series.
2. Use an external camera with a verified timebase at 240 samples per second
   or faster. Frame the canvas, optical tag, controls and input LED together.
   Lock exposure and check that the tag is readable. Retain the original
   frame timestamps.
3. Use a physical USB HID device that can send the scheduled pointer clicks,
   light the LED at the physical switch event, and log input times and IDs.
   Check that the HID log counts every click on the page, including setup
   and controls.
4. Follow the [physical capture and calibration steps](p1-m3-e08-qualification.md#measure-the-physical-display).
   Check that the camera resolves consecutive display scans. Use timestamped
   LED pulses before and after the series and timestamped browser round trips
   to align both clocks to the input timer. Retain the clock bounds and drift.

If any required equipment is missing or calibration cannot meet the protocol,
report the scored series as blocked. Keep smoke checks and uncalibrated runs
separate and label them as diagnostics. Screenshots, screen recordings,
browser timestamps and draw records cannot replace calibrated physical capture.

### Preview and browser logs

The [qualification protocol](p1-m3-e08-qualification.md#instrumentation-switches)
defines the URL switches and the log records. Follow its
[run order](p1-m3-e08-qualification.md#run-order-and-acceptance-windows) on the
recorded configuration.

1. Run `mise run preview`. It builds the production application and the WASM
   runtime and serves `web/dist/` on port 4173.
2. In the clean browser profile, open
   `http://localhost:4173/gpu.html?qualify=1&tag=1&log=1` in the foreground.
   Use the printed preview port if it differs. Record the hardware adapter
   and backend used by the page. Reload before each series so the first HID
   click gets `inputId` 1. Wait for the scene to load before that click.
   Use the HID device for all page clicks, including setup and controls.
3. For each run, warm up and wait for Pause to finish. Run
   `gpuQualification.clear()` before Reset and seeding. Enable detailed
   logging for seeding so the export includes the seed command. Use the
   cell-center click from the [protocol](p1-m3-e08-qualification.md#baseline-and-warm-up).
4. Set the switches before Resume. For scored short runs, use `false` in
   both `gpuQualification.setTag(false)` and `gpuQualification.setLogging(false)`.
   For each overhead pair, use `true` for both switches in one run and
   `false` for both in the other. Use `true` for both during active and
   control runs. Close DevTools during every timed interval.
5. After the run, pause if needed and wait for the open tick to finish. Run
   `copy(JSON.stringify(gpuQualification.snapshot()))` in DevTools. Save the
   clipboard as `browser-log.json` in the new run directory. Keep the export
   even if the run fails. Reject it if `overflowed` is true or `failures` is
   nonempty. For scored paint and control events, join `inputs` and `controls`
   to the HID log by `inputId`.

Use `throughput.tick60MonoMs - throughput.resumeMonoMs` for each short wall
duration, including both arms of the overhead pairs. Require a nonnull pair
from the run's seeded epoch with `resumeTick: 0` and `tick60: 60`. Use the off
duration as the denominator for each absolute paired percentage change.

Keep `browser-log.json` with the run manifest, raw optical and HID records,
clock bounds, checkpoints and per-run gate results. Follow the protocol's
[evidence requirements](p1-m3-e08-qualification.md#check-simulation-quality)
and link the complete series from XER-98. Report results only for the
configuration and build measured.

## macOS M5 headed Chrome smoke

This optional functional check exercises the production preview with hardware
WebGPU on an Apple M5-family Mac. It does not score performance or substitute
for the [qualification series](p1-m3-e08-qualification.md) on any configuration.

1. Run `mise run preview`. Use headed Google Chrome on the Mac. Before
   navigation, use the Chrome DevTools Protocol command
   `Page.addScriptToEvaluateOnNewDocument` to observe the initial
   `navigator.gpu.requestAdapter()` result. Follow the
   [browser benchmark's adapter observer](../../web/benchmarks/gpu-browser.ts).
   Record the returned `GPUAdapter.info` without changing the adapter or
   request options.
2. Open `http://localhost:4173/gpu.html?qualify=1&tag=1&log=1` in the
   foreground. Use the printed preview port if it differs. Require
   `BrowserWebGpu` in `gpuQualification.snapshot().scene.backend` and Apple
   hardware with `isFallbackAdapter: false` from the page's actual request.
   Record the macOS and Chrome builds, Mac chip, revision and build identity
   in a fresh directory under `artifacts/validation/macos-smoke/`.
3. While the status is **Simulating**, click the canvas above the default
   pool with the radius-4 Water brush. Check for visible Water at the brush
   location and later tick progress. Check that the input row records the
   mapped Water command and a commit in the current epoch. Capture the scene
   with the black-and-white tag visible near the lower-right corner.
4. Click **Reset scene** without reloading. Check for the default seed and
   a higher epoch. Export the same page's browser log. The first `presented`
   draw in the new epoch must have `tagged: true` and `tick: 0`. Its `drawSeq`
   must exceed that of the last presented draw in the old epoch. No subsequent
   presented draw may return to the old epoch.
5. Save the browser log, adapter evidence and screenshots before and after
   Reset in the run directory. Fail the check on a terminal step or draw
   failure, recorder overflow or visible preview error. If you cannot
   identify the hardware adapter, report the check as unverified.

## Transport activity measurements

`mise run bench:gpu-activity artifacts/validation/gpu-activity/<new-run>` builds
and runs the isolated browser investigation. Its default fixture is the Water
radius-4 brush: ten warm-up ticks, three fresh 60-tick throughput runs and three
fresh pacing runs. Select `--fixture rest`, `brush` or `dense`. Use `--mode activity`
for sampled closure counters or `--mode profile` for sampled GPU timestamps and
host costs. Diagnostic modes run separately from baseline timing. An existing
frozen WASM can use `mise exec -- bun web/scripts/run-gpu-activity.ts` with the
same arguments. This avoids a rebuild of the runtime.

### Water-line fixtures

The water-line fixtures compare spaced disks (`water-line`), flat controls
(`flat-line`, `flat-line-thin`), one-cell translations (`water-line-shift`,
`flat-line-shift`), dense point painting (`continuous-line`) and one swept segment
(`stroke-line`). [`fixtures.ts`](../../web/benchmarks/gpu-activity/fixtures.ts)
defines their exact geometry. Paint enqueue and queue completion measurements
are separate from the advancing-scene timer. The
[brush stroke record](e08/2026-10-14-continuous-gpu-brush-strokes.md)
identifies which controls were executed and records their limits.

### Owning modules

[`gpu-activity.ts`](../../web/benchmarks/gpu-activity.ts) owns the browser experiment.
Its modules under [`gpu-activity/`](../../web/benchmarks/gpu-activity/) own fixtures,
timing, shader observation and cost sampling. The observer pins the original
pair shader and preserves its physical arithmetic. It checks complete face visits
before it reports activity. [`gpu-checkpoint.ts`](../../web/benchmarks/gpu-checkpoint.ts)
shares complete-field validation with the GPU browser benchmark.
[`run-gpu-activity.ts`](../../web/scripts/run-gpu-activity.ts) owns the isolated Chrome
process, the loopback result receiver and the fresh evidence directory.

### Profile mode and the pressure journal

Profile mode also records bounded, ordered host spans and GPU timestamp samples
through [`profile.ts`](../../web/benchmarks/gpu-activity/profile.ts). The scene-owned
[pressure journal](../../engine/crates/sim-gpu/src/pressure/journal.rs) copies the
existing 32-byte pressure status after each map. It records candidate identity,
batch, raw status words, map timing and the final candidate outcome.

1. Diagnostics are disabled by default.
2. Enable, drain and disable operations pass through the engine adapter and require an idle session.
3. Drain before you disable. Reset clears the configuration and the record.

The journal adds no simulation dispatch or readback. Each journal retains its
prefix up to the requested capacity and reports dropped events. A failed profile
run retains the available diagnostic prefix and the original failure.

### Trace export

[`timeline.ts`](../../web/benchmarks/gpu-activity/timeline.ts) exports
`profile-trace.json` for Chrome or Perfetto. Host spans and browser pressure maps
use `performance.now`. Sampled shader timestamps have an independent origin.
Their horizontal positions do not measure GPU-completion-to-host delay.

Use `--browser-trace --browser-trace-seconds 120` for an optional CDP capture.
[`browser-trace.ts`](../../web/scripts/browser-trace.ts) attaches only to the newly
launched isolated browser. It starts tracing before navigation. It writes
`browser-trace.json` and capture metadata. Its prefix buffer is 32 MiB, its
output limit is 128 MiB and its duration limit is 1 to 300 seconds. Check the
metadata for loss or early stop. Browser tracing adds overhead in every mode.
A traced baseline counts as diagnostic. Load the browser trace in Chrome
DevTools Performance or Perfetto. Load the custom profile trace separately.

### Measurement limits

Each mode requires positive identification of a hardware adapter. Baseline
timing has no WebGPU instrumentation. Reset, paint and full checkpoint transfers
stay outside timing. The final queue-completion probe stays inside. Render
submissions and callback intervals do not qualify displayed FPS. Activity
counters do not establish safe sleeping or a measured optimization gain. The
`gpu-activity` Vite mode includes the diagnostic page only in its isolated build.
The normal application build does not include it. The
[transport activity record](e08/2026-10-14-transport-activity-investigation.md)
and the [pressure profiling record](e08/2026-10-14-pressure-convergence-profiling.md)
contain the recorded protocol and results.
