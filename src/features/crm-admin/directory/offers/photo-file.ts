import type { Photo } from '@/types/directory-offer'

export const galleryLimit = 30
const maxBytes = 8 * 1024 * 1024
const stillError = 'Choose a still JPG, PNG or WebP up to 8 MB.'

// Check the container before canvas can turn an animation into a still image.
function checkStill(type: string, bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  if (bytes.byteLength < 12) throw Error(stillError)
  if (type === 'image/jpeg' && view.getUint16(0) === 0xffd8) return
  if (
    type === 'image/webp' &&
    view.getUint32(0) === 0x52494646 && // RIFF
    view.getUint32(8) === 0x57454250 // WEBP
  ) {
    if (bytes.byteLength < 25) throw Error(stillError)
    if (view.getUint32(12) === 0x56503858 && (view.getUint8(20) & 2) !== 0)
      throw Error(stillError) // VP8X animation flag
    return
  }
  if (type === 'image/png' && view.getUint32(0) === 0x89504e47) {
    for (let i = 8; i + 12 <= bytes.byteLength; i += 12 + view.getUint32(i)) {
      const chunk = view.getUint32(i + 4)
      if (chunk === 0x6163544c) throw Error(stillError) // acTL
      if (chunk === 0x49444154) return // IDAT
    }
  }
  throw Error(stillError)
}

async function digest(bytes: ArrayBuffer) {
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('')
}

async function prepare(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  }).catch(() => {
    throw Error('Cannot read photo. Choose a valid JPG, PNG or WebP.')
  })
  const { width, height } = bitmap
  const pixels = width * height
  const canvas = document.createElement('canvas')
  try {
    if (pixels > 24_000_000)
      throw Error('Choose a still image up to 24 megapixels.')
    if (pixels <= 2_000_000) return file

    const scale = Math.min(
      Math.sqrt(1_600_000 / pixels),
      2048 / Math.max(width, height)
    )
    canvas.width = Math.max(1, Math.floor(width * scale))
    canvas.height = Math.max(1, Math.floor(height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('Cannot resize photo. Choose a smaller file.')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.9)
    )
    if (!blob?.size || blob.size > maxBytes)
      throw Error('Cannot resize photo. Choose a smaller file.')
    const extension = blob.type === 'image/webp' ? '.webp' : '.png'
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + extension, {
      type: blob.type,
    })
  } finally {
    bitmap.close()
    canvas.width = 0
    canvas.height = 0
  }
}

export async function localPhoto(source: File): Promise<Photo> {
  if (source.size > maxBytes) throw Error(stillError)
  const bytes = await source.arrayBuffer()
  checkStill(source.type, bytes)
  const file = await prepare(source)
  if (file === source) return { file, digest: await digest(bytes) }
  return {
    file,
    digest: await digest(await file.arrayBuffer()),
    source_digest: await digest(bytes),
  }
}
