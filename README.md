# Form Filler

Chrome extension that marks, counts and fills the visible personal-data fields of a page. English and Spanish, with a section for Mexican data (CURP, RFC, tax address).

1. Click the icon: fields to fill turn green and show what will go in them, the rest turn yellow and shaded, and the popup says `Will fill 8 of 10 fields`, which ones, what is left alone and how many fields are hidden.
2. Click **Fill**. Hidden fields, fields with text, cards and passwords are left alone. Only a country or phone code that the page already had chosen can change, along with an empty address or phone. Nothing is ever submitted.
3. The button turns into a check and the marks go away. **Undo** empties those fields again, and brings back the country the page had, until you close the popup.

**Copy report** copies the name of each field and what happened with it, to tell what failed. It never includes your data.

It can hold several profiles; each Chrome profile keeps its own default.

## Privacy

- Data stays in this Chrome profile's local storage. No server, no sync, no analytics.
- It is not encrypted: someone with access to your computer user could read it.
- Before you click **Fill**, nothing is written: the page's scripts cannot read the previews.
- A page can read what is filled in it, even before you submit the form.
- The extension can only read a tab after you click its icon there.

## Limits

- Hidden-field detection covers the usual tricks (transparent, tiny, off-screen, clipped, covered), not every possible one.
- Fields in frames from another site are not filled.
- Lists drawn by the page, instead of real `<select>` elements, are filled only when they say what they are to screen readers (ARIA roles). Undo cannot empty one that started empty, unless it empties along with its country.

## Install from source

Needs Node.js.

1. `npm install` and `npm run build`.
2. In `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose `.output/chrome-mv3`.

`npm run check` runs every test.

## Credits

Postal codes of Mexico, the United States and Canada, and neighborhoods of Mexico: [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), grouped by state, with some state names changed and Canada's codes shortened.

## Documentation

- [docs/PRD.md](docs/PRD.md): features, supported platforms and scope.
- [docs/plan.md](docs/plan.md): implemented changes and known limitations.
- [docs/adr/](docs/adr/README.md): architecture decision records.
