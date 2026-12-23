# E08 record: M5 Pro single-sweep coarse pressure cycle

Retain one smoothing sweep in each direction as a local [XER-64](https://linear.app/xerrion/issue/XER-64)
candidate. It was faster in every paired 16-tick browser diagnostic. It did
not achieve real time or qualify a production build.

## Setup

The control is merged `main` at `3000f7b98bff8edf2e29d67cb49331444d040304`.
The candidate is local commit `f5f1174a69e53ac837a71454052cebe2d3f80d0d`.
The candidate uses one pre-sweep and one post-sweep instead of two each at
nonterminal levels. Restriction reads the first sweep's output. Prolongation
adds the parent correction there before the reverse sweep. The Galerkin
transfers, Jacobi damping, nullspace treatment, completion batches, iteration
cap, CFL, and acceptance gates are unchanged.

Both builds used the Apple M5 Pro setup from the
[pressure cost record](2026-12-20-m5-pro-pressure-cost.md). The control WASM
SHA-256 was
`13681f9a1162b221a29695c3433ffd44c705f64edf88d51c26471b264c5e4065`.
The candidate WASM SHA-256 was
`53722834294a4b5379171c75bfc7c6fe094ca551c41ac6018758295d513f9c92`.
The frozen WASM and experimental patch are in
`artifacts/worktrees/realtime/artifacts/xer-64/` in the main checkout.

The [activity runner](../gpu-benchmark-runbooks.md#transport-activity-measurements)
used `--mode baseline --fixture brush --ticks 16 --warmup-ticks 3 --repeats 1`.
The three pairs ran control then candidate, candidate then control, and control
then candidate. Each arm ran one uninstrumented throughput trial and one
separate animation-frame-paced trial. Retention for further testing required
at least 5% less throughput wall time in each pair, no pacing regression, the
same accepted clock interval, no additional retries or failures, and field
errors inside the existing numerical budgets. Separate profile runs sampled
every 16th pass.

## Results

| Round | Control throughput (s) | Candidate throughput (s) | Control paced (s) | Candidate paced (s) |
| ----- | ---------------------: | -----------------------: | ----------------: | ------------------: |
| 1     |                 2.2330 |                   2.0001 |            2.2370 |              1.8273 |
| 2     |                 2.2091 |                   1.9988 |            2.0066 |              1.8821 |
| 3     |                 2.1674 |                   1.9763 |            2.0267 |              1.9091 |

Median paired throughput wall time fell 9.5%. Median wall seconds per accepted
model second fell from 8.28 to 7.50. Pacing wall time improved in each round.
The profiled candidate reduced compute dispatches from 330,600 to 280,417.
After tick 1, median PCG iterations rose from 19 to 24 and pressure batches
increased from 174 to 191. Despite the increase, later pressure map spans fell
from 1,271.1 ms to 967.7 ms. Those spans include work and completion waits.
Both builds had one cold-start rejection and no later retries. The control
accepted 101 substeps and the candidate accepted 100.

At tick 16, both builds had accepted 0.2666667 model seconds. The paired seed
fields matched exactly. The candidate's final liquid volume-fraction mean
absolute error was `1.25e-6`, its liquid centroid shifted `3.22e-6` cells,
and its combined face-velocity RMS error was `0.001316 m/s` against the
immediate control. Maximum candidate inventory drift was `5.11e-8`, and
accepted pressure residual and divergence stayed below `1e-5`. The three-tick
browser rest control preserved its full field hash and zero face velocity.

## Verification and next gate

The WASM build, Rust formatting, scoped Clippy, and three native GPU tests
passed. The tests cover coarse symmetry and wall isolation, accepted pressure
guess preservation after rejection, and byte preservation with clean retry.
The short browser checks and field comparisons do not replace the required
sustained browser fixtures or the production throughput gate. Before promotion,
compare longer moving-water runs and equal-time fields against the frozen
[qualification reference](../p1-m3-e08-qualification.md#check-simulation-quality).

Raw paired runs, the candidate profile, and rest captures are under
`artifacts/validation/gpu-activity/m5-single-sweep-*`. The control profile is
`artifacts/validation/gpu-activity/m5-pressure-brush-16`. Both paths are relative
to `artifacts/worktrees/realtime/` in the main checkout. The runtime candidate
is not part of the documentation PR and was not pushed.
