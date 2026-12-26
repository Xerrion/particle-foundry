# Particle Foundry development guide

Particle Foundry is a browser falling-sand game. TypeScript owns the browser interface.
The default sandbox runs the legacy TypeScript engine. Rust owns the f64 CPU fluid
reference and an experimental GPU engine (WASM, wgpu and WGSL), shown at `/gpu.html`.
The GPU scene covers only limited liquid, carrier-gas, wall and marker behavior.
The default grid is 480 x 270 cells.

Phase P1 moves the complete existing sandbox to the GPU engine. The default switch
happens only after every current feature, including the eight elemental models,
passes the coverage, browser, performance, snapshot and recovery gates.
[docs/STATUS.md](docs/STATUS.md) and the live Linear project own current status.
This file does not.

## Start work

1. Load the skills `i-have-adhd`, `engineering-philosophy`, `asd-ste100` and `humanizer`.
   Search the installed skill locations if one is missing. Report any gap you cannot resolve.
   Use `asd-ste100` for instructions and responses. Use `humanizer` for prose that people read.
   Read only the engineering references that the activity needs.
2. Inspect the branch, the working-tree changes and the relevant Git history.
   For continued work, also read the associated PR and the live Linear issue.
   Preserve unrelated changes. Read `engine/AGENTS.override.md` before you edit `engine/`.
3. Find the controlling topic, contract and acceptance checks from [docs/README.md](docs/README.md).
   For migration work, use the [current-sandbox checklist](docs/plans/rust-wasm-migration/current-sandbox-scope.md)
   and the assigned engineering item.
4. Name one deliverable and its dependencies. A plan or backlog does not authorize more work.
   Record independent improvements separately unless the assigned outcome needs them.

## Do the work

