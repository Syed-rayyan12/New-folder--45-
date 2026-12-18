import { Shop } from './shop'

export default async function Collection({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return <Shop custom={(await searchParams).tab === 'custom'} />
}
