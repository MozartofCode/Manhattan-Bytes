# Contributing

Thanks for helping. The most useful thing you can do is fix a fact.

## Fix or suggest a place

No code needed: [open an issue](https://github.com/MozartofCode/Manhattan-Bytes/issues/new/choose) with the restaurant and a link to the page on **its own website** that shows the right fact.

To do it yourself, edit one of these, then run `npm run data:seed`:

- `scripts/seed-cards.txt`: the line, dishes and tips on the first 100 cards
- `scripts/seed-hours.txt`: opening hours for the first 100
- `scripts/links.json`: a website that moved, or `null` for one that died
- `scripts/more/places.json`: the other 900

Never edit `data/curated.json` by hand. It's rebuilt from these.

## Rules for the data

- Facts come only from the restaurant's own site, NYC Open Data or OpenStreetMap. **Nothing from review or listing sites**: no ratings, no reviews, no copied text.
- Write in your own words. If you can't back it up, leave it out.
- No health inspection results and no claims about people.

## Change the code

Node 22.18 or newer.

```bash
npm install
npm run dev
```

Before you open a pull request, run the same checks GitHub does:

```bash
npm test && npm run data:validate && npm run build
```

What we care about: simple to use, calm to look at, works on a phone, and collects nothing about visitors. Color on the map only ever means how busy a place is.

By contributing you agree that your code is shared under the MIT license and your data changes under the ODbL.
