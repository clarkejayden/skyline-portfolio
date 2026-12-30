# The Ninety Labs

One-page portfolio for Kian Lakhani and Jayden Clarke.

## Run

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Deploy

The site is static. On Vercel, import the repo and leave the defaults: Vite builds to `dist`. No extra configuration is required.

## Where to change things

| What | Where |
|---|---|
| Copy and links | `src/content.ts` and the matching text in `index.html` |
| Placeholders | `placeholders` in `src/content.ts` (`[LINK TO THE GAME]`, `[LINK WHEN THE REPO IS PUBLIC]`) |
| Portraits | `src/data/kian.json`, `src/data/jayden.json` |
| Night skyline | `src/city.ts` |
| Guestbook notes | `src/guestbook.ts` |
| Night HDRI | `public/hdri/night_1k.hdr` |
| Statue of Liberty | `public/models/liberty.glb` |
| Demo clips and posters | `public/media/` |
| Colours and layout | `src/style.css` |
| Social image and favicon | `public/og.png`, `public/favicon.svg` |

## Credits

"Statue of Liberty" by [jerryfisher](https://sketchfab.com/3d-models/statue-of-liberty-bronze-model-5b9aa58d51624f01b9009b52379bf18a), licensed under [CC Attribution 4.0](https://creativecommons.org/licenses/by/4.0/), modified.
