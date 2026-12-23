# E08 record: M5 Pro qualification preflight

The scored [XER-98 qualification](../p1-m3-e08-qualification.md) was blocked.
A calibrated external camera, synchronized USB HID input with an LED, and
clock alignment were not verified. These browser runs are diagnostics. They
contain no measured displayed FPS, physical response latency, or same-host
comparison against the numerical reference build.

## Build and configuration

The runtime came from merged `main` commit
`3000f7b98bff8edf2e29d67cb49331444d040304`. The protocol branch had only
uncommitted documentation changes when the production build started. The
production WASM SHA-256 was
`13681f9a1162b221a29695c3433ffd44c705f64edf88d51c26471b264c5e4065`.
The host used an Apple M5 Pro, macOS 27.3 build `26C62`, and Chrome
`159.0.8154.113`. Headed Chrome reported WebGPU enabled. Its adapter reported
vendor `apple`, architecture `metal-3`, and `isFallbackAdapter: false`. The
machine used its internal Liquid Retina XDR display. The display mode and
physical capture were not calibrated for qualification.

## Executed diagnostics

The headed production preview used the 480 × 270 Water fixture. Each attempt
completed a warm-up of at least 10 ticks, then reset and applied a radius-4
Water click at `(240, 100)` while paused at tick 0. Browser automation supplied
the click and Resume, and read the recorder. Optical tags and detailed logging
were off during the timed attempt.

| Attempt | Observed result                           |
| ------- | ----------------------------------------- |
| 1       | Tick 50 when the 25-second wait timed out |
| 2       | Tick 60 in 22.6121 wall seconds           |
| 3       | Tick 47 when the 25-second wait timed out |

None of the diagnostic attempts reached the one-wall-second target. No
terminal step or draw failures were recorded. The automated waits were not
physical HID input, and the timing results do not score XER-98.

The separate headless browser smoke passed with `--require-gpu --sustained-gpu`.
It completed 3,600 rest ticks, 300 surface-perturbation ticks, and 300 seeded
Water-brush ticks. Those are functional and numerical fixture results. The
fixture does not run the scored active brush or physical display measurements.

Local evidence is in `artifacts/validation/browser/xer-98-m5-pro-diagnostic/`
and `artifacts/validation/browser/xer-98-m5-pro-sustained/` in the main
checkout. The first directory
contains the headed browser exports and build hashes. The second contains the
sustained fixture result and its logs.
