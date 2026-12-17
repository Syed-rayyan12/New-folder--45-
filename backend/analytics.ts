export const day = 86400000
export const percent = (part: number, whole: number) => whole ? Math.round(part / whole * 1000) / 10 : 0

export function countBy(values: string[]) {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}
