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
4. Set `CHROME_BIN` to the test Chrome when Chrome is not at its default path.

## GPU browser benchmark

```text
mise run bench:gpu artifacts/validation/browser/<new-benchmark-run>
mise run test:browser artifacts/validation/browser/<new-qualification-run> --require-gpu --sustained-gpu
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
the complete-field validation.

## GPU preview qualification page

The [qualification protocol](p1-m3-e08-qualification.md#instrumentation-switches)
defines the URL switches and the log records.

1. Run `mise run preview`. It builds the production application and the WASM
   runtime and serves `web/dist/` on port 4173.
2. Open `http://localhost:4173/gpu.html?qualify=1&log=1` in the headed test
   Chrome. Add `&tag=1` for runs that need the optical tag.
3. Reload the page before each series, so that the first HID click gets
   `inputId` 1. Send no other pointer input after the reload.
4. Between runs, switch the paired controls in the DevTools console with
   `gpuQualification.setTag(true)` or `false`, and
   `gpuQualification.setLogging(true)` or `false`. Close DevTools during
   timed intervals.
5. After each run, run `copy(JSON.stringify(gpuQualification.snapshot()))`
   and save the clipboard as `browser-log.json` in the new run directory.
   Reject the run if `overflowed` is true. Then run `gpuQualification.clear()`.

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
