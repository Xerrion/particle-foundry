# E08 record: M5 Pro startup and moving-water pressure cost

The cold pressure retry is expensive but does not explain the continuing
shortfall. From ticks 2 through 16, the seeded Water fixture had no retries
and needed 99 accepted substeps. A larger completion batch reduced PCG
submissions but did not consistently reduce wall time. Keep batch 16 and
leave [XER-64](https://linear.app/xerrion/issue/XER-64) open.

## Setup

Use the [activity runner](../gpu-benchmark-runbooks.md#transport-activity-measurements)
on the same M5 Pro configuration as the
[stencil experiment](2026-12-20-m5-pro-pcg-stencil-fusion.md). The runtime is
merged `main` commit `3000f7b98bff8edf2e29d67cb49331444d040304`. The control
WASM SHA-256 is
`13681f9a1162b221a29695c3433ffd44c705f64edf88d51c26471b264c5e4065`.
The candidate changes only the browser coarse completion batch from 16 to 22.
Its WASM SHA-256 is
`067fab781218a265d684a2d5b8b68884b6f126d714e0352bfa7f29244b5542f1`.
Native batching, solver limits, transport gates, and rejection behavior stay
unchanged.

Use `--fixture brush --ticks 16 --warmup-ticks 3 --repeats 1`. Run baseline
and profile modes separately. Profile mode samples every 16th pass. The rest
control uses `--fixture rest --ticks 3` and the same profile settings. These
headless measurements do not score production browser throughput or display
performance.

## Startup and moving-water costs

The 16-tick control profile completed in 2.6579 wall seconds with no dropped
pressure journal events. The first 1/60-second candidate was rejected after
512 iterations. It used 261.0 ms, or 9.8% of profiled wall time. The 1/120-second
retry started from the same committed revision and accepted time, with no
accepted pressure guess from the failed attempt. It passed in 32 iterations.

At iteration 32, the first attempt reported a scaled residual of `1.8162e-5`,
above the final `1e-5` gate. The half-step retry reported `4.5405e-6`, below
the internal `5e-6` stop threshold. The first attempt's residual rose to
`5.7257e-4` at iteration 48 and `0.93350` at iteration 512. The early residual
values differ by approximately four. The reported residual includes `dt²`, and
changing `dt` also changes the candidate predictor. The journal cannot isolate
which change accounts for the later divergence.

Ticks 2 through 16 accepted 99 substeps without retries. They used 174 PCG
batches and 1,271.1 ms in pressure status maps. Of that map time, 1,109.9 ms
was in PCG batch maps. Map spans include GPU work and completion waits; they
do not isolate synchronization overhead. The 16th tick alone needed 12
substeps. Recomputing the signed cell rate from committed checkpoint velocities
increased the maximum from 0.700 m/s at tick 3 to 3.146 m/s at tick 16. The
scene uses this rate to limit the timestep. The rest fixture needed one substep
per tick, ran zero PCG iterations, and preserved its field hash.

## Batch comparison

| Paired round | Batch 16 throughput (s) | Batch 22 throughput (s) | Batch 16 paced (s) | Batch 22 paced (s) |
| ------------ | ----------------------: | ----------------------: | -----------------: | -----------------: |
| 1            |                  2.4105 |                  2.5515 |             2.0709 |             2.3639 |
| 2            |                  2.6972 |                  2.4655 |             2.2906 |             2.2382 |

Batch 22 reduced profiled batches after tick 1 from 174 to 109. Those substeps
still spent 1,302.6 ms in pressure status maps, compared with 1,271.1 ms for
batch 16. Both variants produced identical checkpoint field hashes, accepted
model time, candidate counts, and maximum accepted residual and divergence.
The timing results reverse direction across rounds, so the batch change was
not retained.

Next compare the cost and convergence of the coarse preconditioner on accepted
substeps in a moving-water window. Keep the CFL and quality gates fixed, and
report cost per accepted model second as well as pressure iterations. Keep the
cold retry as a separate investigation. A faster cold retry alone would leave
most of the measured work in place.

The raw profiles, uninstrumented comparison runs, and checkpoints are under
`artifacts/validation/gpu-activity/m5-pressure-*`. The candidate patch and
frozen WASM are under `artifacts/xer-64/`. Both paths are relative to
`artifacts/worktrees/realtime/` in the main checkout.
