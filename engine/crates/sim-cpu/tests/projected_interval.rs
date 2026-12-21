//! One pressure projection per outer tick, checked against the substep scheme.
//!
//! The projected interval subcycles phase transport and momentum on the source
//! velocity, then applies gravity, viscosity and pressure once. These fixtures
//! check the declared physical outcomes of that scheme at equal accepted time:
//! conservation, bounded phase fractions, hydrostatic rest, free fall and a dam
//! break. The comparison with the substep scheme is an observable, not a
//! pointwise field match, because both schemes are first order in time.

use particle_sim::{Grid, OUTER_DT_S, contracts::Boundary};
use particle_sim_cpu::{
    ReferenceSession,
    coupled::{CoupledStepConfig, CoupledStepOutcome},
    fluid::{FaceValues, PressureFields},
    solver::SolveConfig,
    substep::SubstepClock,
    transport::TransportInventory,
};

const GRAVITY_M_S2: f64 = 9.80665;
const LIQUID_DENSITY_KG_M3: f64 = 1000.0;
const CARRIER_DENSITY_KG_M3: f64 = 1.2;
const MAX_SUBCYCLES: u32 = 64;
const MASS_REL_TOL: f64 = 1e-10;
const MASS_ABS_TOL_KG: f64 = 1e-14;
const FRACTION_ABS_TOL: f64 = 1e-12;
const SCALED_DIVERGENCE_TOL: f64 = 1e-8;
const REST_VELOCITY_M_S_TOL: f64 = 1e-8;

/// How one outer tick advances.
#[derive(Clone, Copy, Debug)]
enum Scheme {
    /// One projection per CFL-limited substep.
    Substeps,
    /// One projection per tick with transport subcycles.
    Projected,
}

#[derive(Clone, Copy, Debug)]
struct TickStats {
    projections: u32,
    max_subcycle_cfl: f64,
}

fn zero_faces(grid: Grid) -> FaceValues {
    FaceValues {
        u: vec![0.0; grid.u_faces()],
        v: vec![0.0; grid.v_faces()],
    }
}

fn full_interior_aperture(grid: Grid) -> FaceValues {
    let mut aperture = zero_faces(grid);
    for y in 0..grid.height() {
        for x in 1..grid.width() {
            aperture.u[grid.u_face_index(x, y).unwrap()] = 1.0;
        }
    }
    for y in 1..grid.height() {
        for x in 0..grid.width() {
            aperture.v[grid.v_face_index(x, y).unwrap()] = 1.0;
        }
    }
    aperture
}

/// A closed box whose liquid cells are chosen by `is_liquid(x, y)`.
fn session_with_liquid(
    width: u32,
    height: u32,
    is_liquid: impl Fn(u32, u32) -> bool,
) -> ReferenceSession {
    let grid = Grid::new(f64::from(width), f64::from(height)).unwrap();
    let mut liquid_mass_kg = vec![0.0; grid.cells()];
    let mut carrier_mass_kg = vec![0.0; grid.cells()];
    let mut density_kg_m3 = vec![0.0; grid.cells()];
    for y in 0..height {
        for x in 0..width {
            let cell = grid.cell_index(x, y).unwrap();
            if is_liquid(x, y) {
                density_kg_m3[cell] = LIQUID_DENSITY_KG_M3;
                liquid_mass_kg[cell] = LIQUID_DENSITY_KG_M3 * grid.cell_volume_m3();
            } else {
                density_kg_m3[cell] = CARRIER_DENSITY_KG_M3;
                carrier_mass_kg[cell] = CARRIER_DENSITY_KG_M3 * grid.cell_volume_m3();
            }
        }
    }
    let inventory = TransportInventory::new(
        grid,
        LIQUID_DENSITY_KG_M3,
        CARRIER_DENSITY_KG_M3,
        liquid_mass_kg,
        carrier_mass_kg,
        vec![0.0; grid.cells()],
        vec![0.0; grid.cells()],
        vec![false; grid.cells()],
    )
    .unwrap();
    let fields = PressureFields::new(
        grid,
        [Boundary::Closed; 4],
        density_kg_m3,
        vec![0.0; grid.cells()],
        zero_faces(grid),
        full_interior_aperture(grid),
    )
    .unwrap();
    let mut session = ReferenceSession::new(grid);
    session.set_pressure_fields(fields).unwrap();
    session.set_transport_inventory(inventory).unwrap();
    session
}

