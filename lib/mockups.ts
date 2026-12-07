export type MockupAsset = {
  id: string
  name: string
  src: string
  width?: number
  height?: number
  bounds?: [number, number, number, number]
  frontPrint?: {left:number;top:number;width:number}
  backSrc?: string
  tintGain?: number
  modelSrc?: string
}

export const DEFAULT_MOCKUPS: MockupAsset[] = [
  { id:'original-tshirt', name:'Your T-Shirt', src:'/images/t-shirt-obj/t-shirt.webp', modelSrc:'/images/t-shirt-obj/t-shirt.glb?v=6', frontPrint:{left:61,top:39,width:19}, tintGain:2 },
  { id:'original-hoodie', name:'Your Hoodie', src:'/images/hoodie-obj/hoodie.webp', backSrc:'/images/hoodie-obj/hoodie-back.webp', modelSrc:'/images/hoodie-obj/hoodie.glb?v=6', frontPrint:{left:50,top:61,width:12}, tintGain:2 },
  { id:'original-long-sleeve', name:'Your Sweater', src:'/images/sweater-obj/sweater.webp', modelSrc:'/images/sweater-obj/sweater.glb?v=6', frontPrint:{left:61,top:39,width:19}, tintGain:2 },
]

export const GARMENT_COLORS = [
  { name:'Original', value:'original' }, { name:'Onyx', value:'#171b19' },
  { name:'Chalk', value:'#eeeae1' }, { name:'Stone', value:'#9a9b92' },
  { name:'Forest', value:'#355644' }, { name:'Heritage Green', value:'#67F163' },
  { name:'Midnight', value:'#22344a' }, { name:'Burgundy', value:'#612e39' },
  { name:'Clay', value:'#9a6c52' }, { name:'Sand', value:'#c1ad89' },
] as const
