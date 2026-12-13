import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'

import AppLayout from './components/layout/AppLayout'
import WelcomePage from './pages/WelcomePage'
import PlaceholderPage from './pages/PlaceholderPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<WelcomePage />} />

          {/* D04: Registration and Login forms */}
          <Route
            path="/register"
            element={<PlaceholderPage title="Registration" />}
          />
          <Route
            path="/login"
            element={<PlaceholderPage title="Login" />}
          />

          {/* E03: Tutorial, Information and Status */}
          {/* Initial tutorial is shown after authentication,
              according to integration contract v1.0.1. */}
          <Route
            path="/onboarding"
            element={<PlaceholderPage title="Onboarding" />}
          />
          <Route
            path="/status"
            element={<PlaceholderPage title="Player Status" />}
          />

          {/* A03: Integrate the single shared GameHost here.
              Do not create another Phaser instance. */}
          <Route
            path="/gameplay"
            element={<PlaceholderPage title="Gameplay" />}
          />

          {/* E04: Shared game result screens */}
          <Route
            path="/results"
            element={<PlaceholderPage title="Results" />}
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App