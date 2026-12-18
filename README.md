# Stylette Family Salon website (full stack)

Website for **Stylette Family Salon**, Shop 5, Ground Floor, Chandra Square, near Reliance Smart, Dubey Colony, Mowa, Raipur 492014.

- **Public site**: home, all services, 5 service pages (one per main keyword), offers, booking, contact. Pages are rendered on the server, so Google sees the full content.
- **Booking**: name, mobile, service, day and preferred time. The customer gets a booking number at once and a button that opens WhatsApp with the booking details ready to send to the salon. Works without JavaScript too.
- **Admin panel** at `/admin` (password protected): bookings (status, notes, WhatsApp update button, CSV export), service and price cards (add, edit, hide, feature, photo upload), offers (with end dates), and salon settings including the WhatsApp message templates.
- **WhatsApp**: free click-to-chat (`wa.me`) links by default. Optional WhatsApp Business Cloud API for automatic messages (see below).
- **SEO**: unique titles and descriptions, one H1 per page, canonical links, Open Graph, `HairSalon` schema with address and service catalogue, `FAQPage` and `BreadcrumbList` schema, `sitemap.xml`, `robots.txt`, fast pages (home is about 10 KB gzipped HTML, no frameworks).

Stack: Node.js 20+, Fastify, plain HTML/CSS/JS. Data is stored in `data/db.json` (atomic writes). No database server is needed.

## Run it

```bash
npm install
cp .env.example .env        # then fill ADMIN_PASSWORD (or ADMIN_PASSWORD_HASH) and SESSION_SECRET
npm start                   # http://localhost:3000, admin at http://localhost:3000/admin
npm test                    # server + browser-script tests
```

Make a password hash instead of keeping the plain password in `.env`:

```bash
npm run hash-password -- "a-long-password-here"
```

## Deploy

Any host that runs Node and keeps a disk:

- **VPS (Hostinger, DigitalOcean, AWS Lightsail)**: `npm ci --omit=dev`, run with `pm2 start server.js --name stylette`, put Nginx in front with HTTPS (Let's Encrypt) and gzip on.
- **Render / Railway**: start command `npm start`; add a persistent disk mounted at `/app/data` (or set `DATA_DIR`), and set the env vars from `.env.example`.

Set `NODE_ENV=production`, `SITE_URL=https://the-real-domain`, `SHOW_PLACEHOLDERS=0` at launch. Back up `data/` (bookings and uploaded photos).

After launch: submit `https://the-real-domain/sitemap.xml` in Google Search Console, and add the website link to the salon's Google Business Profile.

### Vercel (demo / preview only)

The repo ships `vercel.json` and `api/index.js`, which run the Fastify app as a Vercel serverless function. Import the repo in Vercel and it deploys with no build step. Set the env vars from `.env.example` (at least `ADMIN_PASSWORD`, `SESSION_SECRET`, `SITE_URL=https://<your>.vercel.app`, `NODE_ENV=production`).

**Caveat:** Vercel has no persistent disk — the app writes bookings, admin edits and uploaded photos under `DATA_DIR`, which defaults to the OS temp dir on Vercel and is wiped on every cold start and not shared between instances. So on Vercel this data does **not** persist; it is fine for a live preview but not for a salon that needs to keep bookings. For production use Render, Railway or a VPS with a persistent disk (above).

## WhatsApp booking updates

1. **Free (default)**: after booking, the customer taps "Send on WhatsApp" and the details go to the salon number set in Admin > Settings. In the admin, every booking has a "WhatsApp update" button, and changing a status shows "Send update on WhatsApp", which opens WhatsApp with the right message for that customer.
2. **Automatic (optional, paid by Meta per conversation)**: create a WhatsApp Business Cloud API app in Meta Business, then set `WA_CLOUD_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_NOTIFY_TO` (salon number), and approved template names `WA_TEMPLATE_NEW_BOOKING` and `WA_TEMPLATE_STATUS` (each with one `{{1}}` body variable). Set `WA_AUTO_CUSTOMER=1` to message customers automatically on status changes. Results are saved in each booking's history.

## Content sources and what the salon must confirm

| Item | Source | Status |
|---|---|---|
| Name, address, phone 062325 13631 | Salon's Google listing (from Yaman's lead sheet) | Confirm. A Justdial listing shows a Pandri address. |
| Rating 4.8, 648 reviews | Yaman's lead sheet (Google) | Re-check before launch, update in Admin > Settings |
| Service list | Earlier preview | Salon to confirm which services it offers |
| Prices, durations | Not known | Empty, shows "Ask for price" until set in admin |
| Timings | Not known | Empty, set in Admin > Settings |
| Salon WhatsApp number | Not known | Empty; customers pick the chat until it is set |
| Offers | Samples only | Marked "Sample", replace or switch off in admin |
| Photos | Free Unsplash stock (credited in the footer) | Replace with the salon's own photos via admin upload |
| Reviews | None invented | Site links to Google reviews |
| Instagram / Facebook | Not known | Add in settings; added to schema `sameAs` |

Schema has no `aggregateRating` on purpose (Google does not show self-served review stars for local businesses, and the numbers are not verified).

## Static preview

`npm run export` builds `dist/`, a static copy where booking and the admin panel work in demo mode (data stays in the visitor's browser; demo admin password `demo1234`). The claude.ai preview host blocks remote photos, so the preview shows drawn placeholders where the real site shows photos.

## Files

- `server.js`: routes, API, security headers, rate limits
- `src/views.js`: page templates and SEO tags; `src/shared.js`: booking rules and card templates shared by server and browser
- `src/seed.js`: starting content; `src/db.js`: JSON store; `src/auth.js`: admin login; `src/whatsapp.js`: optional Cloud API
- `public/assets/`: `style.css`, `app.js` (animations, carousel, booking), `admin.js` and `admin.css`
- `scripts/export.js`: static preview; `test/`: tests
