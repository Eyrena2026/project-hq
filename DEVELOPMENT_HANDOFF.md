# Project HQ — development handoff

## Current source of truth

- Main branch: `main`
- Current release commit: `1a352c41d2c922a8f95bed9641cd3ddbd2195b3e`
- Version: `1.2.22`; Android `versionCode 130`.
- The application is offline-first and uses TypeScript/React with Dexie/IndexedDB.
- No mandatory server, cloud sync or new production dependencies.

## Integration completed

The architecture refactor and the feature work from former PRs #20, #22 and #23 are now integrated into `main`.

- Task detail screen with navigation back to the originating section, linked project and swipeable photo gallery.
- Dedicated idea and waiting detail screens with project navigation.
- Optional signed references and contacts on projects, tasks, ideas and waiting items.
- Legacy `Idea.links` and existing photo fields are preserved.
- Waiting records support photos/screenshots.
- Safe HTTP(S), `mailto:` and `tel:` reference validation is applied during backup import.
- Search includes reference labels/addresses; waiting records sort by next-check and expected dates.
- Record lists show counts of materials and references.
- Long record forms scroll predictably; photo controls use a compact grid.
- CI actions use current major versions; Pillow is pinned for reproducible Android launcher assets.

## Verification

- 46/46 unit and integration tests passed.
- TypeScript and Web Build passed.
- Dependency audit passed.
- Android debug APK built successfully; launcher assets were verified inside the APK.
- Verified artifact: `hornys-azure-manager-debug-apk`, workflow run `51962619698`.
- The APK artifact was built from a tree identical to the current `main` tree.

## Product invariants

- RUB only. Preserve monthly, collection and general budgets and the separate financial cushion.
- Preserve backup v1/v2 compatibility, legacy data and entity links.
- Project status `completed` moves it to the separate Archive section. `archived` is legacy compatibility only, not a UI status.
- Preserve app version `1.2.22` and Android versionCode `130` unless a separate reason is approved.
- Prioritize functional and visual product improvements; avoid broad architectural refactoring.

## Known boundaries

- `appSettings` (header/logo/home-gallery personalization) is not part of the current JSON backup. Changing this requires a separately versioned backup format and migration.
- Some boundary casts remain in backup parser/repository; remove them only with legacy-field normalization and dedicated v1/v2 compatibility tests.

## Repository cleanup

- No open pull requests remain.
- PR #20, #22 and #23 were closed as superseded by the integrated implementation.
- PR #25 was merged into the architecture branch; PR #24 was merged into `main`.
- Historical branch refs are still present. The connected GitHub actions used for this work do not expose branch-ref deletion; delete obsolete refs manually from the repository Branches page after confirming they are no longer needed.
- Continue new work directly from `main`, creating one short-lived feature branch per coherent change.
