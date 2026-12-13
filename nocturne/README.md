# NOCTURNE

*Design with intention. Made to remain.*

The NOCTURNE fashion-house website, and the private workspace ("Headquarters") where the house develops, sources and manages Collection 001.

This folder is a self-contained app. It sits next to the FERAL FEMME site at the repository root and does not touch it.

```bash
cd nocturne
npm install
npm run create-admin -- you@example.com "Your Name"   # first owner account; prompts for a password
npm start                                            # http://localhost:3000
npm test                                             # 27 tests
```

Requires Node 22.13 or newer, which includes the built-in SQLite driver.

## What is built and working

**Public site:** home, the NOCTURNE Circle (numbered founding membership, with optional interests, sizes and a member vote), Collection 001 index, product pages for all 13 styles, The World of NOCTURNE, Responsibility, Forever House, Journal (index and entries), About, Contact, Privacy, Cookies, Terms, Shipping & returns, digital product passports (`/passport/:serial`), `sitemap.xml`, `robots.txt` and `healthz`.

- Every product page shows its development stage, labels its images as concept renders, and labels its materials as awaiting sourcing and its measurements as targets.
- It shows "Price to be announced" until a price is entered and ticked as confirmed.
- It shows sustainability claims only when they are published, and labels each one as a goal, in progress, measured or verified.
- Forms: newsletter, product waitlists and contact. Each records consent, has a honeypot and timing trap, and is rate-limited.

**Headquarters (`/admin`, sign-in required):**

| Area | What it does |
| --- | --- |
| Dashboard | Collection pipeline, per-style status, key figures, tasks, enquiries, deadlines, costing and documentation overview |
| Products | Record for each of the 13 styles. 15-step development stage; sample, fit, testing, approval and production status; full editable spec; 20-section tech-pack checklist with linked documents; downloadable tech-pack summary; bill of materials (estimates and written quotes kept separate, vegan status per component); quality tests per category; sustainability record; claims; documents; costings; quotations; passports with QR codes |
| Demand | Circle size, interests, size curves, member vote tally, and a viability gate per style that compares waitlist demand (at a conversion rate you set) with the latest costed break-even |
| Manufacturers | Searchable and filterable by country, category, MOQ, vegan and recycled capability, and verification status. Weighted scoring from the brief (25/25/20/15/10/5). Disqualification overrides any score. A lead cannot be approved until it is verified. Records the source of every lead, a conversation log, quotes and certificates |
| Enquiries | 11 templates: initial enquiry, sampling, tech-pack submission, MOQ, pricing, materials, certification, vegan verification, ethics questionnaire, production heads of terms, QC agreement. Each draft is filled in from the manufacturer and product records. Workflow: **Draft → Awaiting approval → Approved (owner/admin only) → Sent**. Editing a draft that is awaiting approval sends it back to Draft. A draft with an unfilled `{{placeholder}}` cannot be submitted. Nothing is sent automatically |
| Quotes | Side-by-side comparison by style and type. Written quotations and estimates are labelled differently |
| Costing | Live calculator: unit cost, landed cost, development cost per unit, gross and contribution margin, wholesale price, break-even quantity, cash requirement, four retail scenarios and warnings. ZAR/EUR/GBP/USD, converted at exchange rates you enter. The server recalculates the results when you save |
| Documents | Private uploads (25 MB; PDF, images, Office files, CSV, TXT, DXF, ZIP) linked to products and manufacturers. Downloads require sign-in and are always served as attachments |
| Sustainability | All styles at a glance. The server refuses a claim marked "measured" or "verified" unless an evidence document is linked |
| Tasks, Journal, Audience, Settings | Roadmap tasks (seeded with the open decisions), journal editor, messages/subscribers/waitlists with CSV export, company details, exchange rates, commerce switch, team accounts and roles |

**Roles:**

- **Owner:** everything, plus team accounts and the commerce switch.
- **Admin:** approves enquiries, sees subscribers, deletes documents.
- **Editor:** edits records and drafts enquiries.
- **Viewer:** read-only.

## What is deliberately *not* live

