# Development roadmap

This article explains the purpose and the scope boundary of each phase, P1 to P9.
It does not record status or order.

| Information                                                                  | Owner                                          |
| ---------------------------------------------------------------------------- | ---------------------------------------------- |
| Phase order, status, dependencies, milestones, exit gates and evidence links | [Phase manifest](data/development-phases.json) |
| Selected work and delivery state                                             | [STATUS.md](STATUS.md) and live Linear         |
| Engineering items, backlog IDs and fire obligations                          | [Work reference](remaining-work.md)            |
| Exact element cohort membership                                              | [Element manifest](data/element-roadmap.json)  |

Use [the handbook](README.md) to continue project work.

## Phase register

The table repeats the identity fields of each phase in the manifest. The
documentation validator requires the same rows in the same order as the
manifest. Change the manifest first, then this table.

<!-- BEGIN PHASE TABLE -->
<!-- prettier-ignore -->
| Phase | Deliverable | Local milestones | Exit gate |
| --- | --- | --- | --- |
| P1 | Rust/WASM + wgpu and conservative-fluid redesign | M0, M1, M2, M3, M4, M5, M6, M7 | GPU-M7 |
| P2 | Compressible pressure waves and material breakage | W0, W1, W2, W3, W4 | WAVE-W4 |
| P3 | Matter identities, composition, and scientific-data pipeline | C0, C1, C2 | MAT-C2 |
| P4 | Core 40 elemental materials and essential compounds | C3, C4, C5, C6 | MAT-C6 |
| P5 | Extended materials and chemistry: 83 elements | C7, C8, C9 | MAT-C9 |
| P6 | Nuclide populations, decay, and radiation: 103 elements | N0, N1, N2, N3 | NUC-N3 |
| P7 | Explicit fusion and fission reaction networks | N4, N5, N6 | NUC-N6 |
| P8 | Superheavy and creative-mode coverage: 118 elements | N7, N8 | NUC-N8 |
| P9 | Whole-product validation and release hardening | Q0, Q1, Q2 | REL-Q2 |

<!-- END PHASE TABLE -->

### Activation rules

- A phase with the manifest status `deferred` starts only after a separate user decision.
- A satisfied `dependsOn` entry does not activate a phase. Completion of P1 does not activate P2.
- The manifest fields `nextPhase` and `nextMilestone` never name a deferred phase. The validator enforces this rule.
- A retained plan for a deferred phase is a specification. It is not an execution queue.
- The 118-identity target does not authorize 118 independent solver functions.
  It does not claim 118 fully realistic elemental substances.
- Old references to delivery phases 1-5 describe partial legacy work. They are not P1 to P9.

## P1: GPU and conservative-fluid redesign

P1 replaces the current sandbox engine with Rust/WASM and GPU simulation and rendering.
The retained TypeScript frontend stays the user interface.

