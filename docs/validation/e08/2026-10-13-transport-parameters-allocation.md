# E08 record: transport parameter and allocation comparison

This record supports the rejection of one packed transport parameter buffer,
which was 3.73% slower, and the retention of allocation tracing in the browser
benchmark. The runtime control is merged PR #24 main
`372d6ffeb023559549213ccb9a18ee5a6d676a87`. The retained benchmark source is
`5518341c6ee232b3160d115912bf23e13ff9b880`, and the restored WASM SHA-256 is
`cf21b7c670e68b15197cb0df5635e3c1d201a64c5e7ab9bde88af84127b4c48d`. The scope is
the native transport fixtures, browser runs on an Apple `metal-3` adapter with
Chrome 155 and full pinned CI.

## Transport parameter and allocation comparison on 13 October 2026

Runtime control remains merged PR #24 main `372d6ff`. The temporary candidate
packs seven immutable 32-byte records into one per-encode uniform buffer.
Each record offset uses the effective device alignment; each shader binding
still exposes exactly 32 bytes. Parity variants and donor-budget axes retain
all original values. No cache, in-flight overwrite, queue write, shader change,
new physical owner or acceptance-limit change is introduced.

All twelve enabled native transport fixtures pass. The same sequential browser
protocol uses the frozen qualified main WASM, identical fixture and tracing
code, Chrome 155 and the nonfallback Apple `metal-3` adapter. Complete fields,
accepted time, substeps, attempts, retries, readback bytes, pressure observations,
dispatches and workgroups match across warm-up, repeated runs, trace and 300
ticks. The one- and five-second hashes match the packed checkpoint above.

| Profile                  | Three wall-second durations for one model second | Mean    |
| ------------------------ | ------------------------------------------------ | ------- |
| Seven-buffer reference   | 13.9756, 14.1971, 14.2833                        | 14.1520 |
| Aligned one-buffer trial | 14.6046, 14.6065, 14.8287                        | 14.6799 |

The three-run mean is 3.73% longer, so the trial does not establish a repeated
duration reduction and is rejected. Its separate 300-tick run takes 35.1747
wall seconds for five model seconds, versus 35.6063 for the reference. That
single sustained result does not override the repeated-run retention gate.
All parameter-packing engine changes are removed. Both report `targetMet: false`.
No failed gate is loosened.

### Retained allocation measurements

The [browser benchmark](../../../web/benchmarks/gpu-browser.ts) now records
`GPUDevice.createBuffer` calls and requested sizes, grouped by label, only during
its separate instrumented trace. Its three throughput runs remain uninstrumented.
The wrapper restores the original method after the trace, including failure.
These are cumulative API allocations, not peak resident memory, allocation
durations or exclusive GPU time. They do not establish visible FPS.

In the 60-tick reference trace, 888 transport candidates allocate 6,216 parameter
buffers and 12 buffers per candidate for physical outputs, status and scratch.
The parameter trial reduces those 6,216 allocations to 888, but alignment raises
parameter bytes from 198,912 to 1,392,384. Total API calls fall from 48,012 to
42,684, while cumulative requested bytes rise from 26,349,160,368 to
26,350,353,840. Transport physical/scratch buffers alone request a cumulative
14,299,822,752 bytes in the reference. This identifies repeated large temporary
allocations for investigation; it does not prove they dominate runtime.

The next bounded optimization should inspect transport/momentum scratch
ownership and reuse at the existing transaction owner. Preserve detached
candidates, one live state owner, queue ordering, rejection isolation and reset
semantics. Measure actual duration, live memory and frame/input pacing before
retaining any reuse scheme. The user's final goal is 60 displayed FPS, accepted
simulation time following wall time and physically credible material behavior.
Current measurements qualify neither that target nor full-sandbox physics.

Protocol, frozen source/patch, WASM, native logs and `comparison.json` remain in
`artifacts/xer-64/transport-parameters/`. Browser reports are
`artifacts/validation/browser/parameters-reference-2026-10-13/result.json` and
`parameters-candidate-2026-10-13/result.json`. Required 3,600-tick candidate rest
qualification, other adapters, RTX and deployment are not run for the rejected
parameter trial. Final checks cover the restored main engine and the retained
benchmark measurement.

### Final restored-runtime verification

Retained benchmark source is `5518341c6ee232b3160d115912bf23e13ff9b880`, based on merged main
`372d6ffeb023559549213ccb9a18ee5a6d676a87`. There are no retained engine changes.
Full pinned `mise run ci` passes: 489 TypeScript tests, 200 ordinary Rust tests,
formatting, lint, types, builds, reporting, generated freshness and docs.
All twelve native transport GPU fixtures pass again after restoration.
Logs are `artifacts/xer-64/transport-parameters/final-qualified-ci.log`
and `restored-native.log`.

A final required-hardware benchmark runs the retained tracing code and restored
runtime with pinned Bun 1.3.12, Chrome 155 and the nonfallback Apple `metal-3`
adapter. It reproduces the 48,012 calls and 26,349,160,368 cumulative requested
bytes, identical complete fields and unchanged accepted-time/accounting gates.
Its independent durations are 14.8050, 14.8336 and 15.2721 wall seconds for one
model second. The fresh 300-tick run advances five model seconds in 37.7919 wall
seconds. These final control measurements are separate from both paired trials;
`targetMet` stays false and visible 60 FPS remains unqualified.

The command is
`mise exec -- bun web/scripts/test-browser.ts artifacts/validation/browser/allocation-final-2026-10-13 --require-gpu --benchmark-gpu`.
The restored WASM SHA-256 is
`cf21b7c670e68b15197cb0df5635e3c1d201a64c5e7ab9bde88af84127b4c48d`,
identical to the previously qualified PR #24 runtime. No new full-scene or
cross-device qualification is claimed for the benchmark instrumentation.
