# 11. Undo sits next to the title, not where Fill was

Date: 2026-12-22

## Status

Accepted

## Context

After filling, the Fill button shrinks into a round check. Undo used to take the rest of that row, so the mouse that had just clicked Fill was over Undo, and a second click undid everything. Nobody can know at which point of the button the click will land.

## Decision

Undo is a round button next to the title of the popup, above the area Fill had. The check stays in the center of its row. Undo does not take the keyboard focus either, so a second Enter does nothing. The browser test checks that the two areas never overlap.

## Alternatives considered

- **Check and Undo as two circles in the same row** · Undo would still be under a click near that side of the button.
- **Ignoring clicks on Undo for a moment** · hides the problem instead of removing it, and a slow second click would still undo.

## Consequences

Undo is farther from the check, and its icon has no text next to it, only a tooltip. Anything added above Fill must keep Undo out of the area Fill had.