fn advance_tick(session: &mut ReferenceSession, scheme: Scheme, gravity_m_s2: f64) -> TickStats {
    let mut clock = SubstepClock::new(OUTER_DT_S, 256).unwrap();
    let limit = match scheme {
        Scheme::Substeps => 1,
        Scheme::Projected => MAX_SUBCYCLES,
    };
    let mut max_subcycle_cfl = 0.0_f64;
    loop {
        let outcome = session
            .advance_projected_interval(
                &mut clock,
                CoupledStepConfig {
                    gravity_m_s2,
                    cell_dynamic_viscosity_pa_s: None,
                    pressure: SolveConfig {
                        max_iterations: 1024,
                        ..SolveConfig::default()
                    },
                },
                limit,
            )
            .unwrap_or_else(|error| {
                panic!(
                    "{scheme:?} rejected after {} s: {error:?}",
                    clock.accepted_time_s()
                )
            });
        match outcome {
            CoupledStepOutcome::Advanced {
                pressure,
                max_face_cfl,
                ..
            } => {
                assert!(pressure.scaled_divergence <= SCALED_DIVERGENCE_TOL);
                max_subcycle_cfl = max_subcycle_cfl.max(max_face_cfl);
            }
            CoupledStepOutcome::Complete => break,
            CoupledStepOutcome::Paused { remaining_s, .. } => {
                panic!("{scheme:?} paused with {remaining_s} s remaining")
            }
        }
    }
    assert!((clock.accepted_time_s() - OUTER_DT_S).abs() <= 1e-14);
    TickStats {
        projections: clock.accepted_substeps(),
        max_subcycle_cfl,
    }
}

fn assert_bounded_and_closed(session: &ReferenceSession) {
    let inventory = session.transport_inventory().unwrap();
    for cell in 0..inventory.grid().cells() {
        let alpha = inventory.alpha(cell).unwrap();
        assert!(
            (-FRACTION_ABS_TOL..=1.0 + FRACTION_ABS_TOL).contains(&alpha),
            "cell {cell}: alpha {alpha}"
        );
        assert!(inventory.carrier_mass_kg()[cell] >= 0.0);
    }
    let fields = session.pressure_fields().unwrap();
    for (opening, speed) in fields
        .aperture()
        .u
        .iter()
        .zip(&fields.velocity_m_s().u)
        .chain(fields.aperture().v.iter().zip(&fields.velocity_m_s().v))
    {
        if *opening == 0.0 {
            assert_eq!(*speed, 0.0, "a sealed face carries flow");
        }
    }
}

fn assert_conserved(first: f64, last: f64, phase: &str) {
    let allowed = MASS_ABS_TOL_KG.max(MASS_REL_TOL * first.abs());
    assert!(
        (last - first).abs() <= allowed,
        "{phase} mass changed from {first} to {last}, allowed {allowed}"
    );
}

/// Liquid centre of mass in metres from the top-left corner, and 99th
/// percentile of liquid mass by column from the left wall.
fn observables(session: &ReferenceSession) -> (f64, f64, f64) {
    let inventory = session.transport_inventory().unwrap();
    let grid = inventory.grid();
    let dx = grid.cell_width_m();
    let mut total = 0.0;
    let (mut x_sum, mut y_sum) = (0.0, 0.0);
    let mut by_column = vec![0.0; grid.width() as usize];
    for y in 0..grid.height() {
        for x in 0..grid.width() {
            let mass = inventory.liquid_mass_kg()[grid.cell_index(x, y).unwrap()];
            total += mass;
            x_sum += mass * (f64::from(x) + 0.5) * dx;
            y_sum += mass * (f64::from(y) + 0.5) * dx;
            by_column[x as usize] += mass;
        }
    }
    let target = 0.99 * total;
    let mut cumulative = 0.0;
    let mut front = 0.0;
    for (column, mass) in by_column.iter().enumerate() {
        if cumulative + mass >= target {
            front = (column as f64 + (target - cumulative) / mass) * dx;
            break;
        }
        cumulative += mass;
    }
    (x_sum / total, y_sum / total, front)
}

fn run(
    session: &mut ReferenceSession,
    scheme: Scheme,
    gravity_m_s2: f64,
    ticks: usize,
) -> (u32, f64) {
    let first = session.transport_inventory().unwrap().totals();
    let mut projections = 0;
    let mut max_cfl = 0.0_f64;
    for _ in 0..ticks {
        let stats = advance_tick(session, scheme, gravity_m_s2);
        projections += stats.projections;
        max_cfl = max_cfl.max(stats.max_subcycle_cfl);
        assert_bounded_and_closed(session);
    }
    let last = session.transport_inventory().unwrap().totals();
    assert_conserved(first.liquid_mass_kg, last.liquid_mass_kg, "liquid");
    assert_conserved(first.carrier_mass_kg, last.carrier_mass_kg, "carrier");
    (projections, max_cfl)
}

