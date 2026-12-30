# 14. Visibility from the appearance of the field

Date: 2026-12-22

## Status

Accepted

## Context

A page can contain fields that the user cannot see, and an extension that fills them gives data without the knowledge of
the user. A page can hide a field in many ways, and most of them do not change its type or its `hidden` attribute.

## Decision

The extension calculates whether the user can see each field:

- It uses `checkVisibility` of the browser, and the size, the position and the total opacity of the field and its
  containers.
- It detects a field that is clipped by a style or by a container.
- It verifies that no solid element covers the field. For a field outside the window, it moves the page to it, looks,
  and restores the position before the browser draws.
- A radio button is visible if its label is visible, because many sites hide the button and draw the label.

The popup shows the number of hidden fields. The extension verifies the visibility again before it writes.

## Consequences

- The popup counts fields classified as hidden. The extension skips those fields during filling.
- A closed menu can also count as hidden fields, so the popup explains that most of them have no risk.
- A method that is not in the list can make a hidden field look visible.
