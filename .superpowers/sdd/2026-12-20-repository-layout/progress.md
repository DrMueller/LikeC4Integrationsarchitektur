# SDD ledger — plan: docs/superpowers/plans/2026-12-20-repository-layout.md

- Workspace: current checkout on `main`, explicitly approved by user.
- Pre-flight: Task 1 produces the model npm project rooted at `models/`; Task 2's package builder consumes model inputs from `models/`, so it must follow Task 1. Task 3 pipelines consume both locations and follows Tasks 1–2. Task 4 documentation follows all path moves.
- Ruling: Execute directly on `main` — user explicitly requested direct-main implementation earlier and confirmed plan execution; cost if wrong: in-progress changes share the active branch/worktree.
- Ruling: Keep engineering spec/plan history under root `docs/superpowers/` as designed; do not rewrite historical MCP paths — cost if wrong: older docs retain superseded paths, but current repository guidance and this layout spec identify canonical paths.
- Baseline: root `npm test` passed (37 tests); MCP host `npm test` passed (22 tests). Working tree was clean before creating this ledger and executing the plan.
- Task 1 RED: path-sensitive model tests were updated and root `npm test` produced the expected missing-new-path failures (33 failed due old model/test paths; five tests passed, including original layout assertion failing because models manifest was not yet present).
- Task 1 partial: moved LikeC4 source trees/config/assets/tests/scripts, model npm manifest+lockfile and inventory README into `models/`; model suite now passes 38/38.
- Task 1: complete (`npm --prefix models run check` -> 39 tests passed, validation and format passed, no open values; `npm --prefix models run build` passed with pre-existing large-chunk warning).
- Task 2: complete (`npm --prefix sources/mcp-host test` -> 24 passed, including package assembly and live MCP integration tests).
- Task 2: Ruling: Resolve LikeC4 workspace from `sources/mcp-host/` by checking `models/likec4.config.json`, while preferring a config at the given root for the normalized deployment ZIP — the source tree and ZIP intentionally have different model-root locations; cost if wrong: a future layout depth or ZIP layout change needs a matching resolver/test update.
- Task 3 partial: moved Terraform sources into `pipelines/terraform/`, updated ignore rules, and added pipeline path assertions. Backend files and provider lockfile were verified byte-identical by SHA-1 against `HEAD`.
- Task 3: Ruling: Retain ignore patterns for the old `infra/terraform/` path as well as `pipelines/terraform/` because a local untracked `.terraform/` provider cache still exists there — avoids surfacing cached providers/state as repository changes; cost if wrong: stale ignore rules can remain after the local cache is removed.
