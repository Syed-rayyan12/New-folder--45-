import { create } from 'zustand'
import type { ClientCoordinates } from './client-location'
import type { ClientProfile,ClientLocationSource } from './client-profile'
import { getLocation, originCountryCode, type LocationId } from './locations'
import { wrapGarment, type WorldSection } from './garment-world'
import { GALAXY_BACKGROUNDS } from './galaxy-backgrounds'
import type { MapView } from './geo'
import { journeySelection, type JourneyStep } from './journey-flow'
import { createVisitorId, saveJourneyMark, saveJourneyPlaces, saveWishlist } from './visitor-api'

export type Stage = 'intro' | 'network' | 'q1' | 'q2' | 'reveal' | 'rail' | 'garment' | 'world'
export type Lighting = 'day' | 'night'

export const STAGES: readonly Stage[] = ['intro', 'network', 'q1', 'q2', 'reveal', 'rail', 'garment', 'world']

export const STAGE_LABELS: Record<Stage, string> = {
  intro: 'Entry',
  network: 'Network',
  q1: 'Origin',
  q2: 'Continuation',
  reveal: 'Your mark',
  rail: 'Explore the rail',
  garment: 'The garment',
  world: 'World',
}

type JourneyState = {
  clientLocation: ClientCoordinates|null
  setClientLocation: (location:ClientCoordinates)=>void
  clientProfile: ClientProfile|null
  profileLocationSource:ClientLocationSource|null
  profileOpen:boolean
  requestEmblem:()=>void
  closeProfile:()=>void
  saveClientProfile:(profile:ClientProfile,locationSource?:ClientLocationSource,consent?:boolean)=>Promise<void>
  journeyId: string | null
  journeySaveError: string
  retryJourneySave: () => void
  mockupId: string
  mockupColor: string
  backDesign: 'prvlg' | 'monogram' | 'none'
  setBackDesign: (design: 'prvlg' | 'monogram' | 'none') => void
  frontDesign: 'prvlg' | 'monogram'
  includeEmblem: boolean
  backDesignColor: string
  setBackDesignColor: (color: string) => void
  brandMonogramColor: string
  setBrandMonogramColor: (color: string) => void
  monogramColor: string
  setMonogramColor: (color: string) => void
  setMockup: (id: string) => void
  setMockupColor: (color: string) => void
  journeyStep: JourneyStep
  editJourney: (kind: 'origin' | 'destination') => void
  mapView: MapView
  setMapView: (view: MapView) => void
  zoomCommand: { action: 'in' | 'out' | 'reset'; sequence: number }
  zoomMap: (action: 'in' | 'out' | 'reset') => void
  editorOpen: boolean
  ready: boolean
  stage: Stage
  origin: LocationId | null
  destination: LocationId | null
  hovered: LocationId | null
  lighting: Lighting
  reducedMotion: boolean
  isMobile: boolean
  emblemReady: boolean
  emblemSeed: number
  countrySeed: number | null
  emblemGeneration: number
  backgroundId: string
  backgroundStatus: 'ready' | 'loading' | 'error'
  setBackground: (id: string) => void
  setBackgroundStatus: (status: 'ready' | 'loading' | 'error') => void
  garmentIndex: number
  worldSection: WorldSection
  completeEmblem: () => void
  selectGarment: (index: number) => void
  setWorldSection: (section: WorldSection) => void
  setReady: () => void
  setStage: (stage: Stage) => void
  selectLocation: (id: LocationId) => void
  setHovered: (id: LocationId | null) => void
  setLighting: (lighting: Lighting) => void
  setEnvironment: (env: { reducedMotion: boolean; isMobile: boolean }) => void
  restart: () => void
}

