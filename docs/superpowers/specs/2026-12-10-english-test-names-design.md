# English Test Names Design

## Intent

Make the test suite and its test-specific support code consistently readable in English without changing what the tests assert or what the model contains.

## Goals

- Translate test descriptions, test-support filenames and identifiers, and test-support comments to English.
- Update imports in scripts that consume shared test utilities.
- Preserve test behavior and existing LikeC4 domain identifiers and German fixture content.

## Non-goals

- Translate domain data, DSL examples, model-facing diagnostic text, or user-facing documentation.
- Change production behavior or test coverage.

## Constraints

- Keep the existing Vitest conventions and minimize unrelated changes.
- Verify with the project's test command.

## Approaches

- Translate only test descriptions: smallest diff, but leaves test-specific names and helpers in German.
- Translate all test-specific names and comments while preserving domain vocabulary and fixture data: selected because it fulfills the requested consistency without changing the model contract.
- Translate all German text in the test tree: rejected because it would alter domain examples and expected content rather than just test naming.

## Implementation Choices

Rename `test/konventionen.ts` and `test/hilfen.ts`, translate their exported test-support identifiers and comments, translate all test case descriptions and test-local identifiers/comments, and update any script imports referencing the renamed module or exports. Leave domain constants/keys and asserted model content unchanged where they are part of the LikeC4 model contract.
