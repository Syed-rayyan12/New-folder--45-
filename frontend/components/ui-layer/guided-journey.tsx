'use client'

import { clearJourneyDraft, submitCustomerJourney } from '@/lib/customer-journey'
import { requireCustomer } from '@/components/auth/customer-menu'

import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, ArrowUpRight, MapPin, X } from 'lucide-react'
import { getLocation, originCountryCode, type LocationId } from '@/lib/locations'
import { LocationPicker } from './location-picker'
import { greatCircleKm } from '@/lib/geo'
import { useJourney } from '@/lib/store'

function JourneyPrompt({ canReveal, onHide }: { canReveal: boolean; onHide: () => void }) {
  const { journeyStep: step, origin, destination, countrySeed, selectLocation, restart, saveClientProfile, clientLocation, reducedMotion } = useJourney()
  const [custom, setCustom] = useState(false)
  const [error, setError] = useState('')
  const [countries, setCountries] = useState<{ code: string; name: string; iso2: string }[]>([])
  const heading = useRef<HTMLHeadingElement>(null)
  const from = origin ? getLocation(origin) : null
  const to = destination ? getLocation(destination) : null
  const asking = step === 'origin' || step === 'destination'
  const first = step === 'origin'
  const connected = step === 'connected'
  const number = first ? '01' : connected ? '03' : '02'
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    if (!custom || !first || countries.length) return
    const controller = new AbortController()
    fetch('/locations/countries.json', { signal: controller.signal })
      .then(response => { if (!response.ok) throw Error(); return response.json() })
      .then(rows => setCountries(rows.filter((country: { iso2: string }) => country.iso2 !== 'IL')))
      .catch(() => { if (!controller.signal.aborted) setError('Countries could not load. Use the location search or reopen this form.') })
    return () => controller.abort()
  }, [custom, first, countries.length])
  const choose = (id: LocationId) => {
    selectLocation(id)
  }
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') ?? '').trim()
    const lat = Number(data.get('lat')), lng = Number(data.get('lng'))
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { setError('Enter a name and valid latitude and longitude.'); return }
    const country = countries.find(item => item.code === data.get('country'))
    if (first && !country) { setError('Choose your country of origin.'); return }
    choose(country ? `place:${lat}:${lng}:${encodeURIComponent(name)}:${encodeURIComponent(country.name)}:${country.code}` :
      `custom:${lat}:${lng}:${encodeURIComponent(name)}`)
  }
  const [savingJourney, setSavingJourney] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  useEffect(() => {
    if (!connected || !origin || !destination) return
    let cancelled = false
    setSubmitted(false)
    setSavingJourney(true)
    submitCustomerJourney(origin, destination).then(result => {
      if (cancelled) return
      setSubmitted(Boolean(result))
      if (result) useJourney.setState({ countrySeed: result.seed })
    }).catch(error => { if (!cancelled) setError(error.message) })
      .finally(() => { if (!cancelled) setSavingJourney(false) })
    return () => { cancelled = true }
  }, [connected, origin, destination])
  useEffect(() => {
    if (!submitted || !origin) return
    const code = originCountryCode(getLocation(origin))
    if (!code) return
    const refresh = () => fetch('/api/heritage/emblems/' + code, { cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(result => { if (result && useJourney.getState().origin === origin) useJourney.setState({ countrySeed: result.seed }) }).catch(() => {})
    const timer = window.setInterval(refresh, 5000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [submitted, origin])
  async function continueJourney() {
    if (savingJourney || !origin || !destination || !await requireCustomer()) return
    setSavingJourney(true)
    setError('')
    try {
      const result = await submitCustomerJourney(origin, destination)
      if (!result) return
      setSubmitted(true)
      useJourney.setState({ countrySeed: result.seed })
      if (!result.seed || !canReveal) return
      const response = await fetch('/api/customer/profile', { cache: 'no-store' })
      if (!response.ok) throw Error('Could not load your profile.')
      const profile = await response.json()
      await saveClientProfile({
        fullName: profile.firstName,
        lastName: profile.lastName,
        email: profile.email,
        phone: profile.phone,
        location: getLocation(destination).name,
      })
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not continue your journey.')
    } finally { setSavingJourney(false) }
  }
  const coordinate = (location: NonNullable<typeof from>) => `${Math.abs(location.lat).toFixed(4)}° ${location.lat >= 0 ? 'N' : 'S'} / ${Math.abs(location.lng).toFixed(4)}° ${location.lng >= 0 ? 'E' : 'W'}`
  return <motion.section className={`journey-prompt ${asking ? 'is-question' : 'is-statement'}${connected ? ' is-connected' : ''}`}
    aria-labelledby="journey-question" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="journey-prompt-top"><span>{number} / 03 <i />{first ? 'YOUR BEGINNING' : connected ? 'YOUR CONNECTION' : 'YOUR NOW'}</span><button type="button" onClick={onHide} aria-label="Hide question and explore the map"><X size={15} /></button></div>
    {asking ? <>
      <h1 id="journey-question" ref={heading} tabIndex={-1}>{first ? 'Where does your story begin?' : 'Where are you now?'}</h1>
      <p className="journey-prompt-description">{first ? 'Choose the place you carry with you.' : `From ${from?.name ?? 'your beginning'}, to a new chapter.`}</p>
      {!first && from && <div className="journey-selected-place"><MapPin size={17}/><div><small>YOUR BEGINNING</small><strong>{from.name}</strong><span>{from.country === from.name ? 'Country point' : from.country}</span><p className="journey-coordinate-readout">{coordinate(from)}</p></div></div>}
      {!custom && <><label className="journey-input-label" htmlFor="journey-place">{first ? 'Your first location' : 'Your second location'}</label><LocationPicker excludeId={null} onChoose={id => id === 'custom' ? setCustom(true) : choose(id)} /><button type="button" className="journey-text-action" onClick={() => setCustom(true)}>Or enter exact coordinates <ArrowUpRight size={12} /></button></>}
      {custom && <form className="journey-coordinate-form" onSubmit={add}>
        {first && <label>Country of origin<select name="country" required defaultValue=""><option value="">Choose a country</option>
          {countries.map(country => <option value={country.code} key={country.iso2}>{country.name}</option>)}
        </select></label>}
        <label>Location name<input name="name" placeholder="Name your place" required maxLength={70} autoFocus /></label>
        <div><label>Latitude<input name="lat" type="number" step="any" min="-90" max="90" placeholder="−90 to 90" required /></label><label>Longitude<input name="lng" type="number" step="any" min="-180" max="180" placeholder="−180 to 180" required /></label></div>
        <div className="journey-actions"><button type="submit" className="journey-next">Use this place <ArrowRight size={15} /></button><button type="button" className="journey-text-action" onClick={() => { setCustom(false); setError('') }}>Choose from the map</button></div>
      </form>}
      {!first&&clientLocation&&<button type="button" className="journey-text-action" onClick={()=>choose(`custom:${clientLocation.lat}:${clientLocation.lng}:${encodeURIComponent(clientLocation.name||'Current location')}`)}>Use my current location <ArrowUpRight size={12}/></button>}
      <p className="journey-map-hint">You can also select a dot on the map.</p>
      {error && <p className="journey-error" role="alert">{error}</p>}
    </> : <>
      <h2 id="journey-question" ref={heading} tabIndex={-1} className="journey-statement-title">Your connected story.</h2>
      <div className="journey-place-statements">{[from,to].filter((place):place is NonNullable<typeof from>=>Boolean(place)).map((place,index)=><article key={index}><small>{index===0?'YOUR BEGINNING':'YOUR NOW'}</small><h3>{place.name}</h3><span>{place.country === place.name ? 'Country point' : place.country}</span><p className="journey-coordinate-readout">{coordinate(place)}</p></article>)}</div>
      <p className="journey-map-hint">Hover over a coordinate point to read its story.</p>
      {connected && from && to && <p className="journey-distance">{Math.round(greatCircleKm(from,to)).toLocaleString()} KM CONNECTED</p>}
      <div className="journey-actions">
        <button type="button" className="journey-next" disabled={savingJourney || (submitted && (!canReveal || !countrySeed))} onClick={() => void continueJourney()}>{savingJourney ? "Saving locations..." : submitted ? countrySeed ? "Reveal sacred emblem" : "Awaiting emblem assignment" : "Submit locations"} <ArrowUpRight size={16} /></button>
        {submitted && !countrySeed && <p>Your locations are saved. An administrator will assign your heritage emblem.</p>}
        {error && <p role="alert">{error}</p>}
        <button type="button" className="journey-text-action" onClick={() => { clearJourneyDraft(); restart() }}>Start a new journey</button>
      </div>
    </>}
  </motion.section>
}

export function GuidedJourney({ canReveal }: { canReveal: boolean }) {
  const step = useJourney(s => s.journeyStep)
  const origin = useJourney(s => s.origin)
  const destination = useJourney(s => s.destination)
  const [hidden, setHidden] = useState(false)
  useEffect(() => { setHidden(false) }, [step, origin, destination])
  return <><AnimatePresence mode="wait">{!hidden && <JourneyPrompt key={`${step}-${origin}-${destination}`} canReveal={canReveal} onHide={() => setHidden(true)} />}</AnimatePresence>
    {hidden && <button type="button" className="journey-resume" onClick={() => setHidden(false)}>{step === 'connected' ? 'Your connected story' : 'Continue your story'} <ArrowRight size={14} /></button>}
  </>
}
