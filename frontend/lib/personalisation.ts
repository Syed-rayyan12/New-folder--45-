import { z } from 'zod'
import { DEFAULT_MOCKUPS, GARMENT_COLORS } from './mockups'

export const AUDIENCES = ['Men', 'Women', 'Children'] as const
export const GARMENT_TYPES = ['Hoodies', 'T-shirts', 'Sweatshirts', 'Bottoms'] as const
export const FITS = ['Regular', 'Relaxed'] as const
export const ADULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const
export const CHILD_SIZES = ['4–5 years', '6–7 years', '8–9 years', '10–11 years', '12–13 years'] as const

export const CUSTOM_TEMPLATE_IDS = {
  Hoodies: 'custom-hoodie',
  'T-shirts': 'custom-t-shirt',
  Sweatshirts: 'custom-sweater',
  Bottoms: 'custom-bottoms',
} as const

export const PERSONALISED_GARMENTS = {
  Hoodies: { name: 'Hoodie', styles: ['Pullover'], priceCents: 8800, asset: DEFAULT_MOCKUPS[1] },
  'T-shirts': { name: 'T-shirt', styles: ['Crew neck'], priceCents: 4800, asset: DEFAULT_MOCKUPS[0] },
  Sweatshirts: { name: 'Sweater', styles: ['Crew neck'], priceCents: 7800, asset: DEFAULT_MOCKUPS[2] },
  Bottoms: { name: 'Joggers', styles: ['Cuffed'], priceCents: 5800,
    asset: { id: 'joggers', name: 'Your Joggers', src: '', modelSrc: '/images/joggers.glb' } },
} as const

const ink = z.string().regex(/^#[0-9a-f]{6}$/i).transform(value => value.toLowerCase())
export const personalisationSchema = z.object({
  journeyId: z.uuid().optional(),
  visitId: z.uuid().optional(),
  audience: z.enum(AUDIENCES),
  garment: z.enum(GARMENT_TYPES),
  style: z.string(),
  fit: z.enum(FITS),
  size: z.enum([...ADULT_SIZES, ...CHILD_SIZES]),
  color: z.literal('original').or(ink),
  emblemSeed: z.number().int().nonnegative(),
  emblemColor: ink,
  backDesign: z.enum(['prvlg', 'monogram', 'none']),
  frontDesign: z.enum(['prvlg', 'monogram']).optional(),
  includeEmblem: z.boolean().default(true),
  logoColor: ink,
  monogramColor: ink,
}).refine(item => {
  const styles: readonly string[] = PERSONALISED_GARMENTS[item.garment].styles
  const sizes: readonly string[] = item.audience === 'Children' ? CHILD_SIZES : ADULT_SIZES
  return styles.includes(item.style) && sizes.includes(item.size)
    && (!item.includeEmblem || Boolean(item.journeyId && item.visitId))
    && (item.backDesign === 'none' ? Boolean(item.frontDesign) : item.frontDesign !== item.backDesign)
})

export type Personalisation = z.infer<typeof personalisationSchema>

export function personalisationColorName(color: string) {
  return GARMENT_COLORS.find(swatch => swatch.value.toLowerCase() === color.toLowerCase())?.name ?? color.toUpperCase()
}
