# LikeC4 Brand Icon Design

## Intent

Use the provided `assets/M.png` in both the architecture diagram and the LikeC4 web UI, so the model and its preview share the same mark.

## Goals and Non-Goals

- Show `assets/M.png` as the icon of the `drmuellers-cloud` landscape element.
- Replace the LikeC4 UI logo with the same image.
- Do not change the browser favicon.
- Do not alter architecture content or add dependencies.

## Constraints

- Keep the existing LikeC4 version (`1.61.1`).
- Keep the image in the existing `assets/` directory and reference it by project-relative configuration/model paths.
- Use LikeC4's `LogoSvg` and `LogoIconSvg` customization slots for expanded and compact UI navigation.

## Approaches

- Model icon plus `LogoSvg` UI customization: selected, because it meets both requested placements while keeping one source image.
- Model icon only: smaller, but does not put the mark in the LikeC4 UI.
- Also replace the favicon: explicitly excluded by the user.

## Implementation Calls

- Add an image alias for `./assets` in the LikeC4 project config and use that alias from the landscape element style.
- Add the smallest supported app customization that renders the PNG through the `LogoSvg` and `LogoIconSvg` slots.
- Validate the model and generated static app; leave favicon handling unchanged.
