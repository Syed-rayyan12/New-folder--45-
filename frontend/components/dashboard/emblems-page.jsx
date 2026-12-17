'use client'

import { useCallback, useEffect, useState } from 'react'
import { dashboardRequest, useDashboardSearch } from './dashboard-data'
import { EmblemArt } from '../emblem-art'
import { PRINT_FAMILIES } from '@/lib/sacred-emblem'
import s from '@/styles/dashboard/store.module.css'
import e from '@/styles/dashboard/emblems.module.css'

function route(person) {
  return [person.journeyOrigin,person.journeyDestination].map(p=>p?.name || 'Unknown').join(' → ')
}

export function EmblemsPage() {
  const [people,setPeople] = useState([])
  const [sets,setSets] = useState([])
  const [id,select] = useState('')
  const [setId,chooseSet] = useState(null)
  const [seed,choose] = useState(null)
  const [pending,filter] = useState(false)
  const [search,find] = useState('')
  const [busy,working] = useState(false)
  const [message,notify] = useState('')
  const [error,fail] = useState('')
  const [creating,toggle] = useState(false)
  const query = useDashboardSearch()
  const refresh = useCallback(async()=>{
    const [rows,library] = await Promise.all([dashboardRequest('audience'),dashboardRequest('emblems')])
    setPeople(rows)
    setSets(library)
  },[])
  useEffect(()=>{
    select(new URLSearchParams(window.location.search).get('journey') || '')
    function load() {
      if (!document.hidden) refresh().catch(err=>fail(err.message))
    }
    load()
    const timer = setInterval(load,30000)
    return ()=>clearInterval(timer)
  },[refresh])

  const rows = people.filter(p=>(!pending || !p.finalSeed) &&
    [query,search].every(term=>[p.id,p.email,p.fullName,p.lastName,route(p),p.mark,p.phone].join(' ').toLowerCase().includes(term.trim().toLowerCase())))
  const person = people.find(p=>p.id===id)
  const matched = sets.find(group=>group.origin && group.destination &&
    group.origin.toLowerCase()===person?.journeyOrigin?.name.toLowerCase() &&
    group.destination.toLowerCase()===person?.journeyDestination?.name.toLowerCase())
  const group = sets.find(g=>g.id===setId) ?? matched ?? sets.at(-1)
  const generated = person?.mark?.match(/^PRVLG-([0-9A-F]{8})$/i)
  const draft = group?.designs.find(d=>d.seed===seed)

  async function write(path,method,body) {
    working(true)
    fail('')
    notify('')
    try {
      const result = await dashboardRequest(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
      await refresh()
      if(method==='POST'){
        chooseSet(result.id)
        toggle(false)
        notify('Created 30 designs in '+result.name+'.')
      } else notify('Final emblem #'+result.seed+' assigned to '+person.fullName+' · '+route(person))
      choose(null)
    } catch(err) {fail(err.message)} finally {working(false)}
  }
  return <div className={s.page}>
    <header><h1>Emblems</h1><div>
      <button disabled={busy} onClick={()=>{fail('');refresh().catch(err=>fail(err.message))}}>Refresh</button>
      <button className={s.primary} onClick={()=>toggle(!creating)}>{creating?'Close form':'+ New set of 30'}</button>
    </div></header>
    {creating && <form className={s.form} onSubmit={event=>{
      event.preventDefault()
      write('emblems','POST',Object.fromEntries(new FormData(event.currentTarget)))
    }}>
      <label>Set name<input name="name" required maxLength={90} placeholder="Heritage 01"/></label>
      <label>Origin (optional)<input name="origin" defaultValue={person?.journeyOrigin?.name} maxLength={180}/></label>
      <label>Destination (optional)<input name="destination" defaultValue={person?.journeyDestination?.name} maxLength={180}/></label>
      <button disabled={busy} className={s.primary}>Generate 30 emblems</button>
    </form>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    <div className={e.workspace}>
      <aside>
        <input aria-label="Find a journey" placeholder="Name, email, city or ID" value={search} onChange={ev=>find(ev.target.value)}/>
        <label><input type="checkbox" checked={pending} onChange={ev=>filter(ev.target.checked)}/> Awaiting assignment ({people.filter(p=>!p.finalSeed).length})</label>
        <div className={e.list}>{rows.map(p=><button key={p.id} disabled={busy} aria-pressed={p.id===id} onClick={()=>{
          select(p.id);choose(null);chooseSet(null);notify('');fail('')
          history.replaceState(null,'','?journey='+p.id)
        }}>
          <b>{p.fullName} {p.lastName}</b><small>{p.email}</small>
          {route(p)}<small>{p.joined} · {p.finalSeed?'Final #'+p.finalSeed:'Awaiting assignment'}</small>
        </button>)}
        {!rows.length && <p>No matching journeys.</p>}</div>
      </aside>
      <div>
        {person ? <>
          <h2>{person.fullName} {person.lastName} · {route(person)}</h2>
          <p>{person.email} · {person.phone} · {person.location}</p>
          <small>Journey {person.id} · {person.journeyOrigin?.country} → {person.journeyDestination?.country}</small>
          <div className={e.compare}>
            <div>{generated && <EmblemArt seed={parseInt(generated[1],16)}/>}Generated<small>{person.mark}</small></div>
            <div>{person.finalSeed && <EmblemArt seed={-person.finalSeed}/>}Right shoulder<small>{person.finalSeed?'Final #'+person.finalSeed:'Pending'}</small></div>
            {draft && <div><EmblemArt seed={-draft.seed}/>Selected<small>#{draft.seed}</small></div>}
          </div>
        </> : <p>Select a journey to assign a right shoulder emblem.</p>}

        <div className={e.bar}>
          <select aria-label="Emblem set" value={group?.id ?? ''} onChange={ev=>{chooseSet(Number(ev.target.value));choose(null)}}>
            {sets.map(g=><option key={g.id} value={g.id}>{g.name} {g.origin || g.destination ? '· '+(g.origin||'Any')+' → '+(g.destination||'Any'):''}</option>)}
          </select>
          <button className={s.primary} disabled={busy||!person||!draft||person.finalSeed===seed}
            onClick={()=>write('emblems/'+person.id,'PUT',{seed,previous:person.finalSeed})}>
            {draft?'Assign #'+seed:'Choose a design'}</button>
        </div>
        <small>Applies to this journey and its pending orders. Prints in production stay locked.</small>
        <div className={e.grid}>
          {group?.designs.map(d=><button key={d.seed} aria-pressed={seed===d.seed} disabled={busy} onClick={()=>{choose(d.seed);notify('')}}>
            <EmblemArt seed={-d.seed}/><small>#{d.seed} {person?.finalSeed===d.seed?'· Final':''}</small>
            {PRINT_FAMILIES[(d.seed-1) % PRINT_FAMILIES.length]}
          </button>)}
        </div>
      </div>
    </div>
  </div>
}
