import { Navigate, Route, Routes } from 'react-router-dom'
import AppPage from './pages/AppPage'
import DemoPage from './pages/DemoPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import JoinPage from './pages/JoinPage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import OnboardingPage from './pages/OnboardingPage'
import ResetPasswordPage from './pages/ResetPasswordPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/demo" element={<DemoPage />} />
      <Route path="/app" element={<AppPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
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
