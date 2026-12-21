# E08 record: f64 reference with one pressure projection per tick

A projected interval runs one pressure projection per outer tick in the Rust
f64 reference. It conserves mass, keeps phase fractions bounded and rests
correctly. Its observed error matches the first-order prediction. [XER-64](https://linear.app/xerrion/issue/XER-64)
remains open, and the GPU engine does not use this scheme yet.

## Scheme

The [feasibility record](2026-12-21-m5-pro-real-time-feasibility.md) found that
real time needs about one projection per displayed tick. The candidate is local
commit `d0b4019fa828557ebfc644cd0fc90ada7bca354a` on `feat/xer-64-large-step-reference`,
based on merged `main` at `3000f7b98bff8edf2e29d67cb49331444d040304`.

`SubstepClock::select_interval` may select a duration of up to a chosen number
of CFL-limited steps. It reports the number of equal transport subcycles that
keep each one within the 0.5-cell limit. Within one interval:

1. Phase mass and markers move on the source velocity, which is divergence
   free. Each subcycle checks volume closure, donor limits and nonnegative
   amounts exactly as a single substep does.
2. Momentum advects between subcycles on the same mass ledgers.
   `momentum_candidate_carried` separates the velocity behind the volume
   fluxes from the velocity that is carried.
3. Gravity, viscosity and one pressure projection then act over the full
   duration.

`ReferenceSession::advance_projected_interval` takes the subcycle limit.
`advance_coupled_substep` is that method with a limit of one, so existing
callers keep their numerics. Rejection and atomicity rules are unchanged.

## Results

Run `cargo test --locked --release -p particle-sim-cpu --test projected_interval`
from `engine/`. The fixtures use a closed box, 1 cm cells and the 1/60 s tick.

| Fixture                     | Outcome                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hydrostatic rest, 200 ticks | One projection per tick. Liquid fractions unchanged to `1e-12` and speed below `1e-8 m/s`.                                                              |
| Free fall, 6 ticks          | 4.053 cm against 4.903 cm analytic, in 6 projections (the substep scheme used 19).                                                                      |
| Dam break, 12 ticks         | 12 projections instead of 61. Liquid centre 0.3 cell left of the substep result in x and 0.06 cell in y. The 99th percentile front trails by 1.6 cells. |

Every fixture conserved liquid and carrier mass to `1e-10`, kept phase fractions
within `1e-12` of the physical range and left sealed faces with zero flow. The
largest subcycle CFL was 0.379 in free fall.

The free-fall shortfall is the first-order cost of transporting with the
tick-start velocity. That velocity lags the true velocity by `g dt / 2` on
average, which predicts a fall distance of 4.087 cm. The measured value is
within 1%. The substep scheme fell 4.475 cm, also short of analytic. This
supports a second-order transport velocity as the next improvement. One
candidate is a two-step extrapolation of the last two projected velocities,
which stays divergence free. It is untested.

A temporary 120-tick dam run completed with 120 projections instead of 604,
conserved mass and kept the front within 0.02 cell of the substep result. The
liquid centre differed by 0.98 cell in x. That run is not part of the fixtures.

## Limits

The dam bounds in the test (0.5 cell for the centre, 2 cells for the front) are
provisional single-trajectory bounds that follow the observed result. The
[active-trace sensitivity result](2026-12-21-m5-pro-real-time-feasibility.md)
shows that such a bound cannot separate error from trajectory sensitivity. A
reference ensemble must replace them before they gate qualification.

The full `particle-sim-cpu` suite, `rustfmt` and Clippy passed. The e06 dam
refinement and closed-scene fixtures still pass unchanged. These results do
not measure GPU cost. One projection per tick also changes how large a
step the pressure solver and the closure logic see, and the GPU port is not
done.

Next, add the second-order transport velocity in the reference and measure
the free-fall and dam error. Then port the interval to the GPU scene and
measure wall time per tick on the M5 Pro.
