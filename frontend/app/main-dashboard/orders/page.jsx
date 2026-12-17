import { MainDashboard } from '@/components/dashboard/main-dashboard'
import { CollectionPage } from '@/components/dashboard/collection-page'

export const metadata = { title: 'Orders | PRVLG' }
export default function Page() {
  return <MainDashboard activePage="Orders"><CollectionPage page="Orders" /></MainDashboard>
}