| Item | State | To switch on |
| --- | --- | --- |
| Email sending | Off. Approved enquiries open in your own email client and you then mark them sent. Newsletter sign-ups are stored, but no confirmation email is sent | Set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY` and `EMAIL_FROM` (a domain verified with Resend). The send path is unit-tested against a mocked API but has not been exercised against the real service |
| Payments / checkout | Not built. The commerce switch exists, but no checkout is wired to it | See *Commerce* below |
| Technical flats | Placeholders on product pages | Upload approved flats, then replace the placeholder block in `src/views/public.js` |
| Founder biography and company details | Bracketed placeholders | About page; Settings → Company |
| Legal pages | Frameworks drafted to match how the site behaves | Review by a South African lawyer, plus EU/UK if selling there |

## Technology choice

The recommendation, and what is built:

- **Server-rendered Node.js (Express 5)**. The pages are mostly HTML and CSS. The only scripts are mobile navigation and the costing calculator. That keeps the public pages fast and accessible, and gives a very small attack surface.
- **SQLite** through Node's built-in driver. One file and no native build step. `VACUUM INTO` gives consistent backups (`npm run backup`). Move to Postgres (for example Supabase or Neon) when the site needs more than one server instance. Queries are plain SQL, so the port is mechanical.
- **Auth:**
  - scrypt password hashing.
  - Server-side sessions: an httpOnly, SameSite=Lax cookie, Secure in production, lasting 12 hours.
  - A CSRF token on every form, plus an origin check.
  - Failed sign-ins are rate-limited and recorded in the audit log.
- **Storage:** private disk outside the web root. Move to S3-compatible storage (Cloudflare R2, AWS S3) when you deploy to an ephemeral host.
- **Security headers:** strict CSP (no inline scripts), nosniff, frame denial, a referrer policy, HSTS behind TLS.
- **Fonts:** Cormorant Garamond, Bodoni Moda and Jost, self-hosted. All three are under the SIL Open Font License, so they are free for commercial web use. Satoshi (named in the brief) uses the ITF Free Font License; review it before adopting. Helvetica Neue needs a paid web licence from Monotype, so Jost stands in for the sans-serif.

**Why not Shopify, or Next.js + Supabase, now?** Shopify is a strong option for the shop itself once selling begins. It cannot hold the supplier, tech-pack and approval workspace. Next.js + Supabase scales well, but it needs accounts, keys and paid tiers before anything runs. The app as built runs today for the cost of one small server, keeps all data in your hands, and can adopt either later.

**Indicative running costs:**

- A small VPS or a platform such as Render or Railway: about US$7–25/month, with a persistent disk.
- Domain: about US$15/year.
- Email: Resend has a free tier, then about US$20/month.
- Storage: R2 runs to cents per GB.

Check current pricing before committing.

## Deploying

1. Set the variables from `.env.example`: `NODE_ENV=production`, `BASE_URL`, `TRUST_PROXY`, `DATABASE_FILE` and `UPLOAD_DIR` on a **persistent** disk.
2. Run `npm ci && npm start` behind HTTPS (Caddy, nginx, or the platform's TLS).
3. Create the owner with `npm run create-admin`. Set `NOCTURNE_ADMIN_PASSWORD` for non-interactive hosts, then remove it.
4. Schedule `npm run backup` daily and copy `backups/` off the server.

The app is not deployed: deploying needs your hosting account and domain.

## Commerce (when the business is ready)

Recommended: Stripe Checkout or Shopify Checkout (headless). Either keeps card data off this server. Both handle South African and international payments, and tax tools are available for both.

Before enabling, you need:

- A registered company and bank account.
- VAT registration if over the threshold.
- Terms of sale.
- A returns policy that meets the CPA and the laws of each destination market.
- A fulfilment partner.
- Inventory.
- Customer-service cover.

Then add a checkout route that runs only when `commerce_enabled` is on, the product is at stage 15 *Available for sale* with final approval, and its price is confirmed.

## Structure

```
src/app.js            routes, auth, workflows
src/db.js             schema, seed data, settings, audit log
src/data/             collection (13 styles), enquiry templates, journal, legal frameworks
src/views/            public and admin HTML (escaped by default via html``)
public/               CSS, JS (costing.mjs is shared with the server), fonts, images
scripts/              create-admin, backup
docs/                 strategy, launch playbook, supplier code of conduct, sourcing research plan
test/                 node:test suites
```

Images in `public/img` are crops of the concept boards supplied with the brief, and are labelled as concept renders wherever they appear.