- Keep one owner for each state and each module responsibility.
- Run focused checks while you work. Update the owning article when behavior, paths or commands change.
- Inspect the complete diff before delivery, including untracked and generated files.
  Run the checks in [Verify](#verify). Verify each review correction before you deliver.
- Report the changed behavior, the verification, the limits and the delivery state.
- For migration sequences, pause after each project checkpoint and wait for authorization to resume.
- Use subagents only when the user or an applicable instruction authorizes delegation.
  Give each agent one bounded task, its file ownership and the evidence you require.
  Tell each agent that all agents share the checkout and must preserve each other's changes.
  Keep dependent edits sequential. Review the combined diff before delivery.

To recover a lost session, inspect Git history, worktrees, stashes and PRs first.
Before you rebase recovered work, save a Git bundle and local-change snapshots in
ignored `artifacts/`. Exclude credentials. Integrate old commits into the current layout.
Leave a short handoff: branch, commit, dirty state, completed checks and next bounded action.

## Communicate and track

- Lead with the current result or the next action. Keep instructions short and concrete.
  Use numbered steps for sequences. Ask one concise question only when missing
  information blocks a material decision.
- Write `docs/PHASES.md` and user-facing summaries in plain language.
  Write other technical documents precisely, for agent use.
  Never use em dashes, en dashes or repeated hyphens as punctuation.
- Name checkpoints with repository identifiers: `P` is a phase, `M` is a milestone and `E` is an engineering item.
  They are not a Linear or Jira convention.
- New development happens in [particle-foundry-godot](https://github.com/Xerrion/particle-foundry-godot) and its
  [Linear project](https://linear.app/xerrion/project/particle-foundry-godot-2997687224d6). This repository holds the web game, which stays online
  until the Godot version matches it. Work here only when the user asks.
  The [web migration project](https://linear.app/xerrion/project/particle-foundry-move-the-existing-sandbox-to-rustgpu-b424bc2ac381) is canceled and kept as history.
  Use the Linear MCP when it is mounted. If Linear is unreachable, tell the user. Never skip the update silently.
- Keep the Linear issue current. Read it before you start. Check its status and dependencies before you change it.
  Preserve assignee, labels, priority and the one-week cycle planning.
  Post a comment with the PR link and commit after each PR state change (opened, ready for review, merged)
  and after each change in scope, evidence or blockers. Also post at checkpoint completion.
- Keep evidence and status aligned. Treat local verification, a pushed PR and merged `main` as three different states.
  Mark an issue Done only when its acceptance checks pass.
  Create or restructure backlog items only inside authorized planning work.

## Git and security

- NEVER hardcode secrets. NEVER commit `.env`, `.env.local` or other credential files.
  Use environment variables or a secret manager. NEVER log credentials, tokens, passwords or personal data.
- Ask permission before you install a missing tool or dependency.
  An earlier authorization to install it removes the need for a second confirmation.
- Work on feature branches. Make small, atomic commits with conventional prefixes
  (`feat:`, `fix:`, `docs:`, `refactor:`). NEVER commit a change that knowingly breaks existing tests.
- GitHub is the authoritative Git host. Use `gh`. Follow the [CI and merge policy](.github/README.md).
  Create commits and draft PRs when the assigned task includes delivery.
  Passing checks do not authorize a merge or a deployment.

## Architecture rules

- Keep authored TypeScript in `web/` and Rust and WGSL in `engine/`.
  Never recreate root `src/`, `tests/`, `crates/` or `shaders/` trees.
  [docs/project-structure.md](docs/project-structure.md) owns the module map.
- Browser modules reach simulation operations, observations and view metadata only through `web/src/engine-client/`.
  The default sandbox uses `index.ts`. The GPU page uses the dedicated `wasm.ts` host.
  Never import legacy backend internals or generated WASM from the UI. No lint rule checks this boundary, so check it in review.
- Keep one authoritative state and transport owner for each live scene.
  GPU scenes use bounded commands and asynchronous observations stamped with tick and epoch.
  Never copy the whole world into JavaScript each frame. Never run two ticking worlds.
- Do not let the synchronous legacy Canvas 2D API constrain the asynchronous GPU contract.
  Add registries or shared wrappers only when a real caller needs them.
  The E03 session contract still has mock owners.
- Keep one authored material catalogue at `web/src/materials/definitions.ts`.
  Generate validated Rust and WGSL projections from it. Never maintain handwritten copies.
  An element reference entry is not evidence of implemented physics.
- Write new numerical references in Rust. Never add a TypeScript implementation that someone must port later.
- Keep legacy scenes and their regressions until supported-scene conversion and the promotion gates pass.
- Follow E00 to E14 inside P1. P2 to P9, FIRE-W08 and optional worker or product expansion
  stay deferred, and finishing P1 does not activate them. Keep their specifications.
  Implement them only when the user selects that work.
- Create a Rust module or shader family when its milestone has a caller.
  Never add empty crates or future shader trees for appearance.
  [engine/AGENTS.override.md](engine/AGENTS.override.md) owns the engine layout.

## Verify

Run tasks from the repository root. `mise.toml` owns tool versions and commands.
Never add duplicate package scripts or another task framework.

| Command                                                           | Purpose                                                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `mise install` then `mise run setup`                              | Install pinned tools and dependencies; Bun uses `web/bun.lock` with `--frozen-lockfile`         |
| `mise run dev`                                                    | Start Vite; production output is `web/dist/`                                                    |
| `mise run docs:check`                                             | Validate guidance, links, manifests, preserved evidence and the browser handbook                |
| `mise run docs:build`, `mise run docs:serve`                      | Compile the complete handbook into ignored `artifacts/docs/` and serve it on loopback port 8000 |
| `mise run lint`, `mise run typecheck`, `mise run test`            | Check browser code, types and regressions                                                       |
| `mise run rust:fmt`, `mise run rust:clippy`, `mise run rust:test` | Check Rust formatting, lint and workspace tests                                                 |
| `mise run build:wasm`, `mise run check:wasm`                      | Generate bindings and check their freshness                                                     |
| `mise run build:catalogue`, `mise run check:catalogue`            | Generate and check the single-source material projection                                        |
| `mise run test:browser`                                           | Run isolated WASM and browser smoke with optional GPU availability                              |
| `mise run ci`                                                     | Lint, TypeScript and Rust checks, tests, WASM freshness, builds, browser smoke and docs         |
| `mise run bench`                                                  | Run existing physics benchmarks when performance work needs them                                |
| `mise run docs:render`                                            | Regenerate the GPU HTML after you change its canonical Markdown                                 |

- Documentation-only edits: run `mise run docs:check` and inspect the diff.
- Structural changes: run the existing behavior tests.
  Keep deterministic seeds, fixed-step timing, source accounting and conservation assertions.
  Use tolerances for derived floating-point values.
  Keep the ambient-air movement regression in `web/tests/legacy/physics/motion.test.ts`.
- Code changes: run focused behavior tests. Run `mise run ci` before you deliver
  application, engine or build changes.
- Do not add tests that only repeat implementation details.
  Keep meaningful regression assertions and numerical tolerances.
- The default browser smoke can pass with `gpu.status: unavailable`.
  That result validates the executed browser and WASM checks. It does not validate GPU simulation or rendering.
  For browser GPU evidence, run
  `mise run test:browser artifacts/validation/browser/<new-run> --require-gpu` on a machine with a real adapter.
  Add `--sustained-gpu` when the acceptance gate needs the sustained fixture.
  Native GPU success does not validate browser behavior.
  Default Rust tests skip the hardware fixtures that are marked ignored.
- Report hardware-dependent and unrun checks explicitly. Never report a planned gate as passed.

GitHub CI runs on standard GitHub-hosted Ubuntu runners for pushes and all pull requests.
The docs, web, Rust and browser jobs stay separate. The final `verify` job requires all applicable jobs.
The [CI policy](.github/README.md) describes path filters. The hosted image supplies Chrome.
The workflow installs the pinned project tools and Rust.
Keep the former Charles runner service stopped. Re-enabling self-hosted routing needs a separate decision.
Never configure additional or paid GPU runners without explicit user approval.
Keep required GPU validation as separate local hardware evidence.

## Documentation

- Use [docs/README.md](docs/README.md) to read only the topics the task needs.
  It defines document authority and the article maintenance convention.
- Keep current behavior, accepted design, planned work and historical evidence separate.
  Reading a plan does not widen the assigned scope or authorize its backlog.
- The checked-out source, including uncommitted changes, defines current behavior.
  Investigate any conflict between code and documents before you resolve it.
- Update the owning article when behavior, paths or commands change. Link to canonical facts.
  Never copy status or contracts. Topic articles link source symbols, regression tests, limits and rationale.
  [docs/legacy-sandbox.md](docs/legacy-sandbox.md) describes the existing controls.
  The root README is the quick start.
- Keep qualitative references, such as the Sandspiel smoke test, in `docs/sources.md` and the relevant deferred plan.
  Inspiration does not add a requirement or authorize gameplay work.
- Record new evidence against the Git commit and the working-tree changes.
  Historical source ZIPs and their hashes are audit provenance. They are not a development dependency.
- Preserve `docs/history/`, `docs/evidence/`, the source and fire provenance manifests and the original audit files byte for byte.
  Their paths and line numbers stay historical. The 2026-09-27 `web/` and `engine/` layout supersedes older advice to keep root `src/`.
  `docs/data/` holds planning data, not runtime data.
- Keep transient logs, profiles, screenshots and recoverable snapshots in ignored `artifacts/`.
  Never commit credentials or generated build output.

<!-- dev-tooling:start -->

## Development tooling

Run these mise tasks from the repository root. Existing project instructions and prerequisite tasks still apply.
Review formatting and safe-fix diffs; do not rewrite unrelated files or change tool versions as part of a routine check.

- Before finishing changes across stacks, run all configured lint, formatting, and type checks. Use `mise run check`.
- To format every selected language, run the aggregate formatter and review the diff. Use `mise run format`.
- After cross-stack behavior changes, run all configured test suites and their prerequisites. Use `mise run test`.
- When project dependencies changed or are missing, sync dependencies for selected projects. Use `mise run deps`.

### Docker

- After Dockerfile edits, check the selected files with Hadolint. Use `mise run check:docker`.
- To build the configured Docker image, use Docker with a running daemon. Use `mise run build:docker`.
- To build and run the configured Docker image, start a container that is removed on exit. Use `mise run run:docker`.

### JavaScript / TypeScript

- When JavaScript dependencies change or are missing, install the package dependencies. Use `mise run deps:javascript`.
- After JavaScript or TypeScript edits, check lint, formatting, and import organization with Biome. Use `mise run check:javascript`.
- When formatting or safe lint fixes need correction, run Biome check with write enabled; this also organizes imports. Use `mise run format:javascript`.
- After TypeScript changes, run the package or existing project type check and its prerequisites. Use `mise run typecheck:javascript`.
- After behavior changes, run the package or existing project tests and their prerequisites. Use `mise run test:javascript`.

### Markdown

- After Markdown edits, run Markdownlint and Prettier checks. Use `mise run check:markdown`.
- When Markdown formatting needs correction, run Prettier scoped to Markdown, not JavaScript or TypeScript. Use `mise run format:markdown`.

### Python

- After Python edits, check Ruff lint and formatting. Use `mise run lint:python`.
- When Python formatting needs correction, run the formatter. Use `mise run format:python`.
- When applying safe Ruff lint fixes, review the resulting diff. Use `mise run fix:python`.
- After Python API, annotation, import, or dependency changes, check types with ty. Use `mise run typecheck:python`.
- This is script-only Python tooling. Do not create a uv project or pytest suite just to run these checks; retain the project's existing script setup and validation tasks.

### Rust

- After Rust edits, check rustfmt and Clippy for the locked workspace. Use `mise run check:rust`.
- When Rust formatting needs correction, run rustfmt. Use `mise run format:rust`.
- After Rust behavior changes, run locked workspace tests. Use `mise run test:rust`.

Tool versions, variables, and tasks in higher-precedence mise files override the generated fragment. Check `mise config` and `mise tasks ls` when behavior differs.
Run installation or dependency-sync commands only when needed; they can download packages or execute dependency build scripts.
<!-- dev-tooling:end -->
