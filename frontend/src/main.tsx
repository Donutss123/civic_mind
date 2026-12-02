import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App as CapacitorApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { completeGoogleLoginFromUrl } from './services/googleAuth'
import './index.css'
import App from './App.tsx'

async function handleNativeAppUrl(url: string) {
  if (!url.startsWith('com.civicmind.app://auth/callback')) return

  try {
    const parsedUrl = new URL(url)
    const errorDescription = parsedUrl.searchParams.get('error_description')
      || parsedUrl.searchParams.get('error')

    if (errorDescription) {
      throw new Error(errorDescription)
    }

    const user = await completeGoogleLoginFromUrl(url)
    await Browser.close().catch(() => undefined)

    const dashboardByRole: Record<string, string> = {
      admin: '/admin/dashboard',
      petugas: '/petugas/dashboard',
      warga: '/warga/dashboard',
    }
    window.location.replace(dashboardByRole[user.role] || '/')
  } catch (error) {
    await Browser.close().catch(() => undefined)
    const message = error instanceof Error ? error.message : 'Login Google gagal diselesaikan.'
    window.location.replace(`/auth/callback?native_error=${encodeURIComponent(message)}`)
  }
}

if (Capacitor.isNativePlatform()) {
  void CapacitorApp.addListener('appUrlOpen', ({ url }) => {
    void handleNativeAppUrl(url)
  })

  void CapacitorApp.getLaunchUrl().then((launch) => {
    if (launch?.url) void handleNativeAppUrl(launch.url)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
