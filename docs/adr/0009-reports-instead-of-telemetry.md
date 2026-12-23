# 9. Failures are reported by hand, not by telemetry

Date: 2026-12-22

## Status

Accepted

## Context

Once published, the extension needs a way to learn which fields and countries fail. Diego asked whether it should have telemetry. ADR 0003 promises that no data leaves the browser, and the extension has no network access.

Chrome Web Store asks for a notice and an explicit consent inside the extension before collecting data, and limits the collection of browsing activity, which includes the site where a form failed ([policy FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq/), [limited use](https://developer.chrome.com/docs/webstore/program-policies/limited-use/)).

## Decision

- No telemetry. It is not added in advance either: a published extension can be updated if it is ever needed, with a new ADR.
- «Copy report» copies the site, the names of the fields and what happened with each one. It never includes data of the profile.
- At release, a small «Report» link takes its place: it copies the report and opens a form, where the person pastes it and decides whether to send it.
- Each reported form that fails becomes a test.

## Alternatives considered

- **Telemetry, on or off by default** · consent, a server and the end of «your data never leaves your browser».
- **A pre-filled GitHub issue** · public, and needs a GitHub account.
- **A form opened already filled** · its host would get the report before the person sends it.

## Consequences

Only failures that someone bothers to report are known.

Source: Claude Code thread, 2026-12-22.
