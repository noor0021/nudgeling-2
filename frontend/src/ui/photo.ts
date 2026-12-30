/** Makes a photo small enough to send, and leaves out everything hidden in the file, like the place. */
export async function shrink(file: File): Promise<{ type: string; data: string; url: string } | null> {
  try {
    const picture = await createImageBitmap(file)
    const k = Math.min(1, 1400 / Math.max(picture.width, picture.height))
    const c = document.createElement('canvas')
    c.width = Math.round(picture.width * k)
    c.height = Math.round(picture.height * k)
    c.getContext('2d')!.drawImage(picture, 0, 0, c.width, c.height)
    for (const quality of [0.8, 0.6, 0.4]) {
      const url = c.toDataURL('image/jpeg', quality)
      const data = url.slice(url.indexOf(',') + 1)
      if (data.length < 1_300_000) return { type: 'image/jpeg', data, url }
    }
    return null
  } catch {
    return null
  }
}
