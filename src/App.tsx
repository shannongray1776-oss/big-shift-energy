import { Navigate, Route, Routes } from 'react-router-dom'
import DemoPage from './pages/DemoPage'
import JoinPage from './pages/JoinPage'
import LandingPage from './pages/LandingPage'
import OnboardingPage from './pages/OnboardingPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/demo" element={<DemoPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/join/:code" element={<JoinPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
