# form-filler

Chrome extension (WXT, TypeScript, no UI framework): a click on the icon marks, counts and fills the visible personal-data fields of the page.

- Proof a change works: `npm run check` (types, ESLint, unit tests, and a real browser against `e2e/fixtures/`). GitHub runs it on every pull request.
- `src/lib/` holds the pure logic; `src/entrypoints/page.ts` is the only code that runs inside a page. It gets the values to write, never the profile.
- Never add host permissions, network access, card or password support without a new ADR.
- Interface texts go in `public/_locales/en` and `es`, always both.
- Only made-up data in tests. Exported profiles are personal data: never commit one.
- Decisions are ADRs in `docs/adr/` (Nygard format), written as public documentation: they give the project's reasons, without people, quotes or conversations.
