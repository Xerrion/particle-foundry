# E08 record: RTX pressure and transport comparison

This record supports the rejection of cheaper pressure and closure settings,
which failed the velocity comparison limit, and the retention of true-residual
reuse with byte-identical fields. The base is
`1f7457d250acb68e83c51b1eff1549c77bf4c92d`, the retained engine source is
`e45b01fd9bc5c8fa66eb950751cfed7835898a8a` and the final benchmark source is
`adcfd913c6a4eb77ae27e00e39a8ead97b93e253`. PR #19 merged at
`2077d8a3d8a365f0dff21038a1b9384f136e1471`. The scope is an NVIDIA GeForce RTX
5070 Ti with driver `615.71.09` and Chrome for Testing `155.0.8059.39` on Linux,
plus full pinned local CI. Native Metal checks were not run.

## RTX pressure and transport comparison on 7 October 2026

The user resumed XER-64 after merging PRs #18, #14 and #17. The base is
`1f7457d250acb68e83c51b1eff1549c77bf4c92d`. Retained engine source is
`e45b01fd9bc5c8fa66eb950751cfed7835898a8a`. This checkpoint compares cheaper
pressure and closure settings, records their errors, and retains only reuse of
an already computed true pressure residual. It does not meet the real-time target.

### Device, workload and comparison limits

These runs use an NVIDIA GeForce RTX 5070 Ti, driver `615.71.09`, and Chrome
for Testing `155.0.8059.39` on Linux. The actual scene adapter request reports
`vendor: nvidia`, `architecture: blackwell`, and `isFallbackAdapter: false`.
wgpu's browser identity omits the vendor and device IDs, so the benchmark also
records the original adapter response. Historical Apple measurements above
remain separate.

Compute and canvas initialization now share a high-performance adapter
preference. The browser retries an unavailable adapter once. This headless
Chrome returns null on its first request, including when that request specifies
high performance, and succeeds on its second request. Both the baseline and
candidate binaries contain this common startup change. The comparison baseline
is therefore merged main with the adapter patch, not an unmodified main binary.
The surface still creates the scene and renderer on one compatible device.

Each run resets the 480 x 270 rest seed, paints Water radius 4 at `(240,100)`,
and completes 60 outer ticks. A separate ten-tick brush run warms the pipelines.
Every advance has a budget of eight accepted substeps and renders committed
progress. The timer includes a final 16-byte probe that waits for the last
render submission. Explicit before/after checkpoints are outside the timer.
All field comparisons use the same accepted model time, one second.

