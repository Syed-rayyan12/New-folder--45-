import { CustomerMenu, CustomerLoginToast, CustomerAuthPrompt } from '@/components/auth/customer-menu'
﻿import './globals.css'
export const metadata = { title: 'PRVLG — The Origin Project', description: 'Your heritage, your journey. Customize garments with the emblem of your country of origin.' }
export const viewport = { themeColor: '#000000', colorScheme: 'dark' }
export default function RootLayout({ children }) {
  // Browser extensions can add attributes to the body before React hydrates.
  return <html lang="en"><body suppressHydrationWarning>{children}<CustomerMenu /><CustomerAuthPrompt /><CustomerLoginToast /></body></html>
}
