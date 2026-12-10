# E08 record: RTX qualification and baseline after reboot

This record supports the RTX baseline and required sustained browser GPU
qualification after the driver conflict was resolved. The moving Water-brush
fixture took 19.1218 wall seconds per model second, and `targetMet` is false.
The capture head is `df8c6a6f59ece47304502cc0a1b04b21a61c4bcc`, which differs
from main `427f1629594327c5a33c4352cde909f525d0eecc` only in documentation. The
WASM SHA-256 is
`d0b3c71a172543e012816feb4f1524281006cd35a42610e08bf5837725856e62`. The scope is
the RTX 5070 Ti with driver `615.78.08` and Chromium `154.0.8037.97` on Linux,
using NVIDIA-only Vulkan discovery. No new native hardware checks or full CI run
are claimed.

## RTX qualification and baseline after reboot on 14 October 2026

The selected XER-64 baseline is complete locally. Required sustained browser
GPU qualification and the benchmark's executed numerical checks pass.
`targetMet` is false: the moving Water-brush fixture does not run in real time.
This task changes no application, engine, shader or quality setting.

### Resolved device state and browser launch

After reboot, kernel `7.2.10-1-cachyos`, the loaded NVIDIA module and installed
userspace agree on driver `615.78.08`. `nvidia-smi` succeeds. NVIDIA-only Vulkan
discovery identifies the discrete RTX 5070 Ti, PCI `10de:2c05`, as its sole GPU.
The browser remains Chromium `154.0.8037.97` on Linux. The working tree was clean
at capture head `df8c6a6f59ece47304502cc0a1b04b21a61c4bcc`. That head differs from
fetched main `427f1629594327c5a33c4352cde909f525d0eecc` only in documentation.
WASM SHA-256 remains
`d0b3c71a172543e012816feb4f1524281006cd35a42610e08bf5837725856e62`.
`mise run check:wasm` passes before the baseline. Both successful isolated
browser builds serve that exact WASM hash.

