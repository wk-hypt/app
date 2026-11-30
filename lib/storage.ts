import { supabase } from './supabase'

export type PickedPhoto = {
  uri: string
  base64?: string | null
  mimeType?: string | null
}

const ROAD_TAX = 'road_tax'
const ZONE_PHOTOS = 'zone_photos'

export function bytesFromBase64(base64: string): ArrayBuffer {
  const clean = base64.replace(/^data:.*?;base64,/, '')
  const binary = globalThis.atob(clean)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes.buffer
}

export function isImageBytes(bytes: ArrayBuffer) {
  const view = new Uint8Array(bytes)
  if (view.length < 12) return false
  const jpeg = view[0] === 0xff && view[1] === 0xd8
  const png = view[0] === 0x89 && view[1] === 0x50 && view[2] === 0x4e && view[3] === 0x47
  const gif = view[0] === 0x47 && view[1] === 0x49 && view[2] === 0x46
  const webp = view[0] === 0x52 && view[1] === 0x49 && view[2] === 0x46 && view[3] === 0x46
  return jpeg || png || gif || webp
}

export function extensionFor(mimeType?: string | null, bytes?: ArrayBuffer) {
  if (mimeType?.includes('png')) return 'png'
  if (mimeType?.includes('webp')) return 'webp'
  if (mimeType?.includes('gif')) return 'gif'
  if (bytes && new Uint8Array(bytes)[0] === 0x89) return 'png'
  return 'jpg'
}

export async function photoBytes(photo: PickedPhoto): Promise<ArrayBuffer> {
  if (photo.base64) return bytesFromBase64(photo.base64)
  if (photo.uri.startsWith('data:')) {
    const comma = photo.uri.indexOf(',')
    if (comma >= 0) return bytesFromBase64(photo.uri.slice(comma + 1))
  }
  const response = await fetch(photo.uri)
  if (!response.ok) throw new Error('Could not read the photo.')
  return response.arrayBuffer()
}

async function putPublic(bucket: string, path: string, bytes: ArrayBuffer, contentType: string, upsert: boolean) {
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType, upsert })
  if (error) throw error
  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  if (!data.publicUrl) throw new Error('The photo was uploaded, but its address is missing.')
  return data.publicUrl
}

export async function uploadRoadTax(studentId: string, photo: PickedPhoto) {
  const bytes = await photoBytes(photo)
  if (!isImageBytes(bytes)) throw new Error('Could not read the road tax photo. Please choose it again.')
  const ext = extensionFor(photo.mimeType, bytes)
  return putPublic(ROAD_TAX, `road-tax/${studentId}/${Date.now()}.${ext}`, bytes, photo.mimeType ?? 'image/jpeg', true)
}

export async function uploadZonePhoto(zoneId: string, photo: PickedPhoto) {
  const bytes = await photoBytes(photo)
  if (!isImageBytes(bytes)) throw new Error('Could not read the zone photo. Please choose it again.')
  const ext = extensionFor(photo.mimeType, bytes)
  return putPublic(ZONE_PHOTOS, `zones/${zoneId}-${Date.now()}.${ext}`, bytes, photo.mimeType ?? 'image/jpeg', false)
}

export function objectPath(value: unknown, bucket: string) {
  const raw = typeof value === 'string' ? value : ''
  const marker = `/${bucket}/`
  const index = raw.indexOf(marker)
  if (index === -1) return null
  return decodeURIComponent(raw.slice(index + marker.length).split('?')[0])
}

export async function removeObjects(bucket: string, paths: string[]) {
  const unique = [...new Set(paths.filter(Boolean))]
  if (!unique.length) return
  await supabase.storage.from(bucket).remove(unique)
}

export async function listFolder(bucket: string, folder: string) {
  const listed = await supabase.storage.from(bucket).list(folder)
  if (listed.error) return []
  return listed.data.map((file) => `${folder}/${file.name}`)
}

export const buckets = { roadTax: ROAD_TAX, zonePhotos: ZONE_PHOTOS }
