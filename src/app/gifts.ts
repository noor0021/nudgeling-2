/** Things for Biscuit to wear. They come with the bones, and are never taken away. */
export const GIFTS = [
  { id: 'bow', name: 'Bow tie', at: 1 },
  { id: 'bandana', name: 'Bandana', at: 3 },
  { id: 'shades', name: 'Sunglasses', at: 5 },
  { id: 'glasses', name: 'Reading glasses', at: 8 },
  { id: 'scarf', name: 'Woolly scarf', at: 11 },
  { id: 'beanie', name: 'Beanie', at: 15 },
  { id: 'headphones', name: 'Headphones', at: 18 },
  { id: 'boots', name: 'Rain boots', at: 21 },
  { id: 'flower', name: 'Flower crown', at: 24 },
  { id: 'pack', name: 'Backpack', at: 28 },
  { id: 'frog', name: 'Frog hat', at: 32 },
  { id: 'jumper', name: 'Stripy jumper', at: 36 },
  { id: 'cap', name: 'Graduation cap', at: 40 },
  { id: 'crown', name: 'Crown', at: 45 },
  { id: 'cape', name: 'Hero cape', at: 50 },
] as const

export type Gift = (typeof GIFTS)[number]['id']

export const isGift = (id: unknown): id is Gift => GIFTS.some((g) => g.id === id)
/** What exactly this bone brought, if anything. */
export const giftAt = (bones: number) => GIFTS.find((g) => bones === g.at) ?? null
export const nextGift = (bones: number) => GIFTS.find((g) => bones < g.at) ?? null
