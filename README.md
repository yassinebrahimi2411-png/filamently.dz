# Filamently website (static, Vercel-ready)

No build step and no dependencies.

## Deploy
**Dashboard:** push this folder to GitHub → vercel.com → Add New Project → import → Framework Preset: *Other*, leave Build Command and Output Directory empty → Deploy.
**CLI:** `npm i -g vercel` then `vercel --prod` inside this folder.

## Before going live
- `app.js`: replace `hello@filamently.com` with your real email (contact form).
- `index.html`: set `og:image` to the full URL (https://YOUR-DOMAIN/assets/og.png) for link previews.
- Replace placeholder text (pricing / market) if needed.

## Local test
`python3 -m http.server 8000` (or just open index.html).
