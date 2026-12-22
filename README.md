# Big Shift Energy

Sales website and interactive white-label demo for Big Shift Energy, a floor-staffing tool for skilled nursing and assisted living teams.

## What is included

- `/` — sales landing page with hero, problem, features, pricing, founder story, FAQ, and a walkthrough / founding-spot lead form
- `/demo` — standalone clickable demo with a 3-shift board, House RN rules, live census/PPD math, daily Zones staffing sheets, call-off tracking, and master schedule upload
- CTA buttons open a lead-capture modal. Submissions go to the founding inbox through Web3Forms, which works on a static host with no backend. If the request fails or takes longer than 8 seconds, the form shows an email fallback instead of hanging.

All demo data is fictional. The sample building is **Oakridge Meadows Skilled Nursing & Rehab** (96 beds). No real facility, staff, or resident data is used.

`/demo` is a standalone route: it has no pricing, no dollar amounts, and no links back to `/`.

## Local development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

The production build is a static SPA in `dist/`. Configure the host to serve `index.html` for `/demo` and other client routes. A `public/_redirects` file is included for hosts that support it.

## Demo notes

- No login is required for `/demo`
- Use **Reset Demo Data** to restore the sample schedule
- Census starts at 84 and can be updated for one day or for that day and following sample days
- Shifts run **7A–3P**, **3P–11P**, and **11P–7A**. Half-shifts count as `0.5` and show as 4-hour windows
- RNs are categorized as **House** for the whole building. LPNs and aides stay on 1st Floor or 2nd Floor
- Minimums: 1 House RN every shift; 2 LPNs and at least 4 aides per unit on 1st and 2nd shift; Night Shift needs at least 1 LPN per unit, at least 17 building LPN hours, and 2 aides per unit
- A call-off does **not** automatically create a NEED. NEED cards appear only when a minimum is missed
- `+ Fill` places a demo float, PRN, or agency nurse into that exact hole. Cancel marks a shift without adding a call-off, and Restore puts it back
- **Generate PDF** prints the Zones Daily Staffing Sheet. **Export Sheet** downloads the same day as a spreadsheet
- Upload Master Schedule accepts a `.xlsx` or `.csv` 2-week rotation, or **Try Sample 2-Week Rotation**
