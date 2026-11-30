export type PickedPhoto = {
    uri: string;
    base64?: string | null;
    mimeType?: string | null;
  };
  
  export function bytesFromBase64(base64: string): ArrayBuffer {
    const clean = base64.replace(/^data:.*?;base64,/, '');
    const binary = globalThis.atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes.buffer;
  }
  
  export function isImageBytes(bytes: ArrayBuffer) {
    const view = new Uint8Array(bytes);
    if (view.length < 12) return false;
    const jpeg = view[0] === 0xff && view[1] === 0xd8;
    const png = view[0] === 0x89 && view[1] === 0x50 && view[2] === 0x4e && view[3] === 0x47;
    const gif = view[0] === 0x47 && view[1] === 0x49 && view[2] === 0x46;
    const webp = view[0] === 0x52 && view[1] === 0x49 && view[2] === 0x46 && view[3] === 0x46;
    return jpeg || png || gif || webp;
  }
  
  export function extensionFor(mimeType?: string | null, bytes?: ArrayBuffer) {
    if (mimeType?.includes('png')) return 'png';
    if (mimeType?.includes('webp')) return 'webp';
    if (mimeType?.includes('gif')) return 'gif';
    if (bytes && new Uint8Array(bytes)[0] === 0x89) return 'png';
    return 'jpg';
  }
  
  export async function photoBytes(photo: PickedPhoto): Promise<ArrayBuffer> {
    if (photo.base64) return bytesFromBase64(photo.base64);
    if (photo.uri.startsWith('data:')) {
      const comma = photo.uri.indexOf(',');
      if (comma >= 0) return bytesFromBase64(photo.uri.slice(comma + 1));
    }
    const response = await fetch(photo.uri);
    if (!response.ok) throw new Error('Could not read the photo.');
    return response.arrayBuffer();
  }
  