export const useJourney = create<JourneyState>((set, get) => ({
  clientLocation:null,
  setClientLocation:(clientLocation)=>set({clientLocation}),
  clientProfile:null,
  profileLocationSource:null,
  profileOpen:false,
  journeyId: null,
  journeySaveError: '',
  retryJourneySave: () => {
    const { journeyId, origin, destination, emblemReady, emblemSeed } = get()
    if (!journeyId || !origin) return
    const save = emblemReady
      ? saveJourneyMark(journeyId, emblemSeed)
      : saveJourneyPlaces(journeyId, origin, destination)
    void save.then(
      () => { if (get().journeyId === journeyId) set({ journeySaveError: '' }) },
      () => { if (get().journeyId === journeyId) set({ journeySaveError: emblemReady ? 'Your emblem could not be saved.' : 'Your locations could not be saved.' }) },
    )
  },
  requestEmblem: () => {
    const state = get()
    if (!state.origin || !state.destination || state.journeyStep !== 'connected') return
    set({ profileOpen: true })
  },
  closeProfile:()=>set({profileOpen:false}),
  saveClientProfile: async (clientProfile, profileLocationSource = 'manual', consent = false) => {
    const { journeyId, origin, destination } = get()
    if (!journeyId || !origin || !destination) throw new Error('Choose both locations first.')
    await saveWishlist(journeyId, origin, destination, clientProfile, profileLocationSource, consent)
    const current = get()
    if (current.journeyId !== journeyId || current.origin !== origin || current.destination !== destination) return
    set({ clientProfile, profileLocationSource, profileOpen: false, journeySaveError: '' })
    current.setStage('reveal')
  },
  mockupId: 'original-tshirt',
  mockupColor: '#171b19',
  backDesign: 'prvlg',
  frontDesign: 'monogram',
  includeEmblem: true,
  setBackDesign: (backDesign) => set(state => ({
    backDesign,
    frontDesign: backDesign === 'none' ? state.frontDesign : backDesign === 'prvlg' ? 'monogram' : 'prvlg',
  })),
  backDesignColor: '#f2f0e8',
  setBackDesignColor: (backDesignColor) => set({backDesignColor}),
  brandMonogramColor: '#f2f0e8',
  setBrandMonogramColor: (brandMonogramColor) => set({brandMonogramColor}),
  monogramColor: '#63ff34',
  setMonogramColor: (monogramColor) => set({monogramColor}),
  setMockup: (mockupId) => set({mockupId}),
  setMockupColor: (mockupColor) => set({mockupColor}),
  journeyStep: 'origin',
  editJourney: (kind) => set(s => ({ journeyStep: kind === 'destination' && s.origin ? 'destination' : 'origin', stage: kind === 'destination' && s.origin ? 'q2' : 'q1', hovered: null })),
  mapView: 'globe',
  setMapView: (mapView) => set({ mapView, hovered: null }),
  zoomCommand: { action: 'in', sequence: 0 },
  zoomMap: (action) => set(s => ({ zoomCommand: { action, sequence: s.zoomCommand.sequence + 1 } })),
  editorOpen: false,
  ready: false,
  stage: 'intro',
  origin: null,
  destination: null,
  hovered: null,
  lighting: 'night',
  reducedMotion: false,
  isMobile: false,
  emblemReady: false,
  emblemSeed: 0,
  countrySeed: null,
  emblemGeneration: 0,
  backgroundId: GALAXY_BACKGROUNDS[0].id,
  backgroundStatus: 'ready',
  setBackground: (id) => {
    if (id !== get().backgroundId && GALAXY_BACKGROUNDS.some(background => background.id === id)) set({ backgroundId: id, backgroundStatus: 'loading' })
  },
  setBackgroundStatus: (backgroundStatus) => set({ backgroundStatus }),
  garmentIndex: 0,
  worldSection: 'Collection',
  completeEmblem: () => {
    if (get().stage !== 'reveal' || get().emblemReady) return
    set({ emblemReady: true })
    get().retryJourneySave()
  },
  selectGarment: (index) => set({ garmentIndex: wrapGarment(index) }),
  setWorldSection: (worldSection) => set({ worldSection }),
  setReady: () => set({ ready: true }),
  setStage: (stage) => {
    if (stage === 'reveal' && get().journeyStep !== 'connected') return
    if (stage === 'reveal' && !get().clientProfile) {get().requestEmblem();return}
    if ((stage === 'reveal' || stage === 'rail' || stage === 'garment') && (!get().origin || !get().destination)) return
    const current = get()
    const creating = stage === 'reveal' && current.stage !== 'reveal'
    const emblemSeed = creating ? current.countrySeed ?? 0 : current.emblemSeed
    set({ stage, hovered: null, ...(creating ? { emblemSeed, includeEmblem: Boolean(emblemSeed), emblemGeneration:current.emblemGeneration+1, emblemReady: false, garmentIndex: 0, worldSection: 'Collection' as const } : {}) })
  },
  selectLocation: (id) => {
    const s = get()
    if (s.stage === 'reveal' || s.stage === 'rail' || s.stage === 'garment' || s.stage === 'world') return
    const selection = journeySelection(s.journeyStep, id, s.origin)
    if (selection) {
      const newJourney = Boolean(s.clientProfile)
      const journeyId = newJourney || !s.journeyId ? createVisitorId() : s.journeyId
      set({
        ...selection, hovered: null, journeyId, emblemReady: false, journeySaveError: '',
        ...(newJourney ? { clientProfile: null, profileLocationSource: null } : {}),
      })
      get().retryJourneySave()
      if (s.journeyStep === 'origin') {
        const code = originCountryCode(getLocation(id))
        set({ countrySeed: null })
        if (/^[A-Z]{3}$/.test(code)) {
          void fetch('/api/heritage/emblems/' + code, { cache: 'no-store' })
            .then(response => response.ok ? response.json() : { seed: null })
            .then(({ seed }) => { if (get().origin === id) set({ countrySeed: seed }) })
            .catch(() => {})
        }
      }
    }
  },
  setHovered: (hovered) => set({ hovered }),
  setLighting: (lighting) => set({ lighting }),
  setEnvironment: (env) => set(env),
  restart: () => set({ profileOpen:false, clientProfile: null, profileLocationSource: null, journeyId: null, journeySaveError: '', mapView: 'globe', editorOpen: false, journeyStep: 'origin', stage: 'q1', origin: null, destination: null, hovered: null, lighting: 'night', countrySeed: null, emblemReady: false, garmentIndex: 0, worldSection: 'Collection' }),
}))
