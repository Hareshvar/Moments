# Moment app

Expo SDK 58 · Expo Router · NativeWind 4 · Supabase. The plan is in `../Implementation.md` and the design is in `../Architecture.md`.

## Run

```bash
npm install
cp .env.example .env     # fill in the Supabase values
npx expo start           # scan the QR code with Expo Go on the iPhone; press w for web
```

The UI kit gallery is at `/dev/kit` (button on the home screen in development).

## Checks

```bash
npm run lint
npm run typecheck
```

Access rules (Edge_Case SEC-01 and the CONN cases). Runs as made-up users in one transaction that is rolled back, so it leaves nothing behind. Run it after every migration:

```bash
npx supabase db query --remote --yes -f supabase/tests/access.sql
```

Widget feed selection and privacy (Implementation 5.2):

```bash
npm run test:feed
```

Send speed after a week of use, median camera-open to saved (Implementation 6.2, target under 8 s):

```bash
npx supabase db query --remote -f supabase/queries/send-speed.sql
```

## Widget and icons

```bash
npm run widget:build                 # after editing widget/moment-widget.js
npx supabase functions deploy widget-feed --no-verify-jwt --use-api
python scripts/make-icons.py         # redraws the app and web icons (needs Pillow)
```

Setup steps for the widget are in `docs/widget-setup.md`.

## Layout

| Path | Holds |
| --- | --- |
| `src/app/` | Routes (Expo Router). `dev/kit.tsx` is the dev-only UI kit gallery |
| `src/components/ui/` | UI kit rebuilt from the Stitch components |
| `src/theme/tokens.ts` | Stitch tokens as constants, for code that can't use classes |
| `src/lib/supabase.ts` | Supabase client |
| `tailwind.config.js` | Copied from the Stitch `tailwind-config` block |
| `supabase/` | CLI config, migrations, Edge Functions |
| `vercel.json` | Web build and SPA rewrites |

## Web deploy (Vercel)

Import the repo in Vercel with **Root Directory** `moment`. `vercel.json` sets the build (`npx expo export --platform web`), the output (`dist`) and the rewrite of every path to `index.html`. Add the variables from `.env.example` under Project → Settings → Environment Variables, then set `EXPO_PUBLIC_APP_URL` to the Vercel address and redeploy.
