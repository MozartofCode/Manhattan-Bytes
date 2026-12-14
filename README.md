# Manhattan Bytes

Type what you're craving and the map lights up with where to eat in Manhattan.

This is the UI-first preview: 100 real restaurants, a custom night map and instant in-browser search. No keys, accounts or server.

```bash
npm install
npm run dev
```

## What's real and what's a placeholder

| Real | Placeholder |
|---|---|
| Restaurant names, addresses and map positions | How busy each place is (simulated) |
| Opening hours for all 100 (OpenStreetMap, plus 39 read from public listings) | Ranking scores and confidence |
| 7,426 background dots from OpenStreetMap | The run log in `data/runs` |
| All 100 summaries, what to order, and the 4 to 7 pages each was written from | |

Both `data/curated.json` and the sample run log in `data/runs` carry `"sample": true`. Remove the flag and the preview notices disappear.

## Where things are

- `src/lib/search.ts`, `synonyms.ts`, `neighborhoods.ts`: how a query is understood
- `src/lib/ranking.ts`: the ranking formula
- `src/lib/mapStyle.ts`: the map's look
- `src/lib/sky.ts`: colors for each time of day, from New York's real sunrise and sunset
- `src/lib/hours.ts`: what's open at a given moment
- `src/lib/crowd.ts`: how busy each place is. **Simulated for now**; a real feed replaces `simulate`
- `scripts/seed-guide.txt`: go if, skip if, good to know, and where critics and diners differ, for every place
- `scripts/seed-contacts.json`: each place's website and phone, from `npm run data:contacts`
- `src/lib/links.ts`: each restaurant's own address, like `/r/raos-east-harlem`. The build writes a real page for each one, with its own title and preview text
- `src/lib/reports.ts`: one-tap answers ("how busy is it", "would you go again"), saved only in the visitor's browser for now. On the dev server, add `?example` to the address to see made-up answers
- `src/lib/pictures.tsx`: the little drawings for dishes and notes, matched by word
- `scripts/seed-lines.txt`, `scripts/seed-said.txt`: each card's one-line reason to go, what people love and the catch
- `scripts/seed-comments.txt`, `scripts/seed-ratings.json`: what each source says, one line each in our own words (not quotes), and the overall ratings printed on the pages. Shown by the Reviews button
- `src/lib/picks.ts`: the three suggestions on the first screen, by time of day
- `src/lib/near.ts`: "Near me". The browser asks permission; the location stays in the page's memory and is never saved or received by us
- `src/lib/fresh.ts`: open pages re-read `places.json` every 30 minutes and update themselves. Something still has to publish newer data
- `src/lib/towers.ts`: the 3D buildings that fill with light
- `scripts/fetch-buildings.mjs`: real building outlines and heights (NYC Open Data), saved to `data/buildings.json`
- `src/styles/tokens.css`: colors, type and surfaces
- `scripts/seed-places.txt`: the 100 picks, one per line. Edit, then run `npm run data:seed`
- `scripts/seed-summaries.json`: the 100 summaries with the pages they came from
- `scripts/seed-hours.txt`: hours that OpenStreetMap lacks or has wrong, with the page each came from

`npm test` checks search, `npm run data:validate` checks the data, and `npm run data:baseline` refreshes OpenStreetMap.

Map data © OpenStreetMap contributors. Tiles by OpenFreeMap with the OpenMapTiles schema. Borough outline from NYC Open Data.
