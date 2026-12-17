import { MainDashboard } from '@/components/dashboard/main-dashboard'
import { CollectionPage } from '@/components/dashboard/collection-page'

export const metadata = { title: 'Analytics | PRVLG' }
export default function Page() {
  return <MainDashboard activePage="Analytics"><CollectionPage page="Analytics" /></MainDashboard>
}
