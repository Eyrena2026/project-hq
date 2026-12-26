# Project HQ — development handoff

## Working branch

- Branch: `work/product-polish-2026-12-26`
- Base: `architecture/audit-and-refactor-2026-12-26`
- Base commit: `b28b5d34054bc2748e35774c34f3f80f6a6ff435`
- The `main` branch has not been modified.
- PR #24 remains an open Draft; do not merge it into `main` as part of this work.

## Integration status

PR #22 (`feature/task-detail-page`) and PR #23 (`feature/idea-waiting-detail-pages`) are not direct-merge compatible with the architecture branch. They were developed against the pre-refactor monolithic `src/App.tsx`, while the working base splits application state, navigation, record lists, dialogs and detail screens into feature modules.

A direct merge currently reports conflicts. Do not force-merge or replace the refactored `App.tsx` with the legacy version. Port the intended user-facing changes into the current modules, preserving existing repository, finance, backup and navigation behavior. PR #23 depends on the task-detail behavior from PR #22.

The PR #22 base was briefly retargeted during the compatibility check and then restored to `main`; both PRs remain open and unmerged.

## Current progress

- Ported task, idea and waiting detail screens into the modular feature structure and connected their navigation through the app controller.
- Added optional `ReferenceLink[]` support to projects, tasks, ideas and waiting items; legacy `Idea.links` and existing photo fields remain supported.
- Waiting records now support photos/screenshots, and list search/sorting includes references and follow-up dates.
- Extended backup validation and tests for safe links and waiting photos; updated `SPEC.md`.
- Updated both workflow definitions on the architecture base so the integration PR can run validation and APK workflows.
- CI has been enabled for the integration base; final validation results are pending.

## Recommended integration sequence

1. Complete and validate the task detail port and task photo gallery from PR #22.
2. Port idea and waiting detail screens from PR #23.
3. Port optional `ReferenceLink[]` support for projects, tasks, ideas and waiting items; preserve legacy `Idea.links` and existing photo fields.
4. Add runtime backup validation and tests for safe `http:`, `https:`, `mailto:` and `tel:` references.
5. Update the SPEC only after implementation matches it.
6. Run tests, TypeScript, web build, dependency audit and Android APK workflow; inspect the final diff.

## Product invariants

- Android, TypeScript/React, Dexie/IndexedDB, offline-first; no mandatory server or cloud sync.
- RUB only. Preserve monthly, collection and general budgets and the separate financial cushion.
- Preserve backup v1/v2 compatibility, legacy data and entity links.
- Project status `completed` moves it to the separate Archive section. `archived` is legacy compatibility only, not a UI status.
- Preserve app version `1.2.22` and Android versionCode `130` unless a separate reason is approved.
- Prioritize functional and visual product improvements; avoid broad architectural refactoring.
