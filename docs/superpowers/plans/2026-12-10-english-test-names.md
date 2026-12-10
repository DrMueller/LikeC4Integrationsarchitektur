# English Test Names Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make test descriptions and test-specific support code consistently English without changing what the suite verifies or what the model contains.

**Architecture:** Keep the existing Vitest files and shared support module structure, but rename German-named test files/modules and exports to English. Update all imports, including CLI scripts that consume shared model utilities; leave LikeC4 domain terms and German fixture/assertion content intact.

**Tech Stack:** TypeScript, Vitest 3.2.7, LikeC4 1.61.1, npm.

**Spec:** `docs/superpowers/specs/2026-12-10-english-test-names-design.md`

## Global Constraints

- Preserve test behavior and existing LikeC4 domain identifiers and German fixture content.
- Keep the existing Vitest conventions and minimize unrelated changes.
- Do not change production behavior or test coverage.

## Review Focus

- Shared utilities imported by scripts must remain reachable after file/export renames; verify imports with `npm test` and the CLI scripts.
- Renamed test modules must not leave stale relative imports; verify the full test suite runs.
- Test descriptions and test-local identifiers/comments should be English; scan the test source files after the rename.
- German domain IDs, DSL snippets, and asserted model content must remain unchanged; review the diff for changes outside test prose and identifiers.
- Existing fixtures and their paths must remain intact; full suite execution exercises fixture loading.

---

### Task 1: Translate test suite and support names

**Files:**
- Rename `test/konventionen.ts` to `test/conventions.ts`.
- Rename `test/hilfen.ts` to `test/helpers.ts`.
- Rename `test/regeln.spec.ts` to `test/rules.spec.ts`.
- Rename `test/negativ.spec.ts` to `test/negative.spec.ts`.
- Rename `test/katalog.spec.ts` to `test/catalog.spec.ts`.
- Modify `test/views.spec.ts`, `test/conventions.ts`, `test/helpers.ts`, `test/rules.spec.ts`, `test/negative.spec.ts`, and `test/catalog.spec.ts`.
- Modify `scripts/katalog.ts` and `scripts/offen.ts` to use the renamed module and exports.

**Interfaces:**
- `test/conventions.ts` exports English equivalents for test/shared utility names: `isSystemKind`, `owningSystem`, `metadataString`, `validateModel`, `getOpenItems`, `getOpenShare`, `formatOpenShare`, and English equivalents for exported types/constants currently named in German.
- `test/helpers.ts` exports `repoRoot`, `buildFixtureWorkspace`, `patch`, `writeFile`, `loadFixture`, and `getViolationsAfter`.
- Update the CLI imports and call sites to the renamed model utilities; do not change their output or behavior.

- [x] **Step 1: Rename the test files and modules**

Rename the five German-named TypeScript test files/modules to the English paths above. Do not rename fixture directories or LikeC4 model files.

- [x] **Step 2: Translate exported utility names and test support identifiers**

In `test/conventions.ts` and `test/helpers.ts`, translate exported and internal identifiers, option-property names, and comments to English. Update all test files and both CLI scripts to match. Keep LikeC4 kinds, metadata keys, DSL literals, expected diagnostics, and output strings unchanged.

- [x] **Step 3: Translate test descriptions and test-only prose**

Translate every `test(...)` description plus test-local variables and comments in the test suite to English. Do not translate strings that are fixture/model input, assertion expectations, or domain terminology under the spec's non-goals.

- [x] **Step 4: Run the tests and utility scripts**

Run: `npm test`
Expected: Vitest completes with all tests passing.

Run: `npm run katalog`
Expected: The catalog script completes and prints its existing German/domain output without import errors.

Run: `npm run offen`
Expected: The report script completes and prints its existing German/domain output without import errors.

- [x] **Step 5: Review for stale German test names and unintended content changes**

Search `test/**/*.ts` for the old module/export names and German test descriptions. Confirm there are no stale references and that remaining German text belongs to fixtures, DSL, model diagnostics, or expected content.
