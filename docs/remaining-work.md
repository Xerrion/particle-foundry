# Engineering work and dependencies

This reference maps backlog IDs and Linear issues to the engineering items.
It also holds the evidence procedure, the fire obligations and the legacy delivery records.
It does not record status or order.

| Information                                                            | Owner                                                                       |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Phase order, status, milestones, exit gates and phase evidence         | [Phase manifest](data/development-phases.json)                              |
| E00-E14 order, dependencies, status, evidence and the next item        | [Engine manifest](data/engine-migration-work.json)                          |
| FIRE-W and FIRE-A status, parent items, gate bundles and the next item | [Fire manifest](data/fire-combustion-work.json)                             |
| E00-E14 work and acceptance text                                       | [Migration plan](plans/rust-wasm-migration/plan.md) and the engine manifest |
| Selected work and delivery state                                       | [STATUS.md](STATUS.md) and live Linear                                      |
| Phase purpose and scope boundaries                                     | [Roadmap](roadmap.md)                                                       |

Use [the handbook](README.md) to continue project work.

## Read the manifests

- `nextPhase` and `nextMilestone` in the phase manifest name the next incomplete phase and milestone.
  `nextWorkItem` in the engine and fire manifests names the next incomplete item.
- `dependsOn` lists the items that an item needs. The validator rejects a dependency on a later item.
- `status` is one of `planned`, `in-progress`, `implemented`, `validated`, `blocked` or `deferred`.
  Engine items cannot be `deferred`. A `validated` entry needs at least one `evidence` link.
- `evidence` links the validation article that records the executed checks.
- `work` and `acceptance` in the engine and fire manifests must equal the text in the
  controlling plan. The validator compares them.

Run `mise run docs:check` after a manifest change.

## Assigned migration work

