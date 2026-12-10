# E08 record: rejected exact transport fixed-point comparison

This record supports the rejection of an exact fixed-point stop for transport
closure. The trial matched complete fields but took 70.03% longer, and all of
its engine changes were removed. The starting runtime is merged PR #24 main
`372d6ffeb023559549213ccb9a18ee5a6d676a87`. The scope is the native transport
fixtures and a sequential browser comparison on an Apple `metal-3` adapter with
Chrome 155. Full candidate CI and rest qualification were not run.

## Rejected exact transport fixed-point comparison on 13 October 2026

Starting runtime is merged PR #24 main
`372d6ffeb023559549213ccb9a18ee5a6d676a87`. A temporary candidate monitors
one complete ordered parity round every 16 rounds. Each pair compares u32 bit
patterns of its velocity and both residual writes. Workgroup reduction forms
one sticky change flag; a zero flag disables later indirect workgroups.
The cap stays 256, correction CFL stays `1e-5`, relaxation stays 1.75, and all
pressure, inventory, volume and rejection gates retain their limits.
Control and indirect argument scratch reset on every encode, with no added
normal-frame readback or physical state owner.

All 13 enabled native transport fixtures pass. Complete bytes for every
candidate field and status match a 256-round direct control. Rest stops after
16 rounds on `5 x 3`, `1 x 5`, `5 x 1` and `2 x 2` grids. Nonuniform and
rejected screening cases use all 256 rounds. Reusing those candidates for rest
again stops after 16 rounds and matches the direct control.

The sequential hardware browser comparison uses the same fixed fixture,
Chrome 155, Apple `metal-3`, nonfallback adapter, warm-up, rendering and queue
probe procedure as the packed checkpoint. Complete field hashes and accepted
time, substeps, attempts, retries, readback bytes and pressure observations
match after warm-up, all repeated runs, the trace and 300 ticks.

| Profile                 | Three wall-second durations for one model second | Mean    |
| ----------------------- | ------------------------------------------------ | ------- |
| Merged packed reference | 14.7479, 14.7000, 14.5896                        | 14.6792 |
| Exact fixed-point trial | 25.1877, 24.7882, 24.9032                        | 24.9597 |

The trial takes 70.03% longer. Its separate 300-tick run takes 63.5717 wall
seconds for five model seconds, versus 36.6633 for the reference. Both report
`targetMet: false`. The trial is rejected and all of its engine changes are
removed. No failed gate is loosened. Its 909,312 indirect API calls in the
60-tick trace do not reveal the resident workgroup counts or exclusive GPU
timing. Native early termination does not prove savings during browser paint.

Frozen source/patch, protocol, WASM, native logs and `comparison.json` stay in
`artifacts/xer-64/closure-fixed-point/`. Browser reports are
`artifacts/validation/browser/fixed-reference-2026-10-13/result.json` and
`fixed-candidate-2026-10-13/result.json`. Full candidate CI, 3,600-tick rest
qualification, other adapters, RTX and public deployment are not run for this
rejected candidate. The next cost comparison consolidates immutable transport
parameters while retaining the merged shaders and all 256 direct rounds.
