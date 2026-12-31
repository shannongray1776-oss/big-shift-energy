import { Navigate, Route, Routes } from 'react-router-dom'
import DemoPage from './pages/DemoPage'
import JoinPage from './pages/JoinPage'
import LandingPage from './pages/LandingPage'
import OnboardingPage from './pages/OnboardingPage'
import PrivacyPage from './pages/PrivacyPage'
import SignInPage from './pages/SignInPage'
import TermsPage from './pages/TermsPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/demo" element={<DemoPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/signin" element={<SignInPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/join" element={<JoinPage audience="staff" />} />
      <Route path="/join/agency" element={<JoinPage audience="agency" />} />
      <Route path="/join/agency/:code" element={<JoinPage audience="agency" />} />
      <Route path="/join/admin" element={<JoinPage audience="admin" />} />
      <Route path="/join/admin/:code" element={<JoinPage audience="admin" />} />
      <Route path="/join/:code" element={<JoinPage audience="staff" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
