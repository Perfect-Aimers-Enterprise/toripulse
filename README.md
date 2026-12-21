# ToriPulse — Stories That Move People

A centrally managed Nigerian digital media platform: editorial CMS, reader accounts, comments, newsletter,
direct advertising sales with Paystack payments and revenue splits, SEO and analytics.

Built with **Next.js (App Router) · TypeScript · Tailwind CSS · PostgreSQL + Prisma · Cloudinary · Nodemailer · Paystack**.

> **Status.** The code has been type-checked and its security-critical logic is covered by automated tests
> (`npm test`), but the full application has **not yet been run end to end** against a live database, Cloudinary,
> SMTP and Paystack. Work through the [first-run checklist](#first-run-checklist) in a staging/test-mode
> environment before going live.

---

## 1. What's in the box

| Area | Highlights |
|---|---|
| **Public site** | Homepage (lead story, trending, most read, editor's picks, per-category sections, featured authors), article pages (`/news/slug`), category (`/category/…`), topic (`/tag/…`) and author (`/author/…`) pages with paginated archives, search, company/legal pages, contact form. Public pages are cached (see §8) |
| **Editorial** | Rich-text editor (headings, lists, quotes, tables, YouTube, images with captions), drafts → review → publish, scheduling, revision history + restore, preview, SEO fields, related stories, share links |
| **Images** | Cloudinary, auto-compressed to **≤ 1 MB** (WebP, ≤ 2000 px), responsive delivery; images are deleted from Cloudinary when their article is deleted |
| **Readers** | Registration with email verification, password reset, profile, newsletter toggle, notification centre, liked stories, preferences, self-service account deletion |
| **Interaction** | Comments (anonymous = "Anonymous", moderated), replies, reports, likes, spam filtering, rate limits |
| **Newsletter** | Double opt-in, welcome email, topic preferences, one-click unsubscribe, campaigns (send/schedule/test), delivery reports, CSV export, popup |
| **Advertising** | 9 placements, AdSense fallback (consent-gated), direct booking with automatic pricing, overlap prevention, Paystack payment, admin approval, campaign management |
| **Payments** | Paystack with server-side verification, verified webhooks, idempotency, Owner-controlled multi-subaccount revenue split, automatic refunds |
| **Admin** | Role/permission system, staff & CEO management, authors & editorial bylines, articles, categories, tags, comments, readers, newsletter, notifications, advertising, slots, payments, revenue, analytics, company settings, audit log |
| **SEO** | Metadata, canonical URLs, Open Graph/Twitter cards, `NewsArticle`/`Organization`/breadcrumb JSON-LD, XML + Google News sitemaps, `robots.txt` |
| **Analytics** | First-party cookieless analytics, charts, CSV export, optional GA4 + Search Console panels |

**Publishing is centralised.** There is no public author registration or article submission. Only staff created by the
Owner, acting through the admin dashboard, can write or publish, and every action is permission-checked on the server.

## 2. Requirements

- Node.js 22+
- PostgreSQL 14+ (any host: Neon, Supabase, Railway, RDS, …)
- Accounts: [Cloudinary](https://cloudinary.com), an SMTP provider (Brevo, Mailgun, SES, Zoho, …), [Paystack](https://paystack.com)
- Optional: Google Analytics 4, Search Console, AdSense

## 3. Install

```bash
npm install
cp .env.example .env      # then fill in every value (see §4)
```

## 4. Environment variables

`.env.example` documents every variable. Required to run: `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXT_PUBLIC_APP_URL`.
Each integration needs its own group:

| Group | Variables |
|---|---|
| Core | `DATABASE_URL`, `NEXTAUTH_SECRET` (≥ 32 chars: `openssl rand -base64 48`), `NEXT_PUBLIC_APP_URL` (no trailing slash; must be the real public URL in production) |
| Images | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` |
| Payments | `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_ENVIRONMENT` (`test`/`live`, informational), `PAYSTACK_WEBHOOK_SECRET` (optional, see §9) |
| Scheduled jobs | `CRON_SECRET` (any long random string) |
| Google | `GOOGLE_ANALYTICS_ID` (`G-…`), `GOOGLE_SITE_VERIFICATION`, `GOOGLE_ADSENSE_PUBLISHER_ID` (`pub-…`) |
| Google reports (optional) | `GA4_PROPERTY_ID`, `GOOGLE_SEARCH_CONSOLE_SITE`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` |
| First-time setup only | `OWNER_EMAIL`, `OWNER_FULL_NAME`, `OWNER_PASSWORD` |

**Secrets never use the `NEXT_PUBLIC_` prefix** and are only read in server code. In development, missing SMTP
settings just log emails to the console; in production they're an error.

## 5. Database

Migrations are not committed yet: create the first one on your machine:

```bash
npx prisma migrate dev --name init   # creates prisma/migrations and applies it
npm run db:seed                      # roles, permissions, 11 categories, 9 ad slots
```

For production use `npm run db:deploy` (`prisma migrate deploy`). The seed is safe to re-run: it never overwrites
role permissions you've edited. It creates **no** demo articles and **no** fake statistics. Ad slot prices are
placeholders; set real prices in **Admin → Advertising slots**.

Prisma 7 reads the connection string from `prisma.config.ts` (`DATABASE_URL`). If your host offers a pooled and a
direct connection, use the direct one for migrations and the pooled one at runtime.

## 6. Create the Owner (no public admin signup exists)

```bash
OWNER_EMAIL=you@example.com OWNER_FULL_NAME="Your Name" OWNER_PASSWORD='Str0ng-Passw0rd!' npm run setup:owner
```

The script refuses to run if an Owner already exists. Remove `OWNER_PASSWORD` from your environment afterwards.
Sign in at `/login` → **Admin**. The Owner can then:

1. **Company settings**: official email, phone, address, social links (shown on Contact/footer; contact-form mail is forwarded to the email).
2. **Staff**: invite staff by email (they set their own password), assign roles, suspend/remove; **appoint the CEO** (Owner only).
3. **Roles & permissions**: edit predefined roles or create custom ones. You can only grant permissions you hold; `payments.configure` and `ceo.appoint` can never be given to any role.

Predefined roles: Owner, CEO, Managing Editor, Content Editor, Advertising Manager, Finance Manager, Moderator.
Registered readers have no admin access.

## 7. Develop

```bash
npm run dev          # http://localhost:3000
npm run typecheck
npm test             # unit tests (sanitiser/XSS, payments, signatures, comments, images, analytics, dates)
npm run build        # prisma generate && next build
```

## 8. Deploy (Vercel or any Node host)

1. Create the PostgreSQL database; run migrations: `npm run db:deploy` (locally against the production URL, or as a build step: `npm run db:deploy && npm run build`).
2. Set all environment variables in the host's dashboard. Set `NEXT_PUBLIC_APP_URL` to the final HTTPS domain.
3. Deploy. Run `npm run db:seed` and `npm run setup:owner` once against the production database.
4. Add the domain to Google Search Console and submit the sitemaps (see `docs/GOOGLE-SETUP.md`).
5. Configure Paystack (§9), Cloudinary, SMTP and the scheduled jobs (below).

**Image uploads and request limits.** Browsers compress images before upload, because serverless hosts cap request bodies at a few MB (about 4.5 MB on Vercel). The server then re-compresses to ≤ 1 MB. GIFs over 4 MB are refused.

### Page caching

The homepage, articles, category/tag/author pages and company pages are **statically cached** (Next.js ISR) and
served from the CDN. They refresh at most every 60 seconds (company pages hourly) and **immediately** when staff
publish, edit, delete, or change categories, tags, authors, company details, newsletter popup or ads.

- Everything personal loads in the browser after the page (sign-in state, unread badge, whether *you* liked a story) from `/api/me`, which is never cached. Comment forms, likes and the header therefore pop in a moment after the page appears.
- Not cached: search, contact, booking, account, admin and all APIs.
- A scheduled article appears within about a minute of its time; a new comment or approved ad appears at once (the page is refreshed by the action) or within 60 seconds.
- The homepage is built during `next build`. If the database is unreachable at build time it falls back to an empty page and fills in within a minute at runtime; nothing fails. Runtime errors are never hidden.
- Don't enable Next.js `cacheComponents` without reworking the pages; this setup relies on classic ISR.

### Scheduled jobs (all run once a day)

`vercel.json` defines four daily jobs (times are UTC; Lagos is UTC+1). Each endpoint needs `Authorization: Bearer $CRON_SECRET`, which Vercel adds automatically when `CRON_SECRET` is set.

| Job | Time (UTC) | What it does |
|---|---|---|
| `/api/cron/sync-ads` | 00:00 | Marks campaigns active/expired, releases abandoned unpaid bookings |
| `/api/cron/cleanup-media` | 03:00 | Deletes orphaned Cloudinary uploads, purges analytics older than ~13 months and old rate-limit rows |
| `/api/cron/publish-scheduled` | 05:00 | Tidies status of scheduled articles; sends any missed new-story notifications |
| `/api/cron/send-newsletters` | 06:00 | Sends scheduled newsletters and finishes interrupted sends |

Because jobs run daily, the design doesn't depend on them for anything time-critical:

- **Scheduled articles** go live at their exact time (visibility is time-based).
- **Ads** are shown by date, so they start and stop at midnight (Lagos) regardless of the job.
- **New-story notifications** are sent when an article is published, or on the first page view after it goes live.
- **Newsletters:** "Send now" starts immediately; for very large lists use **Continue sending** on the Newsletter page. **Scheduled** newsletters are sent by the daily job, so they go out at the next run after the chosen time, not the exact minute. If you need more precision, point any external scheduler (cron-job.org, GitHub Actions) at the endpoints with the Bearer header.

## 9. Paystack

1. Dashboard → Settings → API Keys: copy the **test** secret/public keys into `.env`. Use test mode until the full flow works.
2. **Webhook:** Settings → API Keys & Webhooks → set the live/test webhook URL to `https://YOUR-DOMAIN/api/webhooks/paystack`. The app handles `charge.success`. Webhooks are verified (HMAC-SHA512 of the raw body with your secret key) **and** every payment is re-verified through Paystack's Verify API before a booking is marked paid; nothing the browser or webhook says is trusted on its own. `PAYSTACK_WEBHOOK_SECRET` is only for Paystack's newer timestamped signature header and may be left empty.
3. **Revenue split (optional):** create one Paystack *subaccount* per stakeholder in the dashboard. In **Admin → Payments → Revenue split** (Owner only), add each `ACCT_…` code with a **whole-number** percentage (Paystack doesn't accept decimals). Active shares must total exactly 100. Press **Apply** to create the saved Paystack split; new payments use it. Fees are shared proportionally between subaccounts. If you add none, all money settles to your main Paystack account. Test the split in test mode first.
4. **Refunds:** open a paid booking → **Refund via Paystack** (permission `payments.refund`: Owner, CEO and Finance Manager). This is a **full** refund; for partial refunds use the Paystack dashboard. The ad is taken down immediately and the advertiser is emailed. Paystack completes refunds **asynchronously** (pending → processed or failed, usually a few business days). ToriPulse learns the outcome by asking Paystack's API whenever a `refund.*` webhook arrives (enable the refund events for your webhook URL), plus the daily job and a **Check status now** button; it does not rely on the webhook's payload. A refund reference derived from the payment reference means a retry can never refund twice. If a refund fails, Paystack credits the amount back to your balance and the team is notified to retry. Refunds are debited from your Paystack balance; **how a refund on a split payment is shared between subaccounts is governed by Paystack, so test it in test mode and confirm with Paystack before relying on it.** If you already seeded an older database, tick `payments.refund` on the relevant roles in **Admin → Roles & permissions**. *Mark refunded* remains for refunds made outside the system.
5. Test cards and flows: <https://paystack.com/docs/payments/test-payments/>. Go live by switching keys and the webhook URL.

## 10. Cloudinary / SMTP

- **Cloudinary:** create a product environment, copy cloud name/key/secret. Images upload to `toripulse/articles` and `toripulse/ads`.
- **SMTP:** use a transactional provider and set up **SPF, DKIM and DMARC** for your sending domain. Without them, verification and newsletter emails will land in spam. `SMTP_FROM_EMAIL` must be an address on that domain.

## 11. Google AdSense, Analytics, Search Console

See **`docs/GOOGLE-SETUP.md`**. In short: AdSense approval is decided by Google and is never guaranteed; the site includes the pages Google expects (About, Contact, Privacy, Cookie, Editorial policy) and a consent banner that keeps Google scripts off until visitors opt in. Turn AdSense on per placement in **Admin → Advertising slots**.

## 12. Project layout

```
prisma/               schema.prisma, seed.ts
scripts/create-owner.ts
src/app/(site)/       public pages        src/app/admin/   admin dashboard
src/app/account/      reader area         src/app/api/     webhooks, cron, uploads, tracking
src/lib/              server logic: auth, content, ads, payments, newsletter, analytics…
src/components/       UI (site, editor, admin, ads, comments, consent)
tests/                node:test suites
docs/                 setup guides
```

Server actions live next to the feature (`*-actions.ts`) and each begins with a permission check
(`requirePermission`). The permission catalogue is `src/lib/permissions.ts`.

## 12a. Brand & logo

Your logo lives in `public/brand/toripulse-primary.svg` (unchanged). `node scripts/build-brand-assets.mjs` derives everything else from its original paths (nothing is redrawn): the horizontal lockup used in the header, a reversed version for dark backgrounds (footer, admin), the favicon (`src/app/icon.svg`, which lightens itself on dark browser tabs), app icons, the default social-share image (`og-default.png`, used whenever a page has no image of its own) and the PNG used in emails (email clients can't show SVG). Re-run the script if you replace the logo. The reversed version is derived automatically; if you have a designer-made reversed logo, drop it over `toripulse-horizontal-light.svg`.

Colours come from the logo: dark green `#075B2A`, green `#18A83A`, lime `#75E637`, near-black `#101810`. The logo's own green is only 3.1:1 against white, below the 4.5:1 accessibility minimum for text and buttons, so interactive elements use a darker shade of the same hue (`#138628`, 4.7:1). The logo's exact greens are used for decoration and on dark backgrounds. Tokens are in `src/app/globals.css`.

## 13. Security summary

Passwords hashed with bcrypt (cost 12); sessions are signed, HTTP-only, `SameSite=Lax` cookies re-checked against the
database on every request (so suspensions/permission changes apply immediately, and a password change signs out other
devices); login lockout and rate limiting; email-enumeration-safe forms; single-use hashed tokens; article HTML sanitised
with an allow-list on the server; comments stored as plain text and rendered escaped; image uploads validated by content,
size-limited and recompressed; CSRF mitigated by `SameSite` cookies, Next.js server-action origin checks and explicit
origin checks on public POST endpoints; security headers; payments verified server-side with idempotency; CSV exports
neutralise spreadsheet formulas; audit log for administrative actions. Secrets are never stored in the database.

## 14. First-run checklist

Run this in test mode before launch:

- [ ] Register a reader, verify the email, sign in, reset the password.
- [ ] Create the Owner; invite a Content Editor; confirm they can draft but not publish.
- [ ] Publish an article with images; check it on the homepage, category page, sitemap and `news-sitemap.xml`.
- [ ] Schedule an article two minutes ahead; confirm it appears on time without a cron run.
- [ ] Delete an article; confirm its images disappear from Cloudinary.
- [ ] Post an anonymous comment; approve it in **Comments**; report one; like an article.
- [ ] Subscribe via the footer, confirm the email, send a test newsletter, unsubscribe.
- [ ] Book an ad slot in test mode, pay with a Paystack test card; confirm the booking appears as *awaiting approval*, the receipt email arrives, then approve it and see the banner on the site.
- [ ] Try booking overlapping dates and confirm it's refused.
- [ ] Resend the same webhook (Paystack dashboard) and confirm nothing is processed twice.
- [ ] Open the site on a phone; accept/reject cookies; confirm Google scripts load only after consent.

## 15. Known limitations / not done

- **Migrations** are not committed (see §5). **`next build` has not been run**; expect to fix small issues on first build.
- **Partial refunds** are done in the Paystack dashboard. Refund behaviour on split payments is untested (see §9).
- Legal pages are **templates**: have a Nigerian lawyer review them (Privacy, Terms, Cookie policy) before launch.
- The consent banner is not a Google-certified CMP. If you serve visitors in the EEA/UK and use AdSense, add a certified CMP.
- GA4 / Search Console panels use a service-account integration written from Google's documentation and not yet tested against a live account.
- Paystack's newer timestamped webhook header is implemented from documentation and tests only; standard verification plus API re-verification is what protects you.
- Analytics are first-party and cookieless: "visitors" are daily visitors added up (people can't be tracked across days by design). Ad impressions/clicks are bot-filtered but not fraud-proof.
- Ads use one image per slot (scaled on mobile), and there are no per-impression billing or A/B features.
- Comment threads are one level deep. Email open/click tracking is intentionally absent.
- Tag pages with fewer than 3 stories are marked `noindex` and left out of the sitemap (thin-content protection). Staff author pages are opt-in.
- Cached pages can be up to 60 seconds behind for changes made outside the admin (for example, an ad starting at midnight).
