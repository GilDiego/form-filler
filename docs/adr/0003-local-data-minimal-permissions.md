# 3. Data stays local, access only on click

Date: 2026-12-22

## Status

Accepted

## Context

The profiles hold identity data. Diego does not want to receive anyone's data. He wants two profiles at hand, each the default in a different Chrome profile.

## Decision

- Profiles live in `chrome.storage.local`, closed to page scripts. No server, no network (CSP), no sync.
- Permissions are only `activeTab`, `scripting` and `storage`.
- Several profiles, one default per Chrome profile. Export and import move them between Chromes.
- Only visible, empty fields are filled, and only with the values they need. Cards, passwords and codes never. The form is never submitted. When an address could be home or tax, the popup asks.

## Alternatives considered

- **`chrome.storage.sync`** · sends data to Google and only works inside one account, so it does not join personal and work.
- **Access to every site** · would reach frames from other sites, at the cost of permanent access to all pages.
- **Password on the data** · left out of the first version: it would have to be typed to unlock.

## Consequences

Data is not encrypted on disk, and the data form says so. Frames from another site are counted, not filled. Editing a profile in one Chrome does not change the other.

Source: Claude Code thread, 2026-12-22.
