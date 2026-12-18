import { MainDashboard } from '@/components/dashboard/main-dashboard'
import { CustomerRecords } from '@/components/dashboard/customer-records'

export const metadata = { title: 'Customers | PRVLG' }

export default function Page() {
  return <MainDashboard activePage="Customers"><CustomerRecords /></MainDashboard>
}
