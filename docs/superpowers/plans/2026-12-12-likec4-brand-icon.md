# LikeC4 Brand Icon Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Use `assets/M.png` as both the `drmuellers-cloud` landscape icon and the LikeC4 web UI logo, without changing the favicon.

**Architecture:** Configure a project image alias for the existing asset and apply it to the landscape style. Add a LikeC4 app customization that renders the same PNG in the `LogoSvg` UI slot, then validate the model and build output.

**Tech Stack:** LikeC4 1.61.1, LikeC4 DSL, TypeScript/TSX customization.

**Spec:** `docs/superpowers/specs/2026-12-12-likec4-brand-icon-design.md`

## Global Constraints

- Keep LikeC4 at `1.61.1` and add no dependencies.
- Use the existing `assets/M.png` file.
- Do not change the browser favicon.
- Do not alter architecture content beyond setting the landscape icon.

## Review Focus

- Asset resolution must remain project-relative so builds work outside the developer's machine; verify with `npm run build`.
- The customization must load in both the project's local LikeC4 workflow and static build; verify the supported app-config option and run the build.
- The `LogoSvg` and `LogoIconSvg` replacements must retain supplied sizing/accessibility props; spread the slot props on each SVG.
- Favicon behavior must remain untouched; do not add or modify favicon/public HTML assets.
- The model icon must resolve through LikeC4's configured image alias; verify with `npm run validate`.

---

### Task 1: Configure the architecture and UI brand icon

**Files:**
- Modify: `likec4.config.json` to add the `@` image alias pointing at `./assets`.
- Modify: `model/drmuellers-cloud.c4` to apply `icon @/M.png` to the landscape using its `style` block.
- Create: `likec4.app.config.ts` to enable the customization file.
- Create: `likec4.customization.tsx` to replace `LogoSvg` and `LogoIconSvg` with SVG wrappers rendering the imported `assets/M.png` and forwarding the slot props.
- Preserve: `assets/M.png`; it is already present in the worktree and must not be overwritten.

**Interfaces:**
- Consumes: LikeC4 1.61.1's `defineAppConfig` from `likec4/config`, `defineCustomComponents` from `likec4/react`, and the existing PNG.
- Produces: App config selecting `./likec4.customization.tsx`; `LogoSvg` and `LogoIconSvg` components that embed the PNG through SVG `<image>` elements; model style referencing the PNG through `@`.

- [ ] **Step 1: Confirm the installed CLI exposes app-config support**

Run: `npx likec4 build --help`
Expected: the CLI supports loading `likec4.app.config.ts` (or documents the app-config flag); if not, stop and adjust the app customization wiring to the supported 1.61.1 interface before editing.

- [ ] **Step 2: Configure the project image alias and landscape icon**

Add `"imageAliases": { "@": "./assets" }` to `likec4.config.json`; in `model/drmuellers-cloud.c4`, add a `style` block to `landscape drmuellers-cloud 'DrMuellers Cloud'` with `icon @/M.png`.

- [ ] **Step 3: Add the app config and UI logo customization**

Create `likec4.app.config.ts` using `defineAppConfig` to point `customization` to `./likec4.customization.tsx`. In `likec4.customization.tsx`, import `assets/M.png`, define `LogoSvg` and `LogoIconSvg` with `defineCustomComponents`, spread the received SVG props on each root `<svg>`, and render the image with a `preserveAspectRatio` that keeps the square mark undistorted.

- [ ] **Step 4: Validate the edited model**

Run: `npm run validate`
Expected: exit code 0 with no LikeC4 diagnostics.

- [ ] **Step 5: Build the static LikeC4 app**

Run: `npm run build`
Expected: exit code 0 and generated output includes the custom logo asset; no favicon files are changed.
