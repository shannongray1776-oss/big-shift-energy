# Big Shift Energy

Sales website and interactive white-label demo for Big Shift Energy, a floor-staffing tool for skilled nursing and assisted living teams.

## What is included

- `/` — sales landing page with hero, problem, features, pricing, founder story, FAQ, and a walkthrough / founding-spot lead form
- `/demo` — clickable demo with Admin and Floor Supervisor views, live census/PPD math, daily staffing sheets with inline NEED rows, call-off tracking, and zone sheet preview
- CTA buttons open a lead-capture modal. Submissions go to the founding inbox through Web3Forms, which works on a static host with no backend. If the request fails or takes longer than 8 seconds, the form shows an email fallback instead of hanging.

All demo data is fictional. The sample building is **Oakridge Meadows Skilled Nursing & Rehab** (96 beds). No real facility, staff, or resident data is used.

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
- Half-shifts count as `0.5` and show as 4-hour windows (`2P-6P` / `6P-10P` on 2nd shift). An unpaired half renders a highlighted NEED row under that person
- `+ Fill` places a demo float, PRN, or agency nurse into that exact hole. Cancel marks a shift without adding a call-off, and Restore puts it back
- Upload Master Schedule accepts a `.xlsx` or `.csv` 2-week rotation, or **Try Sample 2-Week Rotation**. OPEN, PTO, and PRN rows are skipped and the December calendar fills with the remaining NEED shifts
- Sample PPD and ratio benchmarks are labeled as sample standards for the demo