| Subject                                       | Owner                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Required materials, interactions and controls | [Current-sandbox scope](plans/rust-wasm-migration/current-sandbox-scope.md)                             |
| E00-E14 work, acceptance and integration      | [Migration plan](plans/rust-wasm-migration/plan.md)                                                     |
| Equations and numerical exit gates            | [GPU numerical plan](plans/fluid-gpu-redesign/plan.md)                                                  |
| Work outside P1                               | [Migration scope decisions](plans/rust-wasm-migration/plan.md#scope-decisions)                          |
| Gameplay outcome                              | [Shared P1 target](plans/fluid-gpu-redesign/plan.md#final-gameplay-target-clarified-on-13-october-2026) |

The milestones have this scope:

- **M0-M1:** the source baseline, state ownership, commands, snapshots, identity hooks
  and cache invalidation. The minimal P3 identity and storage contract is an M1 prerequisite.
- **M2:** a conservative Rust f64 CPU reference.
- **M3:** the same equations in WGSL under Rust wgpu, with direct rendering in the browser.
  The M3 scene has one liquid, carrier gas, fixed walls and passive markers.
  It proves the GPU path. It does not complete the migration.
- **M4-M6:** bounded thermodynamics, phase amounts, finite venting, solids, the existing
  materials, reactions and circuits that the frozen scope needs.
- **M7:** complete coverage, browser controls, recovery and the measured promotion of the default backend.

The shared target requires 60 displayed FPS, simulation in real time, responsive
interaction and physically credible behavior in the complete scope. GPU-M7 qualifies
these outcomes together on declared targets.

Apply these rules in P1:

- M7 requires the whole frozen scope, including H, He, C, N, O, S, Fe and Cu.
  Each declared domain needs evidence.
- An unsupported existing feature is an open migration blocker. It is not permission to omit the feature.
- Correct documented defects against the accepted requirements. Do not reproduce historical bugs.
- P1 includes only the property, composition and product support that the current sandbox needs.
  A dependency on an existing behavior cannot move to P3 or P4.
- Keep the legacy backend and the original scenes until the migration and promotion gates pass.
- Fire work refines the P1 engineering items. The [fire obligations](remaining-work.md#fire-obligations) apply.

## P2: pressure waves and material breakage

Follow [the pressure-wave plan](plans/pressure-waves-breakage/plan.md), stages W0-W4.
Add a separate compressible Rust CPU reference, WGSL/wgpu parity, finite energy-release
scenarios, structural stress and failure, and moving fragments. Keep breakage enabled
by default in supported scenes. A persisted toggle stops new fractures. It does not repair old damage.

The first supported compressible scenes contain gas, reactive grains and solids.
Liquid-containing compressible scenes need a separate validation gate. Low-Mach water
support does not imply compressible multiphase support. P2 uses the same finite-reactant
and source accounting as P1 fire, with independently validated compressible physics.

The plan records which P1 milestones each stage needs technically. A technical
prerequisite does not authorize parallel work. It does not enlarge the M3 scope.

## P3: scientific data and composition

Follow materials C0-C2 and [the matter contract](architecture/matter-model.md).
P1 supplies only the bounded data and reaction support that the existing sandbox needs.
P3 generalizes that support.

Expand the M1 subset into versioned element, nuclide, species, material-form, mixture
and property registries. Import only permitted, version-pinned datasets. Preserve
numeric legacy IDs through adapters. Validate units, sources, uncertainties, data
domains, conservation, reaction product closure, isotope defaults and save/load migration.

Deliver a shared CPU/GPU table compiler and explicit capability records for each
backend and model. The catalogue already holds 118 element identities. P3 makes them
usable without a claim that every property is known.

## P4: core 40 plus compounds

Follow materials C3-C6. Revalidate the eight elements that P1 migrates against the
expanded data system. Then implement the remaining 32 core identities with shared
physical systems. Extend water/air chemistry, specific reaction products, silica-based
sand, glass, selected oxides, salt solutions and simple fuel behavior beyond the accepted P1 scope.

Each core element needs at least one tested material form in a stated domain,
source-qualified properties, a transport and thermal contract, a list of supported
interactions and a visible status. A melting or conductivity model can be the complete
initial scope for an element. Advanced magnetic, semiconductor, catalytic and nuclear
claims stay disabled until their own gates pass.

FIRE-W08 extends fuel chemistry, char, soot and selected radiative transfer in P4.
Oxygen, product and ignition correctness for the current sandbox stays in P1.

## P5: expansion to 83

Follow materials C7-C9. Add the exact 43-element extended cohort in [the roster](elements.md).
The cohort is not the first 83 atomic numbers. Expand selected alloy, passivation,
solution, magnetism, excitation and semiconductor systems with bounded models and
distinct capability badges. Do not invent a gimmick or an unsupported property to
differentiate each element.

## P6: nuclides, decay, and radiation, covering 103 identities

Follow nuclear N0-N3 in [the nuclear plan](plans/nuclear-simulation/plan.md).
Activate versioned nuclide populations, decay branches and daughters, separate
radiation transport, deposited and escaped energy accounting, isotope UI and
reproducible population evolution. Add the 20 nuclear-first element identities.
Existing elements also gain selected radioactive isotopes.

Decay products can need reference entries from later cohorts. The palette unlock
order never limits the data dependency graph.

## P7: fusion and fission

Follow nuclear N4-N6. Add explicit, versioned reaction channels. Hot elements do not
combine automatically. Radioactive material does not explode automatically. Begin with
selected hydrogen/helium fusion nuclides and a small isotope-specific network for
fission, scattering and capture. Define the energy partition, product bookkeeping,
time integration and supported host-model conditions.

A nuclear reaction network is not a plasma-confinement, reactor-engineering or
universal high-energy fluid solver. A standalone bounded nuclear sandbox is a valid
first delivery. Nuclear heating that couples to flow needs a compatible equation of
state and a separately passed coupling gate.

## P8: exotic coverage to 118

Follow nuclear N7-N8. Add the final 15 superheavy identities. Use evaluated nuclide
behavior where it is available. Label other material representations as predicted
or creative-only. Unknown density, phase transition or bulk chemistry stays unknown.
A creative stabilization toggle is allowed only as saved, visible nonphysical behavior,
with no hidden release of decay energy.

## P9: whole-product release

Follow Q0-Q2 in [acceptance](validation/acceptance.md) for the expanded P2-P8 product.
Extend the supported-feature matrix, scene import/export, tutorial scenes, catalogue and
probe explanations, long-session stability, CPU/GPU parity, recovery, hardware
measurements and documentation reconciliation to the later capabilities. Validate
combinations, not only isolated features. Keep unsupported future combinations
unavailable or clearly experimental.

P1 must already pass correctness, actual browser execution, performance, controls and
loss/reset recovery for the complete current sandbox. P9 does not take over those checks.

## What roster counts mean

| Cohort   | New identities | Cumulative | Primary representation                                          |
| -------- | -------------: | ---------: | --------------------------------------------------------------- |
| Core     |             40 |         40 | At least one bounded elemental-material form                    |
| Extended |             43 |         83 | Additional bounded material forms and shared mechanisms         |
| Nuclear  |             20 |        103 | Nuclide-first; bulk behavior only when separately justified     |
| Exotic   |             15 |        118 | Nuclides plus explicit predicted/creative-only material options |

The cohorts are project priorities, not scientific classifications. Thorium and uranium
are in the core material cohort. Their nuclear behavior comes later. The 103 target
means 83 elemental-material identities plus 20 nuclide-first identities. It does not
claim 103 ordinary bulk substances or 103 stable elements. All 118 catalogue identities
stay available for reference in every phase. Scientific identity and isotope references
are in [sources](sources.md#iupac-periodic-table). A roster count does not establish
implementation or acceptance.

## Definition of done

Each phase requires implementation, independent reference tests, conservation checks,
backend and model capability declarations, documented domain limits, source provenance,
migration and recovery tests where relevant, and a recorded evidence bundle. A passing
old regression suite does not demonstrate a new physical model. A phase heading or an
element count does not establish completion.

## Stack decision applied across P1-P9

[ADR-001](architecture/adr-001-rust-wasm-wgpu.md) selects TypeScript for the existing
frontend, Rust for engine contracts, the CPU reference and irregular algorithms, WASM for
browser delivery and Rust wgpu/WGSL for GPU compute and direct rendering. The decision
does not change phase dependencies or roster cohorts.

P2-P9 extend the same engine contracts. Each later plan specifies the ownership of the
Rust reference, the GPU stages and the TypeScript presentation. A new chemistry or
nuclear feature never gets its own whole-world transport loop. See the
[cross-phase ownership table](plans/rust-wasm-migration/plan.md#deferred-phase-ownership)
and [backend acceptance](validation/backend-migration.md).
