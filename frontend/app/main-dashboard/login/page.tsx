import { DashboardLogin } from '@/components/dashboard/dashboard-login'

export const metadata = { title: 'Dashboard sign-in | PRVLG' }

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const { next } = await searchParams
  const base = 'https://dashboard.invalid'
  let destination = '/main-dashboard'
  if (typeof next === 'string' && next.startsWith('/main-dashboard')) {
    const url = new URL(next, base)
    if (url.origin === base && url.pathname !== '/main-dashboard/login' &&
        (url.pathname === '/main-dashboard' || url.pathname.startsWith('/main-dashboard/'))) {
      destination = url.pathname + url.search
    }
  }

  return <DashboardLogin destination={destination} />
}
