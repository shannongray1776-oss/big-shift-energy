import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AndroidBillingNotice from './components/AndroidBillingNotice'
import AppPage from './pages/AppPage'
import DemoPage from './pages/DemoPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import JoinPage from './pages/JoinPage'
import BillingPage from './pages/BillingPage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import OnboardingPage from './pages/OnboardingPage'
import PrivacyPage from './pages/PrivacyPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import SignInPage from './pages/SignInPage'
import TermsPage from './pages/TermsPage'
import { androidAppRedirect, isAndroidApp } from './lib/androidApp'

export default function App() {
  const location = useLocation()
  if (isAndroidApp()) {
    const redirect = androidAppRedirect(location.pathname, location.hash)
    if (redirect === 'login') return <Navigate to="/login" replace />
    if (redirect === 'billing-notice') return <AndroidBillingNotice />
  }

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/demo" element={<DemoPage />} />
      <Route path="/app" element={<AppPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/billing" element={<BillingPage />} />
      <Route path="/signin" element={<SignInPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/join" element={<JoinPage audience="staff" />} />
      <Route path="/join/agency" element={<JoinPage audience="agency" />} />
      <Route path="/join/agency/:code" element={<JoinPage audience="agency" />} />
      <Route path="/join/admin" element={<JoinPage audience="admin" />} />
      <Route path="/join/admin/:code" element={<JoinPage audience="admin" />} />
      <Route path="/join/:code" element={<JoinPage audience="staff" />} />
      <Route path="*" element={<Navigate to={isAndroidApp() ? '/login' : '/'} replace />} />
    </Routes>
  )
}
