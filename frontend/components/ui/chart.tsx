'use client'

import type { CSSProperties, ReactElement } from 'react'
import { ResponsiveContainer, Tooltip } from 'recharts'

export type ChartConfig = Record<string, { label: string; color: string }>

export function ChartContainer({ config, children }: { config: ChartConfig; children: ReactElement }) {
  const colors = Object.fromEntries(Object.entries(config).map(([key, value]) => ['--color-' + key, value.color]))
  return <div data-slot="chart" className="revenue-chart-container" style={colors as CSSProperties}>
    <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
  </div>
}

export const ChartTooltip = Tooltip

export function ChartTooltipContent({ active, payload, label, formatValue, formatLabel }: {
  active?: boolean
  payload?: readonly { value?: unknown; name?: string | number }[]
  label?: unknown
  formatValue: (value: number) => string
  formatLabel: (value: string) => string
}) {
  if (!active || !payload?.length) return null
  return <div className="revenue-chart-tooltip">
    <span>{formatLabel(String(label ?? ''))}</span>
    <strong><i /> {formatValue(Number(payload[0].value ?? 0))}</strong>
  </div>
}