The initial post-reboot standard headless launch still finds no WebGPU adapter.
Its failed report is
`artifacts/validation/browser/rtx-qualified-after-reboot-2026-10-14/result.json`.
The successful launch uses the same Linux/NVIDIA flags documented for the
[earlier RTX run](2026-10-07-rtx-pressure-transport-comparison.md#rtx-pressure-and-transport-comparison-on-7-october-2026),
consistent with [Chromium's headless GPU guidance](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/gpu/using-gpu-hardware-in-headless-chrome.md).
An ignored executable wrapper contains:

```sh
#!/bin/sh
exec /usr/bin/chromium --use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface --enable-unsafe-webgpu "$@"
```

The existing harness also supplies `--headless=new`, `--enable-gpu` and a fresh
temporary profile. The wrapper does not change the user's browser settings.
From the repository root, both successful commands use:

```sh
export PATH="$HOME/.cargo/bin:$PATH"
export CHROME_BIN="$PWD/artifacts/xer-64/rtx-baseline-after-reboot-2026-10-14/chromium-rtx"
export VK_DRIVER_FILES=/usr/share/vulkan/icd.d/nvidia_icd.json
mise run test:browser artifacts/validation/browser/rtx-qualified-vulkan-2026-10-14 --require-gpu --sustained-gpu
mise run bench:gpu artifacts/validation/browser/rtx-baseline-vulkan-2026-10-14
```

Those directories now exist; any repetition must use fresh names. Qualification,
WASM freshness and the benchmark run sequentially. No other validation workload
or build runs during the measurement. The benchmark's selected browser adapter
reports `vendor: nvidia`, `architecture: blackwell` and
`isFallbackAdapter: false`. Its description and the wgpu adapter's name/PCI
fields are redacted. Identity therefore combines this browser report with the
NVIDIA-only Vulkan discovery and RTX device provenance; no AMD or software
fallback result substitutes for the requested device.

### Fixed fixture and measured baseline

The unchanged [benchmark](../../../web/benchmarks/gpu-browser.ts) resets the
480 x 270 scene and paints Water radius 4 at `(240,100)`. It performs ten warm-up
ticks, three fresh 60-tick throughput runs, a separate instrumented 60-tick
trace, a 300-tick throughput run and three fresh 60-tick preview-pacing runs.
The timer includes rendering after each `advance(8)` and a final same-queue
16-byte probe. Reset, paint and complete checkpoint readback are outside that
timer. Initialization takes 207.6 ms and is reported separately.

Quality remains the component-aware Galerkin V-cycle with two smoothing sweeps,
eight iterations per completion batch, a 512-iteration cap and `1e-5` pressure
gates. Transport retains all 256 closure rounds, packed parity faces, seven
parameter buffers and resident candidate storage. No error limit is relaxed.

| Measurement                                              | Observed result                                           |
| -------------------------------------------------------- | --------------------------------------------------------- |
| Three one-model-second throughput runs                   | 19.1657, 19.1084, 19.0912 wall seconds                    |
| Mean short duration                                      | 19.1218 wall seconds per model second                     |
| Mean short accepted-time rate                            | 0.05230 model seconds per wall second                     |
| Short duration range/median                              | 0.3899%, below the 10% repeat trigger                     |
| Separate 300-tick run                                    | Five model seconds in 49.9353 wall seconds. Rate 0.10013. |
| Mean pacing render submissions/s                         | 6.6774                                                    |
| Per-run p95 submission intervals                         | 207.6, 211.7, 212.5 ms. Mean 210.6 ms.                    |
| Pacing duration range/median                             | 2.557%, below the 10% repeat trigger                      |
| Mean brush call to bounded GPU completion, three samples | 17.87 ms                                                  |
| Mean reset through bounded GPU completion, three samples | 50.77 ms                                                  |

All 131 measured submission intervals in each pacing run exceed the 60 Hz
budget. These are submission and queue-completion proxies, not displayed FPS or
input-to-photon measurements. Brush timing starts at a programmatic paint call
after reset; it does not qualify painting latency during active simulation.
The short and long workloads remain slower than real time. The rest fixture's
separate real-time result does not qualify moving water.

### Numerical, accounting and hardware qualification

Every short throughput run and the separate trace accepts 854 substeps in 854
attempts, with no retries. Compact accepted readback is 156,456 bytes; rejected
readback is zero. The 300-tick run accepts 2,191 substeps in 2,191 attempts, with
no retries and 395,364 compact bytes. Each throughput run additionally includes
the final 16-byte queue probe and excludes two complete field payloads totaling
7,263,600 bytes from the timer.

Across checkpointed benchmark workloads, maximum final relative inventory drift
is `9.4417493e-7`; maximum before/after relative cell-volume error is
`1.1722393e-6`. Phase and marker masses remain finite and nonnegative, density
stays positive and finite, and velocities remain finite. The observed last
accepted substep of each completed tick uses at most 34 pressure iterations,
with maximum scaled residual `4.9860673e-6` and divergence `4.9941214e-6`.
These pressure observations do not summarize every internal candidate.

Complete final field hashes match across all three short throughput runs, the
trace and all three pacing runs:
`7bc723476c42f6860b66194f5997c3290ca901aabfc6e465578619c20b9de956`.
The five-second final hash is
`b8c97c04fbfa422014e662a4b40d01d0cfbed4586558bd704787389266d13bb7`.
These hashes establish fixture repeatability on this device. They do not
establish field identity with earlier Apple or RTX source revisions.

The separate trace records 2,213,792 dispatches, 1,544,237,868 workgroups and
17,205 buffer creations requesting 62,148,052 cumulative bytes. These are
encoded-work and API-request counts, not exclusive GPU timings or peak memory.
The trace duration is excluded from the throughput target.

The required `BrowserWebGpu` qualification passes 3,600 exact-rest ticks with
unchanged inventories and zero face velocity, followed by 300 surface ticks.
Surface inventory drift is at most `3.7491020e-7`; measured kinetic energy stays
below its existing budget. Its independent 300-tick normal Water-brush fixture
advances five model seconds with 2,191 accepted substeps and no retries. Maximum
inventory drift across its intermediate checkpoints is `9.4488852e-7`.
Original-pool pixel changes at ticks 50 and 300 prove a visible response for
that fixture. Canvas rendering, WASM lifecycle, rejection isolation, bounded
advance continuation, reset, stale advances, probes and checkpoints pass. This does not qualify full-sandbox
coverage, general physical realism, native GPU fixtures or public deployment.

Raw reports and isolated sites are in the two successful browser directories
above. Failed standard-headless evidence, protocol, wrapper/hash, system/Vulkan
provenance, result manifest, summary and continuation handoff remain local under
`artifacts/xer-64/rtx-baseline-after-reboot-2026-10-14/` and the named browser
directories. These ignored artifacts are not committed. Independent result
audit and final `mise run docs:check` pass. No application or engine changes
require a new full local CI run; no new native hardware checks are claimed.

The previous completed RTX fixture at source `be5f523` used driver `615.71.09`,
Chrome for Testing `155.0.8059.39` and point-scaled PCG with 64-iteration batches.
Its three short runs average 22.2214 wall seconds; its 300-tick run takes
56.5100 seconds. The current solver, transport/storage, driver and browser
differ. These are separate dated same-fixture observations, not a paired
optimization result or an equal-time numerical comparison.

The requested local RTX verification and baseline are complete. XER-64 remains
In Progress because real time, displayed 60 FPS, interactive response and the
remaining issue acceptance checks are open. The proposed pressure/synchronization
optimization remains a separate task requiring selection.
