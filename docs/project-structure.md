# Project structure

This article shows the checkout layout and names the owner of each part.
[Current status](STATUS.md) and the [manifests](data/engine-migration-work.json)
own delivery state. The [GPU benchmark runbooks](validation/gpu-benchmark-runbooks.md)
own measurement commands. The [engine rules](../engine/AGENTS.override.md) own
the crate layout rules.

## Repository layout

```text
particle-foundry/
  AGENTS.md, README.md              Working rules and quick start
  mise.toml                         Tool versions and every project task
  .mise/conf.d/tooling.toml         Generated development-tooling tasks
  .github/README.md, workflows/     CI and merge policy; CI runs the same mise tasks
  .github/runners/                  Former self-hosted runner configuration (stopped)
  Dockerfile, .dockerignore         Production image; see docs/deployment.md
  .markdownlint*, .prettier*        Markdown lint and formatting configuration
  web/                              Browser application (TypeScript and Svelte)
  engine/                           Cargo workspace (Rust and WGSL)
  docs/                             Handbook, plans, validation and planning data
    scripts/                        Validator, handbook builder and plan renderer
    history/, evidence/             Preserved archives (byte for byte)
  artifacts/                        Ignored local evidence, logs and handbook build
```

```text
web/
  index.html, gpu.html              Default sandbox and opt-in GPU scene entries
  gpu-activity.html                 Isolated transport activity page
  package.json, bun.lock            Frontend dependencies
  vite.config.ts                    Build modes; output is web/dist/
  tsconfig*.json, biome.json        Type checks, lint and formatting
  components.json, .env.example     shadcn-svelte aliases; public reporting variables
  deployment/nginx.conf             Production web server configuration
  src/
    main.ts, App.svelte             Svelte mount and sandbox markup
    game-config.ts, gpu-main.ts     Default sandbox settings; GPU page controls and loop
    app/                            DOM controls, viewport, pointers, clock and startup
    lib/                            shadcn-svelte components and helpers
    engine-client/                  The only browser path to a simulation backend
    materials/                      Authored material catalogue and reference data
    observability/                  Browser and Rust panic error reporting
    styles/                         Sandbox, GPU page and shadcn theme CSS
    legacy/                         TypeScript backend for the default sandbox
      simulation/                   World, pass order, sandbox, scale, diagnostics, RNG
      physics/, rendering/          Solvers, reactions, Canvas 2D renderer and maps
      tools/, scenes/               Brush edits and starter scene
  tests/
    app/, materials/, types/        Browser behavior and catalogue checks
    legacy/                         Backend tests, integration cases and fixtures
    browser/                        Production-bundled WASM, WebGPU and reporting smoke
    benchmarks/, scripts/, observability/   Benchmark, tool script and reporting checks
  scripts/                          WASM, catalogue, browser, reporting and evidence runners
  benchmarks/                       Legacy physics benchmark and GPU measurements
  generated/                        Ignored WASM bindings and material projection
```

Frontend configuration and tests stay in `web/`, and frontend mise tasks run there.
Documentation tools and `.venv/` stay at the repository root.

## Browser application

`App.svelte` owns the sandbox markup. It mounts the synchronous controller and
the simulation lifecycle after Svelte creates the DOM. `components.json` and
`styles/shadcn.css` define the shadcn-svelte aliases and Tailwind theme.
`game-config.ts` owns the default settings for the UI and the legacy brush.
Physical units and material definitions stay in their own modules.
`app/simulation-clock.ts` converts elapsed browser time into requested ticks and
owns no physical state. `app/gpu-paint-pointer.ts` owns pointer capture, stroke
continuity and cancellation for the GPU page.

Browser modules reach simulation operations, observations and view metadata only
through `engine-client/`. In `src/`, only `engine-client/` imports the generated
bindings. The browser smoke fixture also imports them directly. No lint rule
enforces this boundary. Commit `9d68b07` (15 October 2026) removed the Biome
import restriction.

| `engine-client/` module | Owner of                                                      |
| ----------------------- | ------------------------------------------------------------- |
| `index.ts`              | Public access to the legacy backend for the default sandbox   |
| `legacy-adapter.ts`     | Synchronous adapter to the legacy `Sandbox`                   |
| `session.ts`            | Bounded command and stamped probe contract with mock owners   |
| `canvas.ts`             | Canvas ownership before context acquisition                   |
| `wasm.ts`               | WASM lifecycle and GPU scene host for `gpu.html` and fixtures |
| `reporting-smoke.ts`    | Deliberate panic in the separate reporting fixture build      |

