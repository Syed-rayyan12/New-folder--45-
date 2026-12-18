import { MainDashboard } from '@/components/dashboard/main-dashboard'
import { RevenuePage } from '@/components/dashboard/revenue-page'

export const metadata = { title: 'Revenue | PRVLG' }

export default function Page() {
  return <MainDashboard activePage="Revenue"><RevenuePage /></MainDashboard>
}
