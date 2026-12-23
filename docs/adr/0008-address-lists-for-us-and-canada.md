# 8. Linked address lists for the United States and Canada

Date: 2026-12-22

## Status

Accepted. Extends [0005](0005-linked-address-lists.md)

## Context

ADR 0005 gave linked lists to Mexico only, because lists for every country are far too much data. Diego wants them for the United States and Canada too, and for no other country.

Measured on 2026-12-22 with GeoNames: the United States takes 0.7 MB. Canada has 900,676 lines of full postal codes in a 52 MB file. Cut to the first half of each code (`K1A`) they take 0.2 MB, but 332,390 codes are in areas that several cities share, where the first half does not give the city.

## Decision

- State or province, city and postal code narrow each other in both countries. Neighborhood stays a plain box: the data has none.
- Canada's lists hold the first half of each code, plus the second halves where several cities share the first (1.2 MB). A full code gives the province, and also the city unless two cities share that very code (770 codes). The form suggests no codes there.
- The state is found by looking the code up, not only by its first digits: some states share them.
- The profile keeps the full name of a state. Its abbreviation is used for lists that show it and for boxes too short for the name.
- No other country gets lists.

## Alternatives considered

- **All of Canada's full codes** · 2.9 MB; the extra ones never change the answer.
- **Only first halves** · leaves the city to choose for a third of the codes.
- **Canada's short GeoNames file** · its names are areas («Downtown Toronto (CN Tower / …)»), not cities.
- **One file per country** · every address would load all of it; one per state loads only what it needs.

## Consequences

The built extension grows from about 3 MB to about 5 MB (1.6 MB zipped). Each US code has only its main city, and military codes (APO, FPO) have no state in the data; «Other» covers both.

Source: Claude Code thread, 2026-12-22.
