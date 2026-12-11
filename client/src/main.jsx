import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthContextProvider } from './context/AuthContext'
import { LanguageContextProvider } from './context/LanguageContext'
import { ThemeContextProvider } from './context/ThemeContext'
import { AppRoutes } from './routes/AppRoutes'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthContextProvider>
      <LanguageContextProvider>
        <ThemeContextProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ThemeContextProvider>
      </LanguageContextProvider>
    </AuthContextProvider>
  </StrictMode>,
)
