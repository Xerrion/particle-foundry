# E08 record: RTX baseline preflight

This record supports the finding that the first RTX baseline attempt could not
run. A loaded NVIDIA module did not match the installed userspace, so Vulkan
discovery and browser WebGPU failed. The source is
`427f1629594327c5a33c4352cde909f525d0eecc` on branch
`codex/xer-64-rtx-baseline-2026-10-14`, with generated WASM SHA-256
`d0b3c71a172543e012816feb4f1524281006cd35a42610e08bf5837725856e62`. The scope is
the RTX 5070 Ti host with Chromium `154.0.8037.97`. Only the ordinary browser
smoke, WASM freshness and documentation checks passed.

## RTX baseline preflight on 14 October 2026

The user selected WebGPU verification and a fresh XER-64 baseline on the RTX
machine. This task adds no solver or scheduling change. `git fetch origin main`
confirmed that the clean local source and remote main both resolve to
`427f1629594327c5a33c4352cde909f525d0eecc`. Evidence was captured on
`codex/xer-64-rtx-baseline-2026-10-14` before these documentation edits.

### Device and build provenance

| Item                                   | Observed value                                                     |
| -------------------------------------- | ------------------------------------------------------------------ |
| Discrete GPU                           | NVIDIA GeForce RTX 5070 Ti, PCI `10de:2c05`                        |
| Integrated GPU                         | AMD Radeon 610M, PCI `1002:13c0`; not accepted as RTX evidence     |
| Running kernel                         | `7.2.9-1-cachyos`                                                  |
| Loaded NVIDIA module                   | `615.71.09`                                                        |
| Installed kernel and its NVIDIA module | `7.2.10-1-cachyos`, `615.78.08`                                    |
| NVIDIA userspace                       | `nvidia-utils 615.78.08-2`; NVML reports library `615.78`          |
| Browser                                | Chromium `154.0.8037.97`, Arch package `154.0.8037.97-1`           |
| Build tools                            | Bun `1.3.12`, pinned Rust `1.98.1`, wasm-bindgen `0.2.108`         |
| Generated WASM SHA-256                 | `d0b3c71a172543e012816feb4f1524281006cd35a42610e08bf5837725856e62` |

Chrome and Chromium were absent at task start. The user authorized installation
of Chromium through the system package manager. The existing wasm-bindgen CLI
was available in `~/.cargo/bin`; adding that directory to the command environment
required no installation. Current WASM was rebuilt from the stated source, and
`mise run check:wasm` verified all four generated assets byte-for-byte.

### Executed preflight and failed measurement

All browser commands used the following environment to select Chromium and
restrict Vulkan discovery to the NVIDIA driver:

```sh
export PATH="$HOME/.cargo/bin:$PATH"
export CHROME_BIN=/usr/bin/chromium
export VK_DRIVER_FILES=/usr/share/vulkan/icd.d/nvidia_icd.json
```

| Check                                                                                       | Result and execution scope                                                                          |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `nvidia-smi`                                                                                | FAIL: `Driver/library version mismatch`, NVML library `615.78`                                      |
| `VK_DRIVER_FILES=/usr/share/vulkan/icd.d/nvidia_icd.json vulkaninfo --summary`              | FAIL: no valid GPU; `vkEnumeratePhysicalDevices` returns `ERROR_INITIALIZATION_FAILED`              |
| `mise run test:browser artifacts/validation/browser/rtx-preflight-2026-10-14 --require-gpu` | FAIL: required GPU unavailable; WebGPU found no adapters                                            |
| `mise run bench:gpu artifacts/validation/browser/rtx-baseline-blocked-2026-10-14`           | FAIL during initialization: compatible WebGPU canvas adapter unavailable; no timing series produced |
| `mise run test:browser artifacts/validation/browser/rtx-wasm-only-2026-10-14`               | PASS for executed browser/WASM checks, with `gpu.status: unavailable`                               |
| `mise run check:wasm`                                                                       | PASS: four generated assets match a fresh build                                                     |
| `mise run docs:check`                                                                       | PASS for the final documentation change                                                             |

The loaded module differs from the installed userspace and the module for the
installed kernel. NVIDIA-only Vulkan discovery and required browser WebGPU both
fail in this state. A reboot into the installed kernel is the next prerequisite.
Its effect must be verified before reporting that the driver conflict is resolved.
The ordinary browser result qualifies its executed WASM checks, not GPU simulation
or rendering. Required sustained GPU qualification was not run because adapter
initialization failed. No fresh throughput, field comparison, pacing, displayed
FPS, input-latency or physical-quality result is available.

Raw command logs, build checks and the local continuation handoff are under
`artifacts/xer-64/rtx-baseline-2026-10-14/`. The three browser directories above
retain isolated site assets, browser logs and `result.json`. These artifacts are
ignored and remain local. No generated output or machine logs are committed.

### Frozen continuation after reboot

Keep the source revision above for this baseline. If runtime source changes,
record the new revision and WASM hash before measuring. Use new evidence
directories, verify `nvidia-smi` and NVIDIA-only Vulkan discovery, then execute
the following commands sequentially without another GPU workload or build:

```sh
mise run test:browser artifacts/validation/browser/rtx-qualified-after-reboot-2026-10-14 --require-gpu --sustained-gpu
mise run bench:gpu artifacts/validation/browser/rtx-baseline-after-reboot-2026-10-14
```

Use the Chromium/NVIDIA environment above. The
[benchmark](../../../web/benchmarks/gpu-browser.ts) resets the 480 x 270 scene and
paints Water radius 4 at `(240,100)`. It performs ten warm-up ticks, three fresh
60-tick throughput runs, a separate 60-tick instrumented trace, a 300-tick
throughput run and three fresh 60-tick preview-pacing runs. Accept the baseline
only when the recorded selected adapter identifies NVIDIA RTX hardware and
`isFallbackAdapter` is false. An AMD or software result cannot substitute for
the requested RTX baseline. Preserve complete field hashes, numerical gates,
accepted-time accounting, attempts, retries and readback counts.

Report each throughput run and its mean/range, the 300-tick result, pacing and
frame-interval proxies separately. Repeat the short series if duration
range/median exceeds 10%. The benchmark's `targetMet` covers accepted simulation
throughput only. Render submissions and animation callbacks do not qualify
60 displayed FPS. Compare this device's new baseline with earlier RTX evidence
only with workload and revision differences explicit. Apple measurements remain
separate device evidence and cannot establish an optimization speedup here.

XER-64 remains In Progress. This preflight records an environment blocker and
the next bounded action. It does not complete the selected baseline or authorize
the proposed pressure/synchronization optimization.

The [post-reboot qualification and baseline](2026-10-14-rtx-qualification-after-reboot.md#rtx-qualification-and-baseline-after-reboot-on-14-october-2026)
below resolve this environment blocker and specify the successful Chromium
launch. The failed preflight records remain separate evidence.
