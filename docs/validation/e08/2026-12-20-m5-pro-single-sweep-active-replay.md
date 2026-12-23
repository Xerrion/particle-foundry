# E08 record: M5 Pro single-sweep active replay

Do not promote the single-sweep candidate. Both builds completed 300 ticks,
but the candidate exceeded three field-error budgets at tick 300. The short
[fixed-seed comparison](2026-12-20-m5-pro-single-sweep-frozen-reference.md) did
not cover this input sequence.

## Captured Water input

Run the candidate production preview on the same Apple M5 Pro and Chrome 159
configuration used for the fixed-seed comparison. Use the posted
[active workload](../p1-m3-e08-qualification.md#active-workload-for-both-stages)
with trusted browser pointer input. The candidate was local commit
`f5f1174a69e53ac837a71454052cebe2d3f80d0d`, WASM SHA-256
`53722834294a4b5379171c75bfc7c6fe094ca551c41ac6018758295d513f9c92`.
The frozen reference was `a08ee18b89718e79c5c1cb134f52b00df6e72251`, WASM
SHA-256 `dec0131bb1ed4175be78ea9ba6509aa1ecf4bbbbdb04236c4794fd782a7adc3c`.

The capture recorded the radius-4 Water seed at `(240, 100)` and all ten
scheduled Water clicks. The largest browser scheduling error was 1.5 ms. The
last paint committed 4.2061 wall seconds after Resume. The commit ticks were
`0, 1, 4, 7, 9, 10, 11, 12, 14, 16, 16`. Both tick-16 commands retained their
recorded order. The last publication in the five-second window had completed
17 ticks and accepted 0.29418 model seconds. The preview paused at tick 18.
The live capture did not meet the throughput gate or export a field checkpoint.

## Offline replay and comparison

An isolated browser harness used each checkout's WASM and normal engine client.
It applied the same recorded commands at the same completed ticks. It captured
PFCP fields before and after each paint and at ticks 18, 60 and 300, after all
commands at the checkpoint tick. The two replays ran sequentially. Both had
identical painted seed fields, reached five accepted model seconds, and
completed without a terminal step failure. The analyzer validated the captures
and accounted for paint by subtracting each measured inventory change. Both
builds stayed below the `1e-5` inventory drift limit for all four inventories.
The maximum drift at tick 300 was `9.36e-7`.

| Tick | Liquid fraction MAE, limit `1e-3` | Centroid distance, limit 1 cell | Face RMS, limit `<0.052774 m/s` |
| ---: | --------------------------------: | ------------------------------: | ------------------------------: |
|   18 |                         `1.09e-6` |                       `2.30e-5` |                       `2.26e-4` |
|   60 |                          0.006077 |                        0.006084 |                         0.37666 |
|  300 |                          0.002291 |                         1.11436 |                         0.24914 |

Tick 18 passed the field budgets. Tick 60 failed liquid fraction and face RMS.
Tick 300 failed all three field budgets. An independent calculation from the
raw fields reproduced the liquid fraction and face RMS values. Completion
and accepted pressure samples within their gates do not imply agreement with
the reference over the full trajectory.

The reference accepted 4,485 substeps and the candidate 4,380. Both had 71
refinement retries. The one-off replay elapsed times, 97.4 and 182.7 seconds
respectively, include diagnostic work and are not matched performance runs.
This evidence does not establish a production timing result, physical display
behavior, or parity with a live candidate checkpoint at tick 18.

The live log, normalized trace, harness, 26 PFCP captures per build, replay
reports, and `comparison.json` are under
`artifacts/worktrees/realtime/artifacts/validation/browser/xer98-m5-active-replay-300/`
in the main checkout. Keep the two-sweep production policy. Retain the single-sweep code
only as an experiment. No runtime change was pushed.
