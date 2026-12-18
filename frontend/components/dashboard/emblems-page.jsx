import { EmblemGrid } from './customer-emblems'
import styles from '@/styles/dashboard/store.module.css'

export function EmblemsPage() {
  return <section className={styles.page}>
    <header><h1>Emblem library</h1><a href="/main-dashboard/customers">Assign to a customer</a></header>
    <EmblemGrid />
  </section>
}
