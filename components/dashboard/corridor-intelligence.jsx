'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Download } from 'lucide-react'
import { buildSacredEmblem } from '@/lib/sacred-emblem'
import { filterCorridors, routeLabel } from './reference-data'
import { dashboardRequest, useDashboard, useDashboardSearch } from './dashboard-data'
import styles from '@/styles/dashboard/records.module.css'

function Emblem({ seed }) {
  const emblem = useMemo(() => seed == null ? null : buildSacredEmblem(seed), [seed])
  if (!emblem) return <span aria-label="No generated emblem">&#8212;</span>

  const radius = Math.max(...emblem.strokes.flatMap(stroke => stroke.points.map(point => Math.hypot(point.x, point.y)))) + 0.06
  return <svg width="36" height="36" viewBox={[-radius, -radius, 2 * radius, 2 * radius].join(' ')} role="img" aria-label={emblem.name} color="#67F163">
    <g transform="scale(1,-1)" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      {emblem.strokes.map((stroke, index) => <polyline key={index}
        points={stroke.points.map(point => point.x + ',' + point.y).join(' ')}
        strokeWidth={stroke.thickness * 1.7}
      />)}
    </g>
  </svg>
}

export function CorridorIntelligence() {
  const dashboardSearch = useDashboardSearch()
  const [chartDate, setChartDate] = useState(null)
  useEffect(() => { setChartDate(Date.now()) }, [])
  const {audience:AUDIENCE_RECORDS,corridors:CORRIDOR_RECORDS}=useDashboard()
  const [origin,setOrigin] = useState(''), [city,setCity] = useState(''), [source,setSource] = useState('')
  const [selectedId,setSelectedId] = useState(null)
  const [filteredSource,setFilteredSource] = useState(null)
  const [sourceError,setSourceError] = useState('')
  const [weeks,setWeeks] = useState(12)
  const [exported,setExported] = useState(false)
  useEffect(() => {
    setSourceError('')
    if (!source) return
    const controller = new AbortController()
    dashboardRequest('corridors?' + new URLSearchParams({ source }), { signal: controller.signal })
      .then(rows => { if (!controller.signal.aborted) setFilteredSource({ source, rows }) })
      .catch(error => { if (!controller.signal.aborted) setSourceError(error.message) })
    return () => controller.abort()
  }, [source])
  const activeRows = source ? (filteredSource?.source === source ? filteredSource.rows : []) : CORRIDOR_RECORDS
  const rows = useMemo(() => filterCorridors(activeRows,{origin,city,search:dashboardSearch}),[activeRows,origin,city,dashboardSearch])
  const growthText = value => value == null ? '—' : (value > 0 ? '+' : '') + value.toFixed(1) + '%'
  const selected = rows.find(row => row.id === selectedId) || rows[0]
  const summary = useMemo(() => {
    const totals = key => rows.reduce((result,row) => ({...result,[row[key]]:(result[row[key]] || 0)+row.audience}),{})
    const top = key => Object.entries(totals(key)).sort((a,b) => b[1]-a[1])[0]?.[0] || '—'
    return {origin:top('origin'),destination:top('to'),fastest:rows.filter(row => row.growth !== null).sort((a,b) => b.growth-a.growth)[0]}
  },[rows])
  const sourceProfiles = selected ? AUDIENCE_RECORDS.filter(row => row.corridorId === selected.id && (!source || row.journeySource === source)) : []
  const resetExport = setter => event => { setter(event.target.value);setExported(false) }
  const exportSegment = () => {
    if (!selected) return
    const escape = value => {
      const text = String(value ?? '')
      return '"' + (/^\s*[=+@-]/.test(text) || /^[\t\r\n]/.test(text) ? "'" : '') + text.replaceAll('"','""') + '"'
    }
    const csv = [['Profile','Origin','Destination','Stage','Source','Mark','Contact consent','Email','Phone'],...sourceProfiles.map(row => [row.id,row.origin,row.city,row.stage,row.source,row.mark,row.consent ? 'Granted':'Not granted',row.consent ? row.email : '',row.consent ? row.phone : ''])].map(row => row.map(escape).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
    const link = document.createElement('a');link.href=url;link.download=`prvlg-${selected.id}-segment.csv`;link.click();window.setTimeout(() => URL.revokeObjectURL(url),1000);setExported(true)
  }
  const weekly = selected ? Array.from({length:weeks},(_,i) => selected.weekly?.[weeks-1-i] || 0) : []
  const values = weekly.map((_,i)=>weekly.slice(0,i+1).reduce((sum,n)=>sum+n,0))
  const chartMax = Math.max(1, ...values)
  const chartPoints = values.map((value,i) => `${35+i/(weeks-1)*380},${235-value/chartMax*210}`).join(' ')
  return <div className={styles.corridorPage}>
    <header className={styles.pageHead}><div><h1>CORRIDOR INTELLIGENCE</h1><p>Explore Heritage Routes Across Your Audience.</p></div></header>
    {sourceError && <p role="alert">{sourceError}</p>}
    <section className={styles.corridorMetrics} aria-label="Corridor metrics"><div><h2>ACTIVE CORRIDORS</h2><i /><strong>{rows.length}</strong><p className={styles.mono}>In Current Filter</p></div><div><h2>TOP ORIGIN</h2><strong>{summary.origin}</strong><p>By Audience</p></div><div><h2>TOP DESTINATION</h2><strong>{summary.destination}</strong><p>By Audience</p></div><div><h2>FASTEST GROWING</h2><strong>{summary.fastest ? routeLabel(summary.fastest) : '—'}</strong><p><em>{growthText(summary.fastest?.growth)}</em> Vs Prior 4 Wks</p></div></section>
    <section className={styles.filters} aria-label="Corridor filters">{[['ORIGIN COUNTRY',origin,setOrigin,'origin','All origins'],['DESTINATION CITY',city,setCity,'to','All destinations'],['TRAFFIC SOURCE',source,setSource,'source','All sources']].map(([label,value,setter,field,placeholder]) => <label key={label}>{label}<select aria-label={label} value={value} onChange={resetExport(setter)}><option value="">{placeholder}</option>{[...new Set(CORRIDOR_RECORDS.flatMap(row => field === 'source' ? row.sources : [row[field]]))].sort().map(option => <option key={option}>{option}</option>)}</select></label>)}</section>
    <div className={styles.corridorMapRow}><section className={styles.routeMap} aria-label="Corridor map"><svg viewBox="0 0 920 440" role="group" aria-label="Select a heritage corridor"><image href="/images/dashboard-world-dots.svg" x="20" y="-68" width="900" height="530" preserveAspectRatio="none" />
      {rows.map(row => {const chosen=selected?.id===row.id;const project=([x,y])=>[20+x*900/980,y-68];const [x,y]=project(row.point),[tx,ty]=project(row.target),[bx,by]=project(row.bend);return <g key={row.id} role="button" tabIndex={0} aria-label={routeLabel(row)} aria-pressed={chosen} className={chosen ? styles.chosenRoute : styles.otherRoute} onClick={() => {setSelectedId(row.id);setExported(false)}} onKeyDown={e => {if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedId(row.id);setExported(false)}}}>
        <path d={`M${x} ${y} Q${bx} ${by} ${tx} ${ty}`} className={styles.routeHit} /><path d={`M${x} ${y} Q${bx} ${by} ${tx} ${ty}`} className={styles.mapArc} /><circle cx={x} cy={y} r={chosen ? 5.3:3.6} /><circle cx={tx} cy={ty} r={chosen ? 4.2:3.4} />
        {chosen && <><text x={x+9} y={y+7} className={styles.cityLabel}>{row.from.toUpperCase()}</text><text x={tx+9} y={ty+7} className={styles.cityLabel}>{row.to.toUpperCase()}</text><g transform={`translate(${(x+tx)/2-75},${Math.min(y,ty)-10})`}><rect x="0" y="0" width="150" height="23" /><text x="8" y="15" className={styles.mapLabel}>{routeLabel(row)}</text></g></>}
      </g>})}
    </svg>{rows.length===0 && <p className={styles.mapNoResults}>No corridors match these filters.</p>}</section>
    <aside className={styles.selectedPanel}><h2>SELECTED CORRIDOR</h2>{selected ? <><div className={styles.routeNames}><div><span>{selected.fromCode}</span><strong>{selected.from}</strong><small>{selected.origin}</small></div><ArrowRight size={16} /><div><span>{selected.toCode}</span><strong>{selected.to}</strong><small>{selected.country}</small></div></div><dl><div><dt>AUDIENCE</dt><dd className={styles.audienceValue}>{selected.audience}</dd></div><div><dt>GROWTH · VS PRIOR 4 WKS</dt><dd className={styles.growth}>{growthText(selected.growth)}</dd></div><div><dt>SHARE OF AUDIENCE</dt><dd>{selected.share.toFixed(1)}%</dd></div><div><dt>SOURCE</dt><dd>{source || 'All Sources'}</dd></div></dl><button type="button" className={styles.outlineButton} onClick={exportSegment}><Download size={13} />{exported ? 'SEGMENT EXPORTED' : 'EXPORT SEGMENT'}</button><p className={styles.exportNote}>{sourceProfiles.length} profiles on record · contact fields for consented only</p><span className={styles.srOnly} role="status">{exported ? 'Segment CSV downloaded.' : ''}</span></> : <p className={styles.exportNote}>Select a different filter to see a corridor.</p>}</aside></div>
    <div className={styles.corridorBottom}><section className={styles.ranking}><h2>TOP CORRIDORS</h2><div className={styles.rankingScroll}><table><thead><tr>{['#','ROUTE','EMBLEM','AUDIENCE','GROWTH','AUDIENCE SHARE'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{rows.map((row,i) => <tr key={row.id} className={selected?.id===row.id ? styles.selectedRow:''} onClick={() => {setSelectedId(row.id);setExported(false)}}><td>{String(i+1).padStart(2,'0')}</td><td><button type="button" onClick={() => {setSelectedId(row.id);setExported(false)}}>{routeLabel(row)}</button></td><td><Emblem seed={row.emblemSeed} /></td><td>{row.audience}</td><td className={styles.growth}>{growthText(row.growth)}</td><td>{row.share.toFixed(1)}%</td></tr>)}</tbody></table></div></section>
    <section className={styles.growthChart}><div className={styles.growthHeading}><div><h2>CORRIDOR GROWTH</h2><p>Cumulative audience · {selected ? routeLabel(selected):'No corridor selected'}</p></div><div role="group" aria-label="Growth chart period">{[8,12].map(value => <button type="button" key={value} aria-pressed={weeks===value} onClick={() => setWeeks(value)}>{value}</button>)}</div></div><svg viewBox="0 0 440 265" role="img" aria-label={`${weeks} week cumulative audience chart for ${selected ? routeLabel(selected):'no selected corridor'}`}><title>{selected ? `${routeLabel(selected)}: ${selected.audience} audience over ${weeks} weeks`:'No chart data'}</title>{[0,1,2,3,4].map(i => <g key={i}><line x1="35" x2="415" y1={235-i*52.5} y2={235-i*52.5} /><text x="8" y={239-i*52.5}>{Math.round(chartMax*i/4)}</text></g>)}{selected && <polyline points={chartPoints} fill="none" className={styles.growthLine} />}{chartDate !== null && Array.from({length:6},(_,i)=>new Date(chartDate-(weeks-1)*(1-i/5)*7*86400000).toLocaleDateString('en-GB',{day:'numeric',month:'short'})).map((label,i) => <text key={label} x={42+i*70} y="257">{label}</text>)}</svg></section></div>
  </div>
}
