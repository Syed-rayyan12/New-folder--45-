import { createHash } from 'node:crypto'
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { HttpError, type Handler } from '@/backend/http'

const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const imageTypes = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const
type ImageExtension = keyof typeof imageTypes

let storage: { client: S3Client; bucket: string } | undefined
function getStorage() {
  if (storage) return storage
  const accountId = process.env.R2_ACCOUNT_ID?.trim()
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim()
  const bucket = process.env.R2_BUCKET_NAME?.trim()
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) throw new HttpError(503, 'Image storage is not configured.')
  storage = {
    bucket,
    client: new S3Client({
      region: 'auto', endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
      requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
    }),
  }
  return storage
}

async function readImage(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) throw new HttpError(400, 'Choose an image to upload.')
  const chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > MAX_IMAGE_BYTES) {
      await reader.cancel()
      throw new HttpError(413, 'Images must be 10 MB or smaller.')
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks, length)
}

function imageExtension(bytes: Buffer): ImageExtension {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png'
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  throw new HttpError(415, 'Choose a JPEG, PNG or WebP image.')
}

export const productMediaPath = /^\/api\/media\/products\/[a-f0-9]{64}\.(jpg|png|webp)$/

export const uploadProductMedia: Handler = async request => {
  const { client, bucket } = getStorage()
  const bytes = await readImage(request)
  const extension = imageExtension(bytes)
  const contentType = imageTypes[extension]
  if (request.headers.get('content-type') !== contentType) throw new HttpError(415, 'The image type does not match its contents.')
  const filename = `${createHash('sha256').update(bytes).digest('hex')}.${extension}`
  try {
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: `products/${filename}`, Body: bytes, ContentType: contentType }))
  } catch (error) {
    console.error('R2 product image upload failed', error instanceof Error ? error.name : 'Unknown error')
    throw new HttpError(503, 'Image upload failed. Check the storage configuration and try again.')
  }
  return { url: `/api/media/products/${filename}` }
}

export const readProductMedia: Handler = async (_, [filename]) => {
  if (!productMediaPath.test(`/api/media/products/${filename}`)) throw new HttpError(404, 'Image not found.')
  const { client, bucket } = getStorage()
  try {
    const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: `products/${filename}` }))
    if (!result.Body) throw new HttpError(404, 'Image not found.')
    const extension = filename.slice(filename.lastIndexOf('.') + 1) as ImageExtension
    return new Response(result.Body.transformToWebStream(), { headers: {
      'Content-Type': imageTypes[extension], 'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=86400, immutable',
    } })
  } catch (error) {
    if (error instanceof HttpError) throw error
    if (error instanceof Error && ['NoSuchKey', 'NotFound'].includes(error.name)) throw new HttpError(404, 'Image not found.')
    console.error('R2 product image read failed', error instanceof Error ? error.name : 'Unknown error')
    throw new HttpError(503, 'Image storage is temporarily unavailable.')
  }
}
