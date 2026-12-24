// Coordinates match the 200 × 310 rail artwork. The original photos span
// roughly x=2..198, with the collar at y=35 and the hem near y=264.
export function measureRailPhoto(pixels: Uint8ClampedArray, width: number, height: number) {
  let left = width, right = -1, top = height, bottom = -1
  // Solid studio backgrounds have no alpha outline. Use their colour only
  // for hook detection, never for cropping or altering the customer's photo.
  const opaque = [0, width - 1, width * (height - 1), width * height - 1]
    .every(index => pixels[index * 4 + 3] > 250)
  const spans = new Int32Array(height)
  for (let y = 0; y < height; y++) {
    let first = width, last = -1
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4
      if (pixels[offset + 3] < 40) continue
      if (opaque && Math.max(
        Math.abs(pixels[offset] - pixels[0]),
        Math.abs(pixels[offset + 1] - pixels[1]),
        Math.abs(pixels[offset + 2] - pixels[2]),
      ) < 18) continue
      first = Math.min(first, x)
      last = x
    }
    if (last < first) continue
    spans[y] = last - first + 1
    left = Math.min(left, first)
    right = Math.max(right, last)
    top = Math.min(top, y)
    bottom = y
  }
  if (right < left && !opaque) return null
  const w = opaque ? width : right - left + 1, h = opaque ? height : bottom - top + 1
  // A narrow hook above the shoulders means the image has its own hanger.
  const shoulders = spans.findIndex(span => span >= w * 0.18)
  const hasHanger = shoulders - top >= h * 0.07
  if (opaque && hasHanger) return null
  if (opaque) { left = 0; top = 0 }
  const collar = hasHanger ? 0 : 35
  const scale = Math.min(196 / w, (264 - collar) / h)
  return {
    addHanger: !hasHanger,
    style: {
      left: (100 - (left + w / 2) * scale) / 2 + '%',
      top: (collar - top * scale) / 310 * 100 + '%',
      width: width * scale / 2 + '%',
      height: height * scale / 310 * 100 + '%',
    },
  }
}

export function readRailPhoto(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const ratio = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight))
  canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
  const context = canvas.getContext('2d')
  if (!context) return null
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return measureRailPhoto(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
}