P1 covers the complete [current sandbox](plans/rust-wasm-migration/current-sandbox-scope.md).
[ADR-001](architecture/adr-001-rust-wasm-wgpu.md) owns the stack decision.
The [roadmap](roadmap.md#p1-gpu-and-conservative-fluid-redesign) explains the milestone scope.

The [shared gameplay target](plans/fluid-gpu-redesign/plan.md#final-gameplay-target-clarified-on-13-october-2026)
requires 60 displayed FPS, simulation in real time, responsive painting and
physically credible behavior. Full-sandbox qualification belongs to E14.
Keep legacy access until every required coverage and promotion check passes.
Record a proposed scope change for a user decision. A failed row stays required.

### Backlog IDs

R9-R14 come from the original backlog in [the input archive](history/README.md).
R15-R21 extend the same numbering to P3-P9. The manifests do not hold these IDs.
This table maps each ID to manifest milestones and engineering items. The
validator requires each milestone exactly once, in manifest order, and the
engineering items of exactly those milestones.

<!-- BEGIN BACKLOG IDS -->

| Backlog ID | Phase | Milestones | Engineering items |
| ---------- | ----- | ---------- | ----------------- |
| R9         | P1    | M0-M1      | E00-E04           |
| R10        | P1    | M2-M3      | E05-E08           |
| R11        | P1    | M4-M7      | E09-E14           |
| R12        | P2    | W0-W2      | None              |
| R13        | P2    | W3         | None              |
| R14        | P2    | W4         | None              |
| R15        | P3    | C0-C2      | None              |
| R16        | P4    | C3-C6      | None              |
| R17        | P5    | C7-C9      | None              |
| R18        | P6    | N0-N3      | None              |
| R19        | P7    | N4-N6      | None              |
| R20        | P8    | N7-N8      | None              |
| R21        | P9    | Q0-Q2      | None              |

<!-- END BACKLOG IDS -->

The controlling plan of each phase owns the milestone deliverables.

### Reference, GPU and evidence procedure

1. Select the assigned E-item and its dependencies. Read only their applicable
   [numerical requirements](plans/fluid-gpu-redesign/plan.md),
   [engine contract](architecture/engine-boundary.md) and
   [backend acceptance checks](validation/backend-migration.md).
2. Freeze named fixtures, supported domains, expected observations and tolerances
   before implementation. Build an independent Rust f64 reference before the corresponding WGSL model.
3. Keep one authoritative scene owner, bounded commands and asynchronous observations
   stamped with tick and epoch. Render from GPU state. Avoid full-world frame transfers and duplicate ticking worlds.
4. Run the assigned native, WASM and browser checks through mise from the repository root.
   Record the source revision, dirty state, commands, versions, numerical differences and unavailable checks.
5. Record results with [the evidence template](templates/phase-evidence.md).
   Keep raw logs in ignored `artifacts/`. Complete the assigned checkpoint before you select later work.

Keep the 1/60 s outer clock, the 0.01 m cell width and the 480 x 270 grid unless an
approved contract versions them. Fix the device targets and the measurement protocol
before benchmarking. Measure accepted simulated time, completed work, latency and
transfers. A submitted tick or a rendered frame does not establish completed simulation.

Use the current source, including uncommitted changes, for fresh evidence. Native
device initialization and mock tests do not prove browser GPU simulation.
Record an unavailable hardware check as unrun. Preserve historical evidence,
source archives and audit totals without changing their original scope.

## XER-64 limited-scene performance work

### XER-64 work split on 14 October 2026

[XER-64](https://linear.app/xerrion/issue/XER-64/run-the-experimental-gpu-scene-in-real-time)
owns real-time performance for the limited experimental scene. Its description holds
the task. Its comments hold progress, measurements and delivery evidence. Linear owns
the status and the blocking relations of XER-64 and its sub-issues. The
[performance decision](plans/fluid-gpu-redesign/plan.md#interactive-performance-priority-on-6-october-2026)
defines the accepted precision tradeoff and the retained correctness requirements.

| Sub-issue                                                                                                | Responsibility                                                                                                                           |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| XER-81 to XER-95                                                                                         | Delivery records for PR #17 and PR #19 to PR #30: retained changes, rejected comparisons, tooling, status overview and RTX qualification |
| [XER-80](https://linear.app/xerrion/issue/XER-80/profile-pressure-convergence-and-gpu-completion-timing) | Pressure convergence diagnostics, host and GPU timing, browser tracing and a measured recommendation (PR #31)                            |
| [XER-96](https://linear.app/xerrion/issue/XER-96)                                                        | Displayed-frame and interaction qualification measurements                                                                               |
| [XER-97](https://linear.app/xerrion/issue/XER-97)                                                        | The next measured GPU optimization: browser coarse-pressure completion batching (PR #35)                                                 |
| [XER-98](https://linear.app/xerrion/issue/XER-98)                                                        | Final qualification of real time and 60 displayed FPS in the limited scene                                                               |

Other issues own adjacent work:

- [XER-63](https://linear.app/xerrion/issue/XER-63/fix-gpu-pressure-nonconvergence-during-sustained-browser-scene)
  owns the pressure-stop defect and the remaining production verification.
- [XER-38](https://linear.app/xerrion/issue/XER-38/validate-current-sandbox-coverage-and-default-gpu-rollout)
  owns the complete current-sandbox qualification and the default promotion.
- [XER-99](https://linear.app/xerrion/issue/XER-99) owns the bounded
  [legacy Wood/Oil correction](combustion.md#legacy-woodoil-tempo-checkpoint-on-14-october-2026).
  Its [playable-tempo requirement](plans/fire-combustion/plan.md#playable-wood-and-oil-burn-tempo)
  also applies to the migration. The legacy correction does not complete E11 or Rust/GPU combustion.

The [E08 validation article](validation/p1-m3-e08.md) owns the measurements and the
delivery history of this work. The [qualification protocol](validation/p1-m3-e08-qualification.md)
fixes the conditions for displayed-frame, interaction and simulation measurements.

- Throughput and render submissions do not establish displayed FPS or input latency.
- Camera visibility cannot determine which parts of the physical world evolve.
- An unselected backlog item does not authorize implementation.

## Fire obligations

The [fire manifest](data/fire-combustion-work.json) maps FIRE-W00 to FIRE-W08 to phases,
milestones and parent engineering items. It also defines the gate bundles
FIRE-PRECONDITIONS, FIRE-M6 and FIRE-M7 and their fixtures. The
[migration plan](plans/rust-wasm-migration/plan.md#fire-integration-inside-the-selected-migration)
explains how fire work refines each engineering item. The
[fire plan](plans/fire-combustion/plan.md) and the
[corrected FIRE-A gates](validation/fire-combustion.md#corrected-gates) own acceptance.

- The [12-case audit](evidence/fire-review-2026-09-23/FIRE_REVIEW.md) is immutable
  characterization. It is not corrected acceptance.
- Correct oxygen, products and ignition inside P1. Do not reproduce known legacy fire defects.
  Do not move these obligations to the materials expansion.
- The M3 scene has no combustion and no whole-catalogue allocation.
  The validator rejects P1 fire work on M3.
- A pass of scalar energy checks does not replace composition correctness.

## Legacy delivery and audit records

R1-R8 describe reported legacy work. Their original descriptions, source paths
and visual-regression history stay in [the input archive](history/README.md).

| Historical item | Reported scope                                                    | Model limit                                        |
| --------------- | ----------------------------------------------------------------- | -------------------------------------------------- |
| R1              | Shared scale, parcel inventories and source/loss ledger           | Does not establish continuum transport             |
| R2              | Hybrid column/cellular fluids and cosmetic waves                  | Velocity does not consistently determine transport |
| R3              | Thermal/latent accounting and phase mass preservation             | Not a general internal-energy/EOS model            |
| R4              | Anchored/dynamic solids, collision and buoyancy                   | No deformable or breakable connected solids        |
| R5              | Ideal-gas chamber pressure and paired impulses                    | Open/sealed volume mismatch and no resolved shocks |
| R6              | Finite fuel/oxygen/chemical stores and external growth            | No complete species chemistry or photosynthesis    |
| R7              | Seeded replay, diagnostics, fixtures, controls, benchmarks and CI | Checks establish only their stated invariants      |
| R8              | Material/state/solver ownership and UI documentation              | Does not establish the replacement backend         |

Preserve the existing regression families for continuous brushes, fire, displacement,
pool occupancy/colour, gas plumes, boiling bubbles, temperature maps, catalogue validation
and input coordinates. The owning current behavior articles and tests define their scope.
Older partly delivered explosion, catalogue, circuit and acid/base phases do not replace P1-P9.

The historical audit records 24 passes and 11 failures across 35 checks.
Preserve its N/C identifiers. Classify a replaced model separately from an implementation regression.
Record new results against the current source in new evidence. Update [model.md](model.md)
when implementation changes warrant it. [Acceptance](validation/acceptance.md) defines the required checks.