The [candidate budgets](../../plans/fluid-gpu-redesign/plan.md#candidate-error-budgets-on-7-october-2026)
were recorded before qualification. The trials retain the `1e-5` volume gate,
0.5 transport CFL gate, donor budgets, nonnegative quantities and finite-value
checks. Pressure-only uses a 256-iteration cap and `1e-4` final pressure limits.
Transport-only uses 32 closure rounds plus residual reuse. Combined uses both
changes. These trials are not deployed quality profiles.

| Configuration                      | PCG cap / limits | Closure rounds | Wall seconds per model second | Face-velocity RMS difference, m/s |
| ---------------------------------- | ---------------- | -------------- | ----------------------------- | --------------------------------- |
| Reference                          | 512 / `1e-5`     | 256            | 32.2720, 29.8549, 30.2022     | 0                                 |
| Pressure-only                      | 256 / `1e-4`     | 256            | 19.6873                       | 0.0695555                         |
| Transport-only with residual reuse | 512 / `1e-5`     | 32             | 28.6788                       | 0.0699412                         |
| Combined with residual reuse       | 256 / `1e-4`     | 32             | 17.1101                       | 0.0704387                         |
| Recursive-residual trial           | 512 / `1e-5`     | 256            | 30.3097                       | 0.0881344                         |
| Retained true-residual reuse       | 512 / `1e-5`     | 256            | 29.5870, 29.5895, 29.9085     | 0                                 |

The reference mean is 30.7764 seconds; retained reuse averages 29.6950 seconds,
about 3.5% less in these three-run samples. This small timing difference is not
a general device-performance guarantee. The fastest trial remains more than
17 times slower than real time. Transport-only and combined include residual
reuse, so their changes are not pure closure-round comparisons.

All trials preserve finite and nonnegative checkpoint quantities and remain
within `1e-5` relative inventory drift. Their pressure/transport approximations
fail the velocity comparison limit of 1% of `sqrt(2 * 9.80665 * 1.42)` m/s.
Pressure-only, transport-only and combined respectively have mean absolute
liquid-fraction differences of `7.90544e-4`, `9.50380e-4`, and `8.28109e-4`
over nonwall cells. Their liquid centroids differ by less than 0.006 cells.
Their liquid L1 field differences are 0.0967, 0.1163 and 0.1013 kg, compared
with 0.049 kg added by the brush. Bulk averages alone are insufficient evidence
of interaction accuracy. The recursive trial also adds retries without a useful
throughput improvement. These trial settings were removed from the application.

### Retained behavior and reproducible measurement

[`reduce_cached`](../../../engine/crates/sim-gpu/shaders/pressure_pcg.wgsl) reads
the true residual written by the immediately preceding preconditioner dispatch.
The [pressure loop](../../../engine/crates/sim-gpu/src/pressure/solve.rs) uses it
for the iterative reduction. Final acceptance still independently recomputes
the true stencil residual and corrected face divergence. Pressure settings,
transport rounds, retry bounds, rejected-candidate isolation and time accounting
remain unchanged.

All three retained and all three reference field payloads are byte-identical:
SHA-256 `d040104bc6c34405edbc90b32016ce43b7f2ceb4364fbfca28f885dd8682fe9d`.
Each run has 858 accepted substeps, 867 attempts and nine refinement retries.
Accepted readback is 256,088 bytes; rejected attempts add 5,076 bytes. The final
queue probe adds 16 bytes. Two explicit checkpoints each read 3,631,800 field
bytes, outside the timer. The unchanged final inventory drift is at most
`4.46093e-7`, and the maximum relative cell-volume error is `1.17224e-6`.

The first separate dispatch trace records 2,371,305 dispatches, including
1,454,080 bounded pressure-PCG dispatches and 893,877 transport dispatches.
These are encoded-work counts, including batch padding. They are not exclusive
GPU shader timings. The instrumented run is excluded from the throughput target.

The owning [benchmark](../../../web/benchmarks/gpu-browser.ts) now runs the warm-up,
three uninstrumented one-second workloads, a separate dispatch trace and one
300-tick workload. Its `status: pass` means the executed checks passed;
`targetMet` separately reports whether all four uninstrumented runs reach real
time. It rejects an unidentified or software fallback adapter. Run these browser
commands sequentially because they share isolated test-server ports:

```text
mise run bench:gpu artifacts/validation/browser/<new-benchmark-run>
mise run test:browser artifacts/validation/browser/<new-qualification-run> --require-gpu --sustained-gpu
```

Set `CHROME_BIN` to the test Chrome when it is not installed at the default path.
For this Linux headless NVIDIA device, the test-only wrapper uses `--enable-gpu`,
`--use-angle=vulkan`, `--enable-features=Vulkan`, `--disable-vulkan-surface`, and
`--enable-unsafe-webgpu`, following
[Chromium's headless GPU guidance](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/gpu/using-gpu-hardware-in-headless-chrome.md).
It uses a fresh temporary profile and does not change the user's browser.

Exploration binaries, checkpoints, comparison results, source snapshots and
failed trials remain under `artifacts/validation/gpu-performance-2026-10-07/`.
The retained WASM SHA-256 is
`fbb0263080981fbfced19702c8ad0b7e0838b7050dc790ef14f41617cc52d6bd`.
The first benchmark trace is in
`artifacts/validation/browser/gpu-cached-benchmark-2026-10-07/result.json`.

The final production-bundled benchmark at source
`adcfd913c6a4eb77ae27e00e39a8ead97b93e253` is in
`artifacts/validation/browser/gpu-cached-delivery-benchmark-2026-10-07/result.json`.
It passes the executed invariants and records `targetMet: false`. Its three
one-second runs take 28.8382, 29.1486 and 29.2036 wall seconds. The fresh
300-tick run takes 73.4001 wall seconds for five accepted model seconds,
or 0.0681198 model seconds per wall second. It accepts 2,273 substeps in
2,282 attempts, with nine retries and at most `5.02218e-7` inventory drift.
The separate trace repeats the same dispatch counts above. This is a later
repeatability check, not another sample to blend into the earlier paired means.
An earlier final-benchmark attempt was interrupted before reporting and remains
in `artifacts/validation/browser/gpu-cached-final-benchmark-2026-10-07/` as an
incomplete run, not a pass.

Full pinned local CI passes: 489 TypeScript tests, 200 Rust tests and 44 ignored
hardware fixtures. The final required browser run is
`artifacts/validation/browser/gpu-cached-qualified-2026-10-07/result.json`.
It passes 3,600 ticks of exact rest, 300 surface-perturbation ticks, 300 normal
Water-brush ticks, visible rendering, reset and stale-reply checks. The small
E07 fixture also verifies rejected-candidate isolation. Native Metal checks
were not run on this NVIDIA machine. Earlier Apple hardware evidence does not
qualify the changed shader on Metal.

### Supplemental compute-pass timing and delivery

PR [#19](https://github.com/Xerrion/particle-foundry/pull/19) is merged at
`2077d8a3d8a365f0dff21038a1b9384f136e1471`. Its six hosted jobs and SonarCloud
pass; [main CI](https://github.com/Xerrion/particle-foundry/actions/runs/37596219622)
also passes. The repository has no open implementation PR at this checkpoint.

A separate instrumented RTX run requests WebGPU's `timestamp-query` feature
and brackets compute passes using the
[documented timestamp API](https://developer.chrome.com/blog/new-in-webgpu-121#timestamp-queries-in-compute-and-render-passes).
Its 60-tick workload takes 29.2565 wall seconds. The recorded compute-pass
regions total 8.8362 GPU seconds, including 5.9902 seconds in bounded PCG passes
and 2.6146 seconds in transport. It has no invalid timestamp pairs, and its
field payload is byte-identical to the reference. The profile and helper are in
`artifacts/validation/gpu-performance-2026-10-07/gpu-timestamps/` and
`artifacts/tools/gpu-pass-timestamps.js`.

These are instrumented pass regions, not isolated shader durations or another
throughput qualification. Query resolution and copies add work. Rendering,
other copies, encoding, allocation, submission and waits are outside the
recorded regions. The difference from wall time cannot be labelled exclusive
CPU time. The remaining optimization must address both GPU work and the
browser command path. Next, separate encoding/allocation costs from mapping
waits before selecting a change that reduces command count and pressure or
closure work.

Production HTTPS serves the GPU page and a WASM artifact containing the exact
updated pressure shader. That artifact's SHA-256 differs from the qualified
local build. This inspection verifies deployed shader content; it does not
qualify public browser behavior or exact build identity. Its record is
`artifacts/validation/gpu-performance-2026-10-07/production-shader-inspection.json`.

XER-64 remains In Progress. This checkpoint does not establish real-time
interaction, production qualification, E09 completion, M7 promotion or whole-game
performance. The next bounded action must locate the remaining GPU execution
and host-encoding costs before selecting a materially cheaper pressure solve
or transport correction. Additional reductions of solver precision alone did
not meet the accepted outcome in this comparison.
