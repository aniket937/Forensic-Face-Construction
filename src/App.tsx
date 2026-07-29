import { BrowserRouter } from 'react-router-dom'
import { RouteShell } from '@/app/RouteShell'
import { PreferencesProvider } from '@/session/PreferencesProvider'
import { AuthProvider } from '@/session/AuthProvider'
import { CaseSessionProvider } from '@/session/CaseSessionProvider'

/* ============================================================================
   App

   Provider order matters:

     Preferences → owns MotionConfig, so every animation below it honours the
                   motion setting, including the route transitions themselves.
     Auth        → the officer session.
     CaseSession → seeds from the officer, so it must sit inside Auth.
   ========================================================================= */

export default function App() {
  return (
    <BrowserRouter>
      <PreferencesProvider>
        <AuthProvider>
          <CaseSessionProvider>
            <RouteShell />
          </CaseSessionProvider>
        </AuthProvider>
      </PreferencesProvider>
    </BrowserRouter>
  )
}
