# Deferred visual polish

These items are intentionally kept out of PR #46's Finance v2/storage scope. Implement them as small, independently reviewable PRs after the merge.

## Follow-up PR: Home screen button cleanup
- Inspect the Home screen for the redundant/extra button.
- Confirm the intended primary action and remove only the duplicate control.
- Verify spacing and navigation on the Home screen after removal.

## Follow-up PR: Header and system status bar
- Fix the header overlapping or intruding into the Android status bar area.
- Respect the system status-bar inset for time, date, signal and battery.
- Preserve the approved Azure header composition, proportions and dark top area.
- Verify on-device across supported screen sizes and edge-to-edge/system-bar configurations.

## Follow-up PR: Preorder photo cropper polish
- Further tune horizontal drag feel and slider synchronization.
- Refine zoom behavior and its interaction with horizontal/vertical positioning.
- Verify edge behavior, reset, persisted crop settings, preorder cards and activation into Collection top-ups.
- Keep the shared crop geometry consistent with the header/performer image editors.

## Scope rule
Each follow-up should address one visual area, include focused regression tests where practical, and avoid unrelated finance/storage changes. Do not alter approved Azure icon assets unless explicitly requested.
