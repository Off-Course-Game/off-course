import { BrowserRouter } from 'react-router-dom'

import { AuthProvider } from './context/AuthProvider.jsx'
import { createApiClient } from './services/apiClient.js'
import { createAuthService } from './services/authService.js'

import AppRoutes from './routes/AppRoutes.jsx'
import ErrorBoundary from './components/errors/ErrorBoundary.jsx'

import './App.css'

function CrashTest() {
  throw new Error('Testing ErrorBoundary')
}

const apiClient = createApiClient({
  baseUrl: '/api',
  csrfHeaders: () => ({
    'X-CSRF-Protection': '1',
  }),
})

const authService = createAuthService(apiClient)

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider service={authService}>
        <BrowserRouter>
          <CrashTest />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  )
}

export default App