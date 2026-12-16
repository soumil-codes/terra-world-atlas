# Terra — Interactive World Atlas

A clean, responsive interactive world map and country explorer built with **React**, **TypeScript**, **D3**, and **TopoJSON**.

**Live Demo:** [https://soumil-codes.github.io/terra-world-atlas/](https://soumil-codes.github.io/terra-world-atlas/)

## Features

- **Interactive Vector World Map**: Natural Earth projection (`d3.geoNaturalEarth1`) powered by `world-atlas` (`countries-50m.json`), with smooth pan, zoom, hover tooltips, animated focus framing, and pulsing location markers.
- **Instant Country Search**: Autocomplete across country names, native/official names, capitals, ISO codes (`cca2`/`cca3`), and common aliases (`USA`, `UK`, `UAE`, etc.), with keyboard navigation (`/`, `↑`, `↓`, `Enter`, `Esc`).
- **Region Filtering & Discovery**: Filter search results by continent/region (`Africa`, `Americas`, `Asia`, `Europe`, `Oceania`) or jump to a random country with the **Discover** button.
- **Rich Country Info Card**: Displays SVG flags (`flag-icons`), region/subregion, live local time with UTC offset, optional concise Wikipedia overview, capital, population (World Bank 2025 snapshot), area and population density, currency, languages, dialing code, TLD, coordinates, and clickable bordering country pills.
- **Advanced Mode — Country Internal Maps (Double-Tap Drill-Down)**: When a country is already in focus, double-tap it on the map (or click **Explore internal regions**) to zoom into a dedicated internal map of its states, provinces, prefectures, or departments (239 countries/territories via Natural Earth Admin-1 TopoJSON).
- **Per-Region Facts & Highlights**: Click any part inside a country to view curated **Interesting Fact** highlights, live Wikidata regional stats (capital/seat, population, area & density), and Wikipedia overviews.
- **Multi-Country Comparison Mode**: Compare 2 countries by default (or up to 5) side-by-side in a stretchable drawer (`360px`–`920px`) with distinct color highlights, geodesic great-circle arcs on the map, relative population/area bars, time zone differences, and distances.
- **Explore Challenges (3 Modes)**: Test geography knowledge with **Map Finder** (click countries directly on the map with distance & bearing hints), **Flag Sprint**, and **Capital Match**, complete with region filters and persistent best streaks.
- **Global Insights & Expanded About**: Full-screen editorial pages with KPI summaries, continental shares, world record holders, an interactive sortable leaderboard (`+ Compare` / `Atlas`), and creator contact details via the horizontal top navbar.
- **Splash Intro & Persistent Map Architecture**: Animated Terra loading screen on entry, light/dark themes, and `HashRouter` routing sharing one persistent `<WorldMap />` across Atlas, Compare, and Challenges.

## Tech Stack

- **UI & Build**: React 19, TypeScript, Vite, Lucide Icons
- **Mapping**: `d3`, `topojson-client`, `world-atlas`
- **Country Data & Flags**: Curated `src/data/countries.json` (built from `world-countries`, `countries-and-timezones`, `country-json`, and World Bank population data) + `flag-icons`

## Getting Started

```bash
# Install dependencies
npm install

# Start local development server
npm run dev

# Type-check and build for production
npm run build

# Preview production build locally
npm run preview
```

## Project Structure

```text
├── .github/workflows/deploy.yml   # GitHub Pages CI/CD workflow
├── public/
│   ├── favicon.svg                # App icon
│   └── maps/admin1/*.topo.json    # Per-country Admin-1 subdivision TopoJSON maps
├── src/
│   ├── components/
│   │   ├── ChallengePanel.tsx     # 3 interactive geography challenge modes
│   │   ├── ComparePanel.tsx       # Stretchable multi-country (2–5) comparison drawer
│   │   ├── CountryDetailMap.tsx   # Tailored per-country internal regional map
│   │   ├── CountryPanel.tsx       # Country details drawer / mobile sheet
│   │   ├── MapLayout.tsx          # Shared persistent <WorldMap /> layout route
│   │   ├── RegionPanel.tsx        # Region directory & per-region facts drawer
│   │   ├── SearchBar.tsx          # Search input, region tabs, keyboard nav
│   │   ├── SplashScreen.tsx       # First-entry Terra loading splash screen
│   │   ├── TerraLogo.tsx          # Original Terra SVG brand mark
│   │   ├── TopNav.tsx             # Horizontal top navbar & theme toggle
│   │   └── WorldMap.tsx           # D3 SVG map, zoom/pan, compare arcs & challenges
│   ├── context/
│   │   └── AtlasContext.tsx       # Shared global state & localStorage persistence
│   ├── data/
│   │   ├── admin1Index.json       # Country Admin-1 subdivision counts
│   │   ├── authorProfile.ts       # Creator info & contact configuration
│   │   ├── countries.json         # Bundled dataset for 250 countries/territories
│   │   └── curatedRegionFacts.json# Curated regional highlights
│   ├── pages/
│   │   ├── AboutPage.tsx          # Full-screen expanded About & Contact page
│   │   ├── AtlasRoute.tsx         # Atlas route wrapper (search + panels)
│   │   ├── ChallengesRoute.tsx    # Challenges route wrapper
│   │   ├── CompareRoute.tsx       # Compare route wrapper
│   │   └── InsightsPage.tsx       # Full-screen Global Insights dashboard
│   ├── styles/atlas.css           # Light & dark themes and layout styles
│   ├── types/country.ts           # TypeScript interfaces
│   ├── utils/
│   │   ├── countryUtils.ts        # Search ranking, formatting & timezone helpers
│   │   ├── geoMath.ts             # Great-circle distance, bearing & time diffs
│   │   ├── regionFacts.ts         # Admin-1 loader + Wikidata/Wikipedia insights
│   │   └── worldGeo.ts            # Module-cached world TopoJSON decoder
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
└── vite.config.ts
```

## Deployment

Pushes to `main` automatically build and deploy `dist/` to GitHub Pages via `.github/workflows/deploy.yml`.
