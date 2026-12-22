# 7. Previews are drawn over the page, not written in it

Date: 2026-12-22

## Status

Accepted

## Context

While the popup is open, each field should already show the text it will get, as Chrome's own autofill does. Chrome keeps that text away from the page until the person accepts; an extension has no such mode.

## Decision

The texts are drawn in a layer over the fields, inside a closed shadow root created by the extension's isolated script. The layer ignores the mouse, follows the fields and disappears with the popup. The fields stay empty until **Fill** is clicked.

## Alternatives considered

- **Write the value and take it back** · the page would read it, and could send it, before the person accepts.
- **Change the placeholder** · the page can read it too, and lists and dates have none.

## Consequences

The values of the fields to fill reach the extension's script in the page when the popup opens, no longer on **Fill**. Text position is copied from each field, so it can be slightly off in unusual designs.

Source: Claude Code thread, 2026-12-22.
