import { Texture, TextureLoader } from 'three'

/** Retry an optimized Earth map with the original local asset if loading fails. */
export class LocalTextureLoader extends TextureLoader {
  override load(
    url: string,
    onLoad?: (texture: Texture<HTMLImageElement>) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ): Texture<HTMLImageElement> {
    const fallback = /^\/images\/earth\/earth-(2048|4096)\.jpg$/.test(url)
      ? '/images/earth/earth.jpg'
      : null
    return super.load(url, onLoad, onProgress, (error) => {
      if (fallback) super.load(fallback, onLoad, onProgress, onError)
      else onError?.(error)
    })
  }
}
