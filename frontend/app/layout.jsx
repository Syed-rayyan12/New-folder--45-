import './globals.css'
export const metadata = { title: 'PRVLG — The Origin Project', description: 'Two places. One journey. An emblem that could only be yours.' }
export const viewport = { themeColor: '#000000', colorScheme: 'dark' }
export default function RootLayout({ children }) {
  // Browser extensions can add attributes to the body before React hydrates.
  return <html lang="en"><body suppressHydrationWarning>{children}</body></html>
}
