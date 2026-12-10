# Domain-Neutral Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove agriculture-specific wording from the public LikeC4 diagrams and documentation while retaining technical identifiers and relationships.

**Architecture:** Keep all element IDs, FQNs, filenames, interface IDs, relationship directions, protocols, and current subdomain IDs unchanged. Replace visible titles, free-text descriptions, view labels, owner names, and README language with neutral functional-role wording. Add regression tests that assert stable model structure and check for a curated set of domain-specific terms in public model/view text.

**Tech Stack:** LikeC4 1.61.1 DSL, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-domain-neutral-labels-design.md`

## Global Constraints

- Keep technical element IDs, fully qualified references, interface IDs, filenames, relationship types, directions, and protocols unchanged.
- Neutralize visible subdomain titles, system/datastore/external-system titles, relationship titles/descriptions, owner names, README and inventory where they contain domain-specific wording.
- Use general functional roles such as portals, review services, records, data exchange, billing data and external feeds.
- Do not add domain facts or change interface semantics.
- Keep all names and content clearly fictional in README.

## Review Focus

- A domain-specific term remains in a long-form relationship description or interface view title; scan model, views, README and inventory for the curated vocabulary after edits.
- A broad replacement changes technical identifiers or protocol labels; assert FQN and interface-ID counts remain stable and run LikeC4 validation.
- A neutralized title becomes ambiguous between systems; check that each element remains distinct and role-identifiable in its existing subdomain.
- Existing curated source-like technical terms are mistaken for domain prose; review matches in context and preserve protocols, technology values and IDs.
- Generated build output or dependency files contain old labels from a previous build; build into the configured output and inspect tracked source areas, not vendored dependencies.

---

### Task 1: Neutralize visible model labels and prose

**Files:**
- Modify: `model/subdomains/**/*.c4`
- Modify: `model/externalsystems/*.c4`
- Modify: `model/interfaces/*.c4`
- Modify: `views/subdomains.c4`, `views/schnittstellen.c4`, `views/views.c4`
- Modify: `README.md`, `docs/inventar.md`
- Test: `test/regeln.spec.ts`, `test/views.spec.ts`

**Interfaces:**
- Consumes: current model IDs, FQNs and interface IDs.
- Produces: the same 73 model elements and 78 relationships, all existing interface IDs retained, with domain-neutral visible labels and descriptions.

- [ ] Add a regression assertion that the element count is 73, relationship count is 78, and sorted interface IDs match the current model set.
- [ ] Add a test scanning public model and view text for selected domain-specific words (including animal, crop, farm, slaughter, grain and nutrient-balance terms).
- [ ] Run `npm test -- test/regeln.spec.ts test/views.spec.ts`; expect the new domain-term assertion to fail before content is changed.
- [ ] Replace domain-coded system and external-system titles with neutral, role-based titles while retaining IDs and model structure.
- [ ] Rewrite relationship titles and descriptions that name agricultural entities, products or workflows as neutral examples; retain technical protocols and interface IDs.
- [ ] Rename subdomain display titles only where their visible wording is domain-specific; keep their IDs and navigation targets.
- [ ] Replace named fictional Product Owners with a new set of neutral fictional person names and update the test only if it checks the naming pattern, not literal identities.
- [ ] Rewrite README and inventory narrative to describe a generic organizational systems example and clarify that all names and supplemental details are fictional.
- [ ] Run the targeted tests again; expect model structure assertions and the curated wording scan to pass.

### Task 2: Validate the complete model and generated site

**Files:**
- Verify: all changed model and documentation files

**Interfaces:**
- Consumes: neutralized public model from Task 1.
- Produces: validated and formatted model with passing tests and successful static build.

- [ ] Run `npm run check`; expect LikeC4 validation, format check, all tests and strict open-data check to pass.
- [ ] Run `npm run build`; expect `dist/` to build successfully.
- [ ] Review remaining curated-term matches in model and views; allow only technical terms explicitly preserved by the spec and document any such exceptions in the test.