`wasm.ts` keeps the experimental path out of the default application bundle.
In the legacy backend, `simulation/world.ts` owns mutable state, `physics.ts`
orders the passes and `sandbox.ts` composes state, tools and rendering. The
brush and the starter scene stay in the backend because they mutate its world.

`materials/definitions.ts` is the only authored material catalogue. Its public
imports, validators and compatibility exports stay together. The 118-name element
reference does not imply 118 implemented materials. `mise run build:catalogue`
generates the candidate engine projection from it.

## Rust workspace

Package names are `particle-sim` (`crates/sim/`), `particle-sim-cpu`,
`particle-sim-gpu` and `particle-wasm`. Tests stay in their owning crate.

```text
Browser app -> engine-client -> generated WASM bindings -> particle-wasm
particle-wasm -> particle-sim, particle-sim-cpu, particle-sim-gpu
particle-sim-cpu -> particle-sim
particle-sim-gpu -> particle-sim
```

The portable crate does not depend on concrete backends or browser APIs. The host
constructs the selected backend. One live scene has one state and transport
owner. CPU references run independent fixture worlds.

- `engine/rust-toolchain.toml` selects the Rust version, components and WASM target.
  The comments in `mise.toml` explain why Rust stays out of its `[tools]` table.
- `engine/Cargo.toml` pins wgpu 30.0.1. Mapped GPU ranges return errors through
  `Result`. Native GPU fixtures require a successful map before they read bytes.
- `mise run build:wasm` writes JS glue, declarations and WASM to ignored `web/generated/wasm/`.
  [`ensure-wasm-bindgen.ts`](../web/scripts/ensure-wasm-bindgen.ts) verifies or installs the matching wasm-bindgen CLI.

### Implemented bootstrap and contracts

