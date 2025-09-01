import React, { Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import './App.css'

// Loading fallback component
const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
  </div>
)

// Lazy-loaded Pages
const LoginPage = React.lazy(() => import('./pages/Auth/LoginPage'))
const DashboardPage = React.lazy(() => import('./pages/Dashboard/DashboardPage'))
const ChatPage = React.lazy(() => import('./pages/Chat/ChatPage'))

// Lazy-loaded Layout
const AppLayout = React.lazy(() => import('./layouts/AppLayout'))

// Context Providers (keep synchronous - needed at app init)
import { AuthProvider } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'

// Guards
const ProtectedRoute = React.lazy(() => import('./components/auth/ProtectedRoute'))

// Main App Component with Routing
function App() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <ThemeProvider>
        <AuthProvider>
          <Router>
            <Routes>
              {/* Public Routes */}
              <Route path="/auth/login" element={
                <Suspense fallback={<LoadingFallback />}>
                  <LoginPage />
                </Suspense>
              } />

              {/* Protected Routes */}
              <Route
                path="/*"
                element={
                  <Suspense fallback={<LoadingFallback />}>
                    <ProtectedRoute>
                      <AppLayout>
                        <Suspense fallback={<LoadingFallback />}>
                          <Routes>
                            <Route path="/" element={<Navigate to="/dashboard" replace />} />
                            <Route path="/dashboard" element={<DashboardPage />} />
                            <Route path="/chat" element={<ChatPage />} />
                            <Route path="/chat/:sessionId" element={<ChatPage />} />
                            {/* Catch all route */}
                            <Route path="*" element={<Navigate to="/dashboard" replace />} />
                          </Routes>
                        </Suspense>
                      </AppLayout>
                    </ProtectedRoute>
                  </Suspense>
                }
              />
            </Routes>
          </Router>
        </AuthProvider>
      </ThemeProvider>
    </Suspense>
  )
}

export default App