#[test]
fn hydrostatic_rest_is_unchanged_with_a_projected_interval() {
    let mut session = session_with_liquid(16, 16, |_, y| y >= 8);
    let before = session.transport_inventory().unwrap().clone();
    let (projections, _) = run(&mut session, Scheme::Projected, GRAVITY_M_S2, 200);
    assert_eq!(projections, 200);
    let after = session.transport_inventory().unwrap();
    for cell in 0..after.grid().cells() {
        assert!(
            (after.alpha(cell).unwrap() - before.alpha(cell).unwrap()).abs() <= FRACTION_ABS_TOL
        );
    }
    let velocity = session.pressure_fields().unwrap().velocity_m_s();
    let fastest = velocity
        .u
        .iter()
        .chain(&velocity.v)
        .fold(0.0_f64, |m, s| m.max(s.abs()));
    assert!(fastest <= REST_VELOCITY_M_S_TOL, "rest speed {fastest}");
}

#[test]
fn free_fall_matches_the_substep_scheme_and_uses_one_projection_per_tick() {
    let block = |x: u32, y: u32| (5..11).contains(&x) && (2..8).contains(&y);
    let ticks = 6;
    let mut projected = session_with_liquid(16, 48, block);
    let mut substeps = session_with_liquid(16, 48, block);
    let (_, y0, _) = observables(&projected);
    let (projections, cfl) = run(&mut projected, Scheme::Projected, GRAVITY_M_S2, ticks);
    let (reference_projections, _) = run(&mut substeps, Scheme::Substeps, GRAVITY_M_S2, ticks);
    let (_, y_projected, _) = observables(&projected);
    let (_, y_substeps, _) = observables(&substeps);
    let elapsed_s = OUTER_DT_S * ticks as f64;
    let analytic_m = 0.5 * GRAVITY_M_S2 * elapsed_s * elapsed_s;
    eprintln!(
        "free fall: analytic {analytic_m:.5} m, projected {:.5} m ({projections} projections, subcycle CFL {cfl:.3}), substeps {:.5} m ({reference_projections} projections)",
        y_projected - y0,
        y_substeps - y0
    );
    assert_eq!(projections, ticks as u32);
    assert!(cfl <= 0.5 * (1.0 + 1e-12));
    assert!(reference_projections >= 3 * projections);
    // Transport uses the tick-start velocity, which lags the true velocity by
    // g dt / 2 on average. Over time t that costs g dt t / 2 of fall distance.
    // This first-order lag is the scheme's declared error, not a tolerance fit.
    let first_order_lag_m = 0.5 * GRAVITY_M_S2 * OUTER_DT_S * elapsed_s;
    let expected_m = analytic_m - first_order_lag_m;
    let fall_m = y_projected - y0;
    assert!(
        (fall_m - expected_m).abs() <= 0.05 * expected_m,
        "fall {fall_m} m, first-order prediction {expected_m} m"
    );
    // The substep scheme is the established reference and lags the analytic
    // fall too; both must stay within a quarter of it.
    assert!((y_substeps - y0) >= 0.75 * analytic_m);
}

#[test]
fn dam_break_front_and_centre_follow_the_substep_scheme() {
    let column = |x: u32, y: u32| x < 8 && y >= 4;
    let ticks = 12;
    let mut projected = session_with_liquid(32, 16, column);
    let mut substeps = session_with_liquid(32, 16, column);
    let (projections, cfl) = run(&mut projected, Scheme::Projected, GRAVITY_M_S2, ticks);
    let (reference_projections, _) = run(&mut substeps, Scheme::Substeps, GRAVITY_M_S2, ticks);
    let (px, py, pf) = observables(&projected);
    let (sx, sy, sf) = observables(&substeps);
    eprintln!(
        "dam: projected centre ({px:.5}, {py:.5}) front {pf:.5} m in {projections} projections; substeps ({sx:.5}, {sy:.5}) front {sf:.5} m in {reference_projections}"
    );
    assert_eq!(projections, ticks as u32);
    assert!(cfl <= 0.5 * (1.0 + 1e-12));
    assert!(reference_projections >= 4 * projections);
    // Provisional single-trajectory bounds in cell widths. A reference
    // ensemble must replace them before they gate a qualification.
    let dx = Grid::new(1.0, 1.0).unwrap().cell_width_m();
    assert!(
        (px - sx).abs() <= 0.5 * dx,
        "centre x differs by {} cells",
        (px - sx).abs() / dx
    );
    assert!(
        (py - sy).abs() <= 0.5 * dx,
        "centre y differs by {} cells",
        (py - sy).abs() / dx
    );
    assert!(
        (pf - sf).abs() <= 2.0 * dx,
        "front differs by {} cells",
        (pf - sf).abs() / dx
    );
    // The projected front trails the substep front; it must not run ahead.
    assert!(pf <= sf + 0.5 * dx);
}
