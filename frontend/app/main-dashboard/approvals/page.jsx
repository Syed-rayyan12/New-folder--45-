import { MainDashboard } from '@/components/dashboard/main-dashboard'
import { CustomerApprovals } from '@/components/dashboard/customer-approvals'

export const metadata = { title: 'Customer approvals | PRVLG' }

export default function Page() {
  return <MainDashboard activePage="Approvals"><CustomerApprovals /></MainDashboard>
}
