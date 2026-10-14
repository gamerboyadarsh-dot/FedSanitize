import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PerformanceProvider } from './context/PerformanceContext.tsx'
import { ErrorBoundary } from './components/common/ErrorBoundary.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <PerformanceProvider>
        <App />
      </PerformanceProvider>
    </ErrorBoundary>
  </StrictMode>,
)
