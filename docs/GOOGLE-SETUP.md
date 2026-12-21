# Google setup guide (Search Console, Analytics, AdSense, Google News)

Google decides eligibility for AdSense and Google News. Nothing here guarantees approval or inclusion.

## 1. Search Console (do this first)

1. <https://search.google.com/search-console> → **Add property**.
   - **Domain property** (recommended): add the DNS TXT record Google gives you at your DNS host.
   - **URL-prefix property**: choose the *HTML tag* method; copy the `content` value into `GOOGLE_SITE_VERIFICATION` and redeploy. ToriPulse renders the tag in every page's `<head>`.
2. **Sitemaps** → submit `https://YOUR-DOMAIN/sitemap.xml`. (`robots.txt` also advertises it and `news-sitemap.xml`.)
3. After publishing real articles, use **URL inspection → Request indexing** for the homepage and a few stories.
4. Watch **Pages** (indexing problems) and **Core Web Vitals**. Fix anything flagged.

What ToriPulse already provides: unique titles/descriptions, canonical URLs, Open Graph/Twitter cards, `NewsArticle`, `NewsMediaOrganization` and breadcrumb structured data, an XML sitemap, `robots.txt` (admin/account/API paths blocked), clean `/news/slug` URLs, related-story internal links, image alt text fields.

Editorial tips that matter more than any setting: publish original reporting, write unique summaries and SEO descriptions, give every article a byline and a featured image with alt text, and avoid thin (very short) posts.

## 2. Google Analytics 4

1. Create a GA4 property and a *Web* data stream; copy the Measurement ID (`G-XXXXXXXXXX`) into `GOOGLE_ANALYTICS_ID`.
2. GA4 only loads **after a visitor accepts analytics cookies** in the ToriPulse banner, so GA4 will count fewer visitors than the built-in cookieless analytics. That's expected.

### Showing GA4 and Search Console reports inside the admin (optional)

1. Google Cloud Console → create a project → enable **Google Analytics Data API** and **Google Search Console API**.
2. IAM → Service accounts → create one → Keys → add a JSON key.
3. Put `client_email` in `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `private_key` in `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` (keep the `\n` sequences, wrap in quotes).
4. GA4 → Admin → Property access management → add that email as **Viewer**; set `GA4_PROPERTY_ID` (the numeric property ID).
5. Search Console → Settings → Users and permissions → add the same email (Restricted is enough); set `GOOGLE_SEARCH_CONSOLE_SITE` to the property exactly as listed (`sc-domain:example.com` or `https://www.example.com/`).

This integration was written from Google's REST documentation and has not been run against a live account; if a panel shows an error, the message from Google appears there.

## 3. AdSense

Prerequisites Google looks for (all present in ToriPulse): original content, About, Contact, Privacy Policy, Cookie Policy, Editorial Policy, clear navigation, consent handling. Practical advice: have a steady flow of original articles (dozens, not a handful) and some organic traffic before applying; use your own domain, not a free subdomain.

1. Apply at <https://adsense.google.com> and add your site. Put your publisher ID in `GOOGLE_ADSENSE_PUBLISHER_ID` (`pub-1234567890123456`).
2. Once approved, create **display ad units** and copy each unit's numeric **slot ID**.
3. **Admin → Advertising slots** → open a placement → tick *Show Google AdSense when no paid ad* and paste the slot ID.
4. The AdSense script loads only for visitors who accepted advertising cookies. Direct-sold ads always take priority over AdSense in the same slot.
5. Never click your own ads. Don't encourage clicks. Don't place ads in a misleading way (the layout labels all ads "Advertisement").

**EEA/UK visitors:** Google requires a Google-certified consent management platform for those users. The built-in banner is not certified; add one before serving AdSense there.

## 4. Google News

There is no application that guarantees inclusion. Eligibility is based on content policies and quality: <https://support.google.com/news/publisher-center>.

- Sign up for **Google Publisher Center**, add the site, and (optionally) submit the `news-sitemap.xml` feed.
- Follow the content policies: transparent bylines and contact information (ToriPulse has author bylines, About, Contact and Editorial/Corrections policies), no deceptive or copied content, clear distinction between news, opinion and sponsored content.
- `news-sitemap.xml` lists stories from the last 48 hours as the format requires.
