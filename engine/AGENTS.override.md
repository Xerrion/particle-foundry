# Rust simulation engine

This directory owns the Rust and WASM workspace and the WGSL shaders.
The running application still uses [`web/src/legacy/`](../web/src/legacy/).
The engine here backs the f64 CPU fluid reference and the opt-in GPU scene at `/gpu.html`.
Read [docs/STATUS.md](../docs/STATUS.md) for which engineering items are done.
Read [thermodynamics](../docs/thermodynamics.md) before you touch the isolated water
and carrier-air reference in `sim-cpu/src/water/`. It is separate from fluid stepping.

## Layout and dependencies

```text
engine/
  Cargo.toml                 Workspace definition
  Cargo.lock                 Locked engine dependencies (tracked)
  rust-toolchain.toml        Tested Rust toolchain
  crates/
    sim/                     Portable IDs, units and contracts
    sim-cpu/                 Rust f64 references and bounded CPU algorithms
    sim-gpu/                 wgpu state, scheduling and rendering
      src/
      shaders/               WGSL beside its owning pipeline and ABI
    wasm/                    Browser bindings and backend construction
```

- `sim-cpu` and `sim-gpu` depend on `sim`. `sim` never depends on them.
- Keep browser and DOM dependencies in `wasm/`. Keep `sim` free of them and of concrete backends.
- Keep crate tests in their own crate.
- Add a module or shader family only when its milestone has a caller.
- Ignore `engine/target/`. Keep lockfiles tracked.

## Generated output

Generate WASM, JavaScript glue and TypeScript declarations into ignored `web/generated/wasm/`.
Only [`web/src/engine-client/`](../web/src/engine-client/) consumes them.
Keep the material catalogue single-source. Generate validated projections. Never copy definitions by hand.

## Verify

Run these from the repository root: `mise run rust:test`, `mise run rust:clippy`,
`mise run build:wasm` and `mise run test:browser`. `mise run ci` includes them.
Install Rustup before `mise run setup`.

Report GPU absence separately. `mise run test:browser artifacts/validation/browser/<new-run> --require-gpu`
needs a real browser adapter.

Use the root [AGENTS.md](../AGENTS.md), the [project structure](../docs/project-structure.md)
and the [engine contract](../docs/architecture/engine-boundary.md) for ownership and
validation requirements. The [migration plan](../docs/plans/rust-wasm-migration/plan.md) defines the work order.
