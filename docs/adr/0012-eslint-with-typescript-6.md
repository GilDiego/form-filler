# 12. ESLint with type information, on TypeScript 6 next to 7

Date: 2026-12-23

## Status

Accepted

## Context

The compiler does not catch a forgotten `await` or a promise used as a condition. Almost everything here that touches the browser is asynchronous, so those mistakes would fail without a sign.

`typescript-eslint` 8.77 finds them, but needs TypeScript below 6.1 ([supported versions](https://typescript-eslint.io/users/dependency-versions/)), and the project is checked with TypeScript 7.

## Decision

- ESLint with the `recommended` rules, and `recommendedTypeChecked` for TypeScript. It is part of `npm run check`.
- Both compilers are installed. `typescript` is an alias of `@typescript/typescript6`, for the tools that import it; `@typescript/native` is TypeScript 7 and gives the `tsc` command that checks the types.
- Two adjustments: async functions are allowed as event handlers, and a field may be taken out of an object to leave it behind.

## Alternatives considered

- **Oxlint** · works with TypeScript 7 and is faster, but ESLint is the more widely known tool and speed is no problem at this size.
- **Going back to TypeScript 6 for everything** · one compiler, but gives up version 7 only because of the linter.
- **Wrapping every async event handler** · more code with the same behavior.

## Consequences

When `typescript-eslint` supports TypeScript 7, the aliases go away and `typescript` is version 7 again.
