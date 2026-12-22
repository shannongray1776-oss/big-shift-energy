import { useMemo, useState } from 'react'

const BLENDED_AGENCY_RATE = 64
const WEEKS_PER_MONTH = 4.33
const SHIFTS_CUT = 2
const HOURS_PER_SHIFT = 8
const EARLY_ADOPTER_PRICE = 105
const STANDARD_PRICE = 199

const STRATEGY_CARDS = [
  {
    title: 'Stop 5:30 AM panic-booking.',
    body: 'Live census and PPD tell you in two seconds if you are still above minimums — before anyone dials agency out of reflex.',
  },
  {
    title: 'Float smarter, not pricier.',
    body: 'Side-by-side floors and real 0.5 half-shift math show when moving one house CNA beats an agency 8-hour minimum.',
  },
  {
    title: 'Spot the every-other-Friday pattern.',
    body: 'The Call-Off Log groups duplicate names so you plug chronic holes with PRN staff before dawn.',
  },
  {
    title: 'Catch agency creep this morning.',
    body: 'Regular vs. Agency hours sit on the board while the day is happening, not three weeks later when accounting panics.',
  },
]

function money(value: number): string {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  })
}

export default function AgencyCalculator() {
  const [weeklyHours, setWeeklyHours] = useState(80)

  const figures = useMemo(() => {
    const monthlyHours = weeklyHours * WEEKS_PER_MONTH
    const monthlySpend = monthlyHours * BLENDED_AGENCY_RATE
    const monthlySavings = SHIFTS_CUT * HOURS_PER_SHIFT * BLENDED_AGENCY_RATE
    return {
      monthlyHours,
      monthlySpend,
      monthlySavings,
      roiVsEarly: monthlySavings / EARLY_ADOPTER_PRICE,
      roiVsStandard: monthlySavings / STANDARD_PRICE,
    }
  }, [weeklyHours])

  return (
    <>
      <p className="eyebrow">Agency savings</p>
      <h2>Two fewer agency shifts. That is the whole pitch.</h2>
      <p className="section-lead">
        Slide weekly agency hours. Spend uses a blended bill rate of <strong>${BLENDED_AGENCY_RATE}/hour</strong>.
      </p>
      <div className="calculator-card">
        <div className="calculator-copy">
          <label className="slider-label" htmlFor="agency-hours-slider">
            Weekly agency hours
            <strong data-testid="agency-hours-value">{weeklyHours} hrs/wk</strong>
          </label>
          <input
            id="agency-hours-slider"
            data-testid="agency-hours-slider"
            className="agency-slider"
            type="range"
            min={20}
            max={240}
            step={4}
            value={weeklyHours}
            onChange={(event) => setWeeklyHours(Number(event.target.value))}
          />
          <div className="slider-scale">
            <span>20</span>
            <span>80 default</span>
            <span>240</span>
          </div>
          <p className="assumption-note">
            Assumption: ${BLENDED_AGENCY_RATE}/hour blended agency rate × {WEEKS_PER_MONTH} weeks. Savings: {SHIFTS_CUT}{' '}
            shifts × {HOURS_PER_SHIFT} hours × ${BLENDED_AGENCY_RATE}.
          </p>
        </div>
        <div className="calculator-results">
          <article>
            <span>Estimated monthly agency spend</span>
            <strong data-testid="agency-monthly-spend">{money(figures.monthlySpend)}</strong>
            <small>{figures.monthlyHours.toFixed(0)} agency hours / month</small>
          </article>
          <article>
            <span>Estimated monthly savings</span>
            <strong data-testid="agency-monthly-savings">{money(figures.monthlySavings)}</strong>
            <small>Cutting {SHIFTS_CUT} agency shifts / month</small>
          </article>
          <article className="roi-callout">
            <span>Pays for itself</span>
            <strong data-testid="agency-roi">{figures.roiVsStandard.toFixed(1)}×</strong>
            <small>
              {money(figures.monthlySavings)} vs. $105–$199/mo · {figures.roiVsEarly.toFixed(1)}× early adopter ·{' '}
              {figures.roiVsStandard.toFixed(1)}× standard
            </small>
          </article>
        </div>
      </div>

      <div className="strategy-strip">
        <div className="strategy-grid">
          {STRATEGY_CARDS.map((card, index) => (
            <article className="strategy-card" key={card.title}>
              <p className="strategy-index">0{index + 1}</p>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </article>
          ))}
        </div>
      </div>
    </>
  )
}
