# E08 record: local block pressure screening

This record supports the rejection of an 8 x 8 local block pressure
preconditioner. The candidate exhausted the native full-grid budget at residual
`6.694603e-5`. The application retains the solver from merged PR #21 at
`57fb9eaad2db627c4495c07058d6117e86d0a92a`. The scope is the native pressure
tests and one browser reference benchmark on an Apple `metal-3` adapter with
HeadlessChrome 155. No browser candidate comparison was run.

## Local block pressure screening on 13 October 2026

**Outcome:** The candidate fails native full-grid screening and is rejected.
The application retains the solver from merged PR #21 at
`57fb9eaad2db627c4495c07058d6117e86d0a92a`. XER-64 remains In Progress.
This comparison adds no deployed solver change or real-time qualification.

### Method and frozen checks

The candidate approximates each nonoverlapping 8 x 8 pressure block with
16 fixed damped Jacobi sweeps in workgroup memory, using damping 0.75.
Its diagonal includes open edges leaving the tile. Neighbor terms stay inside
the tile, and density/aperture coefficients use the current GPU fields.
Initial and iterative PCG reductions use the resulting preconditioned residual.
The [PCG symmetry requirement](https://petsc.gitlab.io/petsc/main/manualpages/KSP/KSPCG/)
requires a fixed symmetric positive preconditioner on the solved subspace.
The fixed polynomial is the candidate mechanism; its usefulness requires measurement.

The protocol was recorded before screening in
`artifacts/xer-64/block-preconditioner/protocol.md`. The candidate keeps the
reference pressure residual and divergence gates at `1e-5`, independent final
checks, rejected-candidate isolation and accepted-time accounting. The smooth
480 x 270 fixture keeps its existing 1024-iteration budget for both methods.
No failed gate or budget was relaxed after observing output.

### Native result

The reference passes all ten explicitly enabled native pressure tests.
Its smooth full-grid fixture accepts at 1024 iterations, with scaled residual
`5.0966614e-6` and divergence `5.098021e-6`. The candidate passes nine other
tests but exhausts that same full-grid budget at residual `6.694603e-5`.
Three additional candidate runs reproduce that residual and rejection.
The candidate therefore cannot qualify despite fewer iterations on small fixtures.

Run the existing suite from the repository root:

```text
mise exec -- cargo +1.98.1 test --locked --manifest-path engine/Cargo.toml -p particle-sim-gpu pressure::tests -- --ignored --nocapture --test-threads=1
```

Candidate source, protocol and failed runs are retained in ignored
`artifacts/xer-64/block-preconditioner/`, including `rejected-candidate.patch`
and `pressure_block.wgsl`. After restoring the original application, all ten
native pressure tests pass again. Browser candidate comparison and sustained
candidate qualification were not run because native screening failed.

### Current browser reference

The unchanged reference completes the existing production-bundled browser
benchmark on a hardware adapter reporting `vendor: apple`,
`architecture: metal-3` and `isFallbackAdapter: false`, with HeadlessChrome 155.
Three one-model-second runs take 21.7422, 21.5794 and 21.7918 wall seconds,
with mean 21.7045. The 300-tick run advances five model seconds in 49.1037
wall seconds. Executed benchmark invariants pass, and `targetMet` is false.
The report is `artifacts/validation/browser/block-reference-2026-10-13/result.json`.
These Apple measurements remain separate from the earlier RTX comparison.

The next bounded comparison should test a pressure correction that addresses
long-range error, such as a component-aware coarse correction. This is a
candidate direction inferred from the failed local-block screening, not a
confirmed diagnosis or authorization to expand the scene. Keep the current
reference and existing accuracy limits for that comparison.
