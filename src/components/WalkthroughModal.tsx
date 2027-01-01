import LeadCaptureForm from './LeadCaptureForm'
import Modal from './Modal'
import { modalTitleForInterest, type LeadInterest } from '../lib/leads'

interface WalkthroughModalProps {
  interest: LeadInterest
  onClose: () => void
  hidePricing?: boolean
}

const DEMO_WALKTHROUGH_INTRO =
  "Share a few details and we'll set up a practical 15-minute walkthrough for your building."
const PRICING_WALKTHROUGH_INTRO =
  'Share a few details and we will follow up at shannon@bigshiftenergy.app. Founding Facilities are by invitation only: 3 months free, then $150 per building per month for life.'

export default function WalkthroughModal({ interest, onClose, hidePricing = false }: WalkthroughModalProps) {
  return (
    <Modal title={modalTitleForInterest(interest)} onClose={onClose} className="lead" labelledBy="walkthrough-modal-title">
      <div data-testid="walkthrough-modal">
        <p className="muted lead-intro">
          {hidePricing ? DEMO_WALKTHROUGH_INTRO : PRICING_WALKTHROUGH_INTRO}
        </p>
        <LeadCaptureForm
          key={interest}
          defaultInterest={interest}
          idPrefix="walkthrough"
          variant="modal"
          hidePricing={hidePricing}
        />
      </div>
    </Modal>
  )
}
