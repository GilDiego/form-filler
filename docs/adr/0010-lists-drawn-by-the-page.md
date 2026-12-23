# 10. Lists drawn by the page are clicked, and a default country can change

Date: 2026-12-22

## Status

Accepted. Changes one rule of [ADR 0003](0003-local-data-minimal-permissions.md): "only empty fields are filled".

## Context

The sign-up of AWS draws its lists of country, phone code and state with buttons, not with `<select>`, so the extension did not see them. It also starts with the United States and `+1` chosen: an address of Mexico was filled under the wrong country, and the list of states never had the right one.

## Decision

- Buttons that declare a list with ARIA (`role="combobox"`, `aria-haspopup`) count as fields. On **Fill** the extension opens each one, reads its options, clicks the right one and closes it. Nothing is opened before that.
- The page only reports the options. The popup chooses, so the page still never gets the profile.
- A country or phone code already chosen is replaced only when the address or phone of the same form and scope is empty and the profile has it. If someone typed any of it, the country stays. Menus in the header, footer or navigation are never touched.
- The country goes first. Then the page is read again, because the states, or the fields, can be others.
- The preview shows the change before **Fill**, and **Undo** brings back what the page had.

## Alternatives considered

- **Rules for each site** · exact, but one more to maintain for every site.
- **Never touching a chosen country** · leaves an address with the wrong country.
- **Opening the lists when the popup opens** · would know the options sooner, but the page would move before the person accepts.

## Consequences

The popup promises these fields without knowing the options; one without a match is reported afterwards as not filled. Undo cannot empty a list that started empty, unless the page empties it along with the country. Lists without ARIA are still not seen.

Source: Claude Code thread, 2026-12-22.
