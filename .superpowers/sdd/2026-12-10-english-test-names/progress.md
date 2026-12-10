# SDD ledger — plan: docs/superpowers/plans/2026-12-10-english-test-names.md

Pre-flight: Task 1 consumes the existing test-helper and model-convention modules; scripts also consume the conventions module. Rename and exported-name mappings will be applied consistently to tests and scripts. No independent task interfaces.

Ruling: Execute directly on `main` — user explicitly approved this workspace after the isolation check — cost if wrong: concurrent changes on this branch could overlap.

Task 1: completed without commit (user asked to work directly; no commit requested). `npm test` → 36 passed; `npm run katalog` and `npm run offen` succeeded; generated catalog output removed after verification.

Ruling: Keep model-facing validation diagnostics in German — these are behavior/output, not test naming prose, and changing them broke an assertion; cost if wrong: someone expected all strings in test source to become English, including domain-facing diagnostics.

Final review: self-review (no subagent tool). Confirmed no old test-module/helper names remain and the test suite/script runs pass.
