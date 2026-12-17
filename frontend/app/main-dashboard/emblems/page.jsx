import { MainDashboard } from '@/components/dashboard/main-dashboard'
import { EmblemsPage } from '@/components/dashboard/emblems-page'

export const metadata = { title:'Emblems | PRVLG' }
export default function Page() {
  return <MainDashboard activePage="Emblems"><EmblemsPage/></MainDashboard>
}
