# Big Shift Energy

Sales website and interactive white-label demo for Big Shift Energy, a floor-staffing tool for skilled nursing and assisted living teams.

## What is included

- `/` — sales landing page with a short hero, the 28-second reel, and square tiles for My Story, Problems, Solutions, Benefits, and Pricing. Each tab shows a 1–2 line summary with a navy-and-gold expand button for the full breakdown.
- `/onboarding` — self-serve facility setup: plan, PA ratios and floor minimums, master schedule upload or ready-made template, in-house and agency join codes, and a printable in-house QR flyer
- `/join` — in-house staff sign-up with `STAFF_JOIN_CODE`
- `/join/agency` — agency staff sign-up with a distinct `AGENCY_JOIN_CODE`
- `/join/admin` — admin sign-up with `ADMIN_JOIN_CODE`
- `/demo` — standalone clickable demo with a navy-and-gold command center, sticky date/health/PDF header, mobile bottom tabs, desktop side rail, Dashboard KPIs and week-over-week compliance, one-shift Daily Schedule, live monthly open-shift counts, Shift Requests, in-house PTO / Unpaid Time Off approvals, Preview as Staff, Switch Role, Urgent Need pickup, agency portal sync, Add Hours, Update Census, daily Zones staffing sheets, call-off / NCNS log, master schedule upload, Accounts invite links, and Admin Team Chat
- CTA buttons open a lead-capture modal or `/onboarding`. Submissions go to the founding inbox through Web3Forms, which works on a static host with no backend. If the request fails or takes longer than 8 seconds, the form shows an email fallback instead of hanging.
- Pricing buttons open a Stripe Payment Link when `STRIPE_PAYMENT_LINKS` in `src/lib/checkout.ts` contains a `buy.stripe.com` URL. While those URLs are empty, the buttons route to `/onboarding?plan=founding` or `/onboarding?plan=launch`.

All demo data is fictional. The sample building is **Oakridge Meadows Skilled Nursing & Rehab** (96 beds). No real facility, staff, or resident data is used.

`/demo` is a standalone route: it has no pricing, no dollar amounts, and no links back to `/`.

Typography uses Space Grotesk for headers and Inter for body and table text across `/`, `/demo`, `/onboarding`, and `/join*`. The public site uses the Concept 3 wordmark and app icon.

## Local development

```bash
npm install
npm run dev
```

The signed-in app lives at `/app`. `/demo` stays a static browser-only preview and never calls the API.

## Android Play app

The Google Play app is a Trusted Web Activity, the same packaging approach used for HP Staffing. Package name: `app.bigshiftenergy.bse`. It opens `https://bigshiftenergy.app/app?android=1`. Digital Asset Links live at `public/.well-known/assetlinks.json`. Play listing copy and graphics are in `play/`. See `android/README.md` and `play/shannon-play-console.md`.

### API + Postgres (Step 1)

Copy `.env.example` to `.env`, start Postgres, then:

```bash
npm run migrate
npm run dev:api
npm run dev
```

Vite proxies `/api` to the Node service on port 3001. See `.env.example` for `DATABASE_URL`, `SESSION_SECRET`, `RESEND_API_KEY`, and `APP_URL`.

## Production build

```bash
npm run build
npm run preview
```

The production build is a static SPA in `dist/`. Configure the host to serve `index.html` for `/demo`, `/onboarding`, and other client routes. A `public/_redirects` file is included for hosts that support it.

## Demo notes

- No login is required for `/demo`
- Use **Reset Demo** to restore the sample schedule and chat
- Census starts at 84. **Update Census** changes today only and recalculates PPD immediately
- **Add Hours** logs extra regular, agency, or facility hours for the selected day
- Shifts run **7A–3P**, **3P–11P**, and **11P–7A**. Half-shifts count as `0.5` and show as 4-hour windows
- RNs are categorized as **House** for the whole building. LPNs and aides stay on 1st Floor or 2nd Floor
- Building minimums stay in force: 1 House RN every shift; 2 LPNs and at least 4 aides per unit on 1st and 2nd shift; Night Shift needs at least 1 LPN per unit, at least 17 building LPN hours, and 2 aides per unit
- Live PA 28 Pa. Code § 211.12 badges sit on each shift header. Surplus RNs can cover LPN or CNA gaps, and surplus LPNs can cover CNA gaps. Night Shift LPN coverage is Met when each floor has at least 1 LPN and building Night LPN hours meet the 17-hour minimum. Half-shifts count as 0.5 FTE. The 3.20 PPD badge sits with census and live PPD
- A call-off or NCNS does **not** automatically create a NEED. NEED rows appear only when a minimum is missed
- Monthly Schedule shows full-month open shifts by RN / LPN / CNA, with a compact breakdown on each day. Totals and day badges recompute immediately when a NEED is filled
- **Shift Requests** and **PTO Requests** are dedicated Pending / History queues. Approve places that staff member on the live board and updates PA ratios, minimums, open-shift counts, and PPD
- **Preview as Staff** on Accounts is read-only, keeps the admin session, and hides PTO for agency staff
- **Urgent Need** pins an internal pickup announcement. **Agency Sync** posts open shifts to the facility’s agency staffing portals, keeps standing +1 LPN / +2 CNA buffers, and cancels duplicate requests after a fill
- Row **Actions** include Call Off, NCNS, Cancel, Move Unit / Shift, Switch Role, Edit, and Restore. Canceled rows stay on the board with a muted slate background, a light strikethrough through the name and hours, a high-contrast **CANCELED** badge, and a readable **Undo Cancel** control. Canceled hours stay `0.0h` and stay out of ratios, PPD, and the Call-Off Log
- **+ Add Staff** includes direct Shift, Role, and Unit / Floor pickers
- **PTO** is visible to Admin, Supervisor, and In-House views and stays hidden from Agency views. Request types are only PTO and Unpaid Time Off. Approving a request updates the live board. Approved requests include a printable HR approval form
- **Accounts** holds the expandable Invite Links for in-house `/join` + `STAFF_JOIN_CODE`, agency `/join/agency` + `AGENCY_JOIN_CODE`, and admin `/join/admin` + `ADMIN_JOIN_CODE`
- Email alerts can be turned On or Off from the demo Alerts sheet. Accounts shows **Email On / Email Off**. Posting an announcement or opening a new NEED simulates branded Big Shift Energy delivery in `/demo` with no network call. Production facilities can POST the same payload to `/api/email-alerts`.
- **Generate PDF** prints the Zones Daily Staffing Sheet. **Export Sheet** downloads the same day as a spreadsheet
- **Team Chat** lets demo testers post as ADON, Scheduler, Regional, or RN Supervisor. Messages persist in `localStorage`
- Upload Master Schedule accepts a `.xlsx` or `.csv` 2-week rotation, or **Try Sample 2-Week Rotation**
