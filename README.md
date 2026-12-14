<div align="center">

# Manhattan Bytes

**Type what you're craving and Manhattan lights up with where to eat.**

A 3D night map of 1,000 restaurants, bars, bakeries and slice shops. Free, open source, no account.

[![Check](https://github.com/MozartofCode/Manhattan-Bytes/actions/workflows/check.yml/badge.svg)](https://github.com/MozartofCode/Manhattan-Bytes/actions/workflows/check.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-7c5cff)](LICENSE)
[![Data: ODbL](https://img.shields.io/badge/data-ODbL-35d6c6)](data/LICENSE.md)

<img src="docs/demo.gif" width="720" alt="Dragging the clock from morning to dinner time, searching for pasta in the West Village, and opening a restaurant's card" />

</div>

## What it does

- **Search like you talk.** "Cheap late-night ramen", "date night West Village", "brunch on the Upper West Side".
- **Buildings fill up.** The fuller and redder a building, the busier the place is likely to be at that hour.
- **Drag the clock.** See the city at breakfast, at dinner or at 2 am, with the sky to match. The map knows what's open when.
- **One calm card per place.** When it gets busy, what to order, and somewhere nearby if it's packed.
- **Near me.** What's open and not packed within a short walk. Your location never leaves your browser.

> [!IMPORTANT]
> **Crowd levels are estimates, not live counts.** They are simulated from the kind of place, the day and the hour. Hours and menus change too, so check with the restaurant before you go.

## A look around

| Search | A place |
|---|---|
| ![Search results for ramen, numbered on the map](docs/search.jpg) | ![A restaurant's card beside its building](docs/card.jpg) |

| The city at 1 pm |
|---|
| ![The West Village in daylight colors at lunch time](docs/day.jpg) |

| On a phone | A card | Near me |
|---|---|---|
| ![The whole island on a phone](docs/phone-home.jpg) | ![A restaurant card on a phone](docs/phone-card.jpg) | ![Places within a short walk](docs/phone-near.jpg) |

## Run it

You need [Node](https://nodejs.org) 22.18 or newer. No keys, no accounts, no server.

```bash
git clone https://github.com/MozartofCode/Manhattan-Bytes.git
cd Manhattan-Bytes
npm install
npm run dev
```

Then open http://localhost:5173.

## Put it online

`npm run build` writes a plain static site to `dist`, with a page for every restaurant. Any static host works.

On Vercel, import the repository and press Deploy: [`vercel.json`](vercel.json) already has the settings and security headers. On another host, set `SITE_URL=https://your-domain` when you build, so link previews and the sitemap use the right address, and copy the headers from `vercel.json`.

Before each release, run `npm run data:links`. It opens every restaurant's website and flags the ones that died or were taken over. It happens more than you'd think.

## Where the facts come from

| | |
|---|---|
| Names, addresses, positions | New York City's restaurant records and OpenStreetMap |
| Opening hours, for 717 places | The restaurant's own site, or OpenStreetMap. The rest say "No hours yet" |
| Dishes and tips | The restaurant's own site. Where a top-100 place has no menu we could read, the dish is our own pick |
| The choice of places, price signs, one-line descriptions | Our own |
| How busy a place is | Simulated, see [`crowd.ts`](src/lib/crowd.ts). A real feed can replace one function |

**No reviews or scores, on purpose.** `npm run data:validate` fails if a review or listing site gets in.

## Privacy

No accounts, cookies, ads or tracking. Search runs in the browser, and the two one-tap questions on a card are saved only on the visitor's own device. The site's [about page](about/index.html) has the full privacy notice and terms.

## How it's built

React 19, TypeScript, Vite, Tailwind CSS and MapLibre GL. The glowing buildings are a small custom WebGL layer. There is no backend.

<details>
<summary><strong>Where things are</strong></summary>

| | |
|---|---|
| `src/lib/search.ts`, `synonyms.ts`, `neighborhoods.ts` | How a search is understood |
| `src/lib/crowd.ts` | How busy each place is (simulated) |
| `src/lib/hours.ts` | What's open at a given moment |
| `src/lib/towers.ts` | The 3D buildings that fill with light |
| `src/lib/sky.ts` | Colors for each hour, from New York's real sunrise and sunset |
| `src/lib/picks.ts`, `near.ts` | Suggestions for right now, and Near me |
| `src/lib/reports.ts` | The one-tap answers, kept on the visitor's device. In development, add `?example` to see made-up ones |
| `src/components/` | The card, the list, the clock, the phone panel |
| `about/` | Privacy, terms and credits |
| `data/curated.json` | The 1,000 places. Built by `npm run data:seed`, never edited by hand |
| `scripts/seed-*` and `scripts/more/` | What the places are built from: the first 100, and the other 900 |
| `scripts/agent/` | A research assistant that checks cards against restaurants' own sites, [with proof for every change](scripts/agent/README.md) |

</details>

<details>
<summary><strong>Commands</strong></summary>

| | |
|---|---|
| `npm run dev` | Start it on your computer |
| `npm run build`, `npm run preview` | Build the real site, and try it with its security headers |
| `npm test` | Check search, hours, crowds and data |
| `npm run data:seed` | Rebuild the places after an edit |
| `npm run data:validate` | Check every place against the rules |
| `npm run data:links` | Find dead or hijacked restaurant links |
| `npm run data:baseline`, `data:contacts`, `data:buildings` | Refresh from OpenStreetMap and NYC Open Data |

</details>

## Help out

Wrong hours? A place that closed? Run one of these restaurants? [Open an issue](https://github.com/MozartofCode/Manhattan-Bytes/issues/new/choose), no code needed. [CONTRIBUTING.md](CONTRIBUTING.md) has the rest.

## License and credits

The code is [MIT](LICENSE). The restaurant data is under the [Open Database License](data/LICENSE.md), because parts of it come from OpenStreetMap.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Tiles by [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://openmaptiles.org). Restaurant records, building shapes and the borough outline from [NYC Open Data](https://opendata.cityofnewyork.us).

An independent project, not affiliated with the restaurants shown or the City of New York. Names and trademarks belong to their owners. Provided as is, with no warranty.