| Module                                                                                                                     | Owner of                                                                                        | Tests                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`sim/src/lib.rs`](../engine/crates/sim/src/lib.rs)                                                                        | `Grid` geometry; cell width is part of its identity (default 0.01 m)                            | [E02 contracts](../engine/crates/sim/tests/e02_contracts.rs)                                                                                                                            |
| [`contracts.rs`](../engine/crates/sim/src/contracts.rs), [`gpu_layout.rs`](../engine/crates/sim/src/gpu_layout.rs)         | Identity, inventory and source types; packed scalar GPU records                                 | Same                                                                                                                                                                                    |
| [`snapshot.rs`](../engine/crates/sim/src/snapshot.rs)                                                                      | Detached `PFSN` v1 checkpoints; default cell width only; not a live save/load service           | Same                                                                                                                                                                                    |
| [`sim-cpu/src/fluid.rs`](../engine/crates/sim-cpu/src/fluid.rs)                                                            | Validated f64 MAC fields and boundaries for each session                                        | [fields](../engine/crates/sim-cpu/tests/pressure_fields.rs)                                                                                                                             |
| [`operator.rs`](../engine/crates/sim-cpu/src/operator.rs)                                                                  | Aperture-weighted divergence and pressure gradient                                              | [operator](../engine/crates/sim-cpu/tests/pressure_operator.rs)                                                                                                                         |
| [`assembly.rs`](../engine/crates/sim-cpu/src/assembly.rs), [`solver.rs`](../engine/crates/sim-cpu/src/solver.rs)           | Matrix-free pressure assembly and bounded solve; sealed components only                         | [assembly](../engine/crates/sim-cpu/tests/pressure_assembly.rs), [solver](../engine/crates/sim-cpu/tests/pressure_solver.rs), [cache](../engine/crates/sim-cpu/tests/pressure_cache.rs) |
| [`transport.rs`](../engine/crates/sim-cpu/src/transport.rs)                                                                | Phase inventory and dominant-axis face transport                                                | [transport](../engine/crates/sim-cpu/tests/transport_session.rs)                                                                                                                        |
| [`viscosity.rs`](../engine/crates/sim-cpu/src/viscosity.rs), [`momentum.rs`](../engine/crates/sim-cpu/src/momentum.rs)     | Shear candidate and compatible momentum                                                         | Unit tests and E06 fixtures                                                                                                                                                             |
| [`coupled.rs`](../engine/crates/sim-cpu/src/coupled.rs), [`substep.rs`](../engine/crates/sim-cpu/src/substep.rs)           | Atomic closed-boundary substep and its physical-time selection                                  | [closed fixtures](../engine/crates/sim-cpu/tests/e06_closed_fixtures.rs), [dam refinement](../engine/crates/sim-cpu/tests/e06_dam_refinement.rs)                                        |
| [`water/`](../engine/crates/sim-cpu/src/water/mod.rs)                                                                      | Isolated water and carrier-air reference; see [thermodynamics](thermodynamics.md)               | `water_*.rs` in [`sim-cpu/tests/`](../engine/crates/sim-cpu/tests/)                                                                                                                     |
| [`abi.rs`](../engine/crates/sim-gpu/src/abi.rs), [`abi_sentinel.wgsl`](../engine/crates/sim-gpu/shaders/abi_sentinel.wgsl) | Packed-record check on native and browser adapters                                              | Unit tests                                                                                                                                                                              |
| [`scene/coupled.rs`](../engine/crates/sim-gpu/src/scene/coupled.rs) and `scene/coupled/`                                   | Default-cell-width scene: lifecycle, stepping, clock, readback, validation, reusable candidates | `scene/coupled/tests/`                                                                                                                                                                  |
| [`browser_scene.rs`](../engine/crates/sim-gpu/src/browser_scene.rs)                                                        | One canvas, 480 x 270 GPU scene and renderer on one device                                      | [browser smoke](../web/tests/browser/engine-smoke.ts)                                                                                                                                   |
| [`pressure.rs`](../engine/crates/sim-gpu/src/pressure.rs) and `pressure/`                                                  | Setup, bindings, coarse levels, solve encoding, readback and journal                            | `pressure/tests/`                                                                                                                                                                       |
| [`transport.rs`](../engine/crates/sim-gpu/src/transport.rs) and `transport/`                                               | Candidate buffers, bindings and one-pass encoding                                               | `transport/tests/`                                                                                                                                                                      |
| [`sim-gpu/shaders/`](../engine/crates/sim-gpu/shaders/)                                                                    | WGSL beside each owning stage                                                                   | Owning stage                                                                                                                                                                            |
| [`wasm/src/`](../engine/crates/wasm/src/lib.rs)                                                                            | Browser lifecycle, GPU scene binding and panic reporting                                        | [browser smoke](../web/tests/browser/engine-smoke.ts)                                                                                                                                   |
| [`engine-reference-v1.json`](../engine/fixtures/engine-reference-v1.json)                                                  | Frozen reference conventions; not proof of solver correctness                                   | None                                                                                                                                                                                    |

[`test-browser.ts`](../web/scripts/test-browser.ts) owns the isolated server and
browser processes for the browser smoke and the GPU benchmark.

## Current-to-target migration map

This table is planned design. Paths are relative to `web/src/`. The
[migration plan](plans/rust-wasm-migration/plan.md) owns the E00 to E14 work order.
P2 to P9 and [fire integration](plans/fire-combustion/plan.md) use the same
contracts, crate owners and state boundaries.

| Current owner                                     | Migration destination and gate                                               |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| `main.ts`, `app/`                                 | Browser lifecycle, controls and requested versus accepted ticks; E03/E08/E12 |
| `engine-client/`, `legacy/simulation/sandbox.ts`  | Async facade and separate legacy adapter; E03/E08                            |
| `legacy/simulation/world.ts`, `physical-scale.ts` | `particle-sim` contracts and selected-backend state; E02                     |
| `legacy/physics/`                                 | Corrected Rust references then matching WGSL stages; E04-E11                 |
| `legacy/rendering/`                               | Same-device rendering in `sim-gpu` and browser overlays in `app/`; E08/E12   |
| `legacy/simulation/diagnostics.ts`                | Bounded `sim-gpu` reductions and async browser observations; E08             |
| `legacy/tools/`, `legacy/scenes/`                 | Ordered, funded engine commands and initialization; E03/E11/E12              |
| `materials/`                                      | Single-source validated projections at E03, expanded data pipeline in P3     |
