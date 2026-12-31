import type { Side } from './stage.ts'

/**
 * Where everything stands on each screen, in the pixels of the design (390 wide). The numbers are
 * measured from two lines: the middle of the free space, and its lower edge. Up is negative.
 */
/** How far from his middle the tree of the winter world stands. On the back hill, or if there is no sky above that, on the front one. */
type Lot = number | readonly [x: number, on: 'near']

export type SceneId =
  | 'door' | 'hello' | 'enter' | 'pile' | 'step' | 'nights' | 'energy' | 'today' | 'done' | 'start' | 'bones' | 'safe' | 'tools' | 'music' | 'focus' | 'dump' | 'habits' | 'breathe' | 'buddy' | 'pick' | 'empty' | 'welcome' | 'get' | 'plain'

export type Prop = 'bones' | 'fetch' | 'treat' | 'kennel' | 'notes' | 'desk'

export type Scene = {
  sky: string
  /** back and front hill */
  land: [string, string]
  /** height of the left edge of both hills. Without a second one, the first is the ground. */
  hills: [number, number | null]
  /** feet of Biscuit, and his size. Null: he is not here. */
  dog: { x: number; y: number; k: number } | null
  /** middle of the sun, from the right and from the top, and from the top in a short window */
  sun: [number, number, number?] | null
  /** how high the free space is in the design. More or less of it makes the picture grow or shrink. */
  room: number
  /** the page is about him, so on a phone he may be a little larger than everywhere else */
  star?: true
  /** how far above the lower edge the lowest thing around him ends, when that is not his own feet */
  foot?: number
  /** the picture never grows beyond this on a phone, so that nothing is cut at the sides */
  most?: number
  /** the largest he gets on tablets, next to the drawing of the design */
  big?: number
  props?: Prop[]
  /** the foot of the pile in the introduction, and how far it reaches to his side */
  pile?: { x: number; y: number; half: number }
  /** the foot of the books that somebody piles up themselves (ui/Books.tsx) */
  books?: { x: number; y: number }
  /** a screen to concentrate or to feel safe on: no butterfly and no petals here, and only a little snow */
  calm?: true
  /** in the winter world, on phones and tablets: where the tree stands. Without this there is no room for it. */
  tree?: Lot
  /** where there is room for his bubble, on phones and tablets */
  says?: Side
  /** With this much free space he comes to the middle, above the small choices. `aside`: a step to make room for his bubble. */
  roomy?: { from: number; room: number; most?: number; hills: [number, number | null]; dog: { x: number; y: number; k: number }; says?: Side; aside?: number; cast?: number; tree?: Lot }
  /** wide screens: how far down the ground is (0 to 1), where he stands between the content and the edge, and his size. `tree`: its place in winter and its size, if they are not the usual ones. */
  wide: { ground: number; at: number; k: number; sun: [number, number]; tree?: [at: number, k: number] }
}

const GRASS: [string, string] = ['#dcebd9', '#c9dfc8']
const DUSK: [string, string] = ['#d3dce8', '#c3d3cf']
const SKY = { sky: '#eaf4f8', meadow: '#f3f7ef', cream: '#fbf6e9', linen: '#f6f4ec', safe: '#e9e6f4', down: '#eeeaf6' }

/** Two at one desk are a little smaller, and so are their laptops. */
export const PAIR = 0.86

/** He greets somebody, or sits by while they sign up. */
const GREETS: Scene = { sky: SKY.sky, land: GRASS, hills: [-116, -50], dog: { x: -86, y: -66, k: 1.05 }, sun: null, room: 260, big: 2.3, says: 'right', roomy: { from: 390, room: 372, most: 1.65, hills: [-128, -62], dog: { x: 0, y: -68, k: 1.4 }, says: 'above', tree: 130 }, wide: { ground: 0.76, at: 0.5, k: 1, sun: [0.87, 0.18] } }

export const SCENES: Record<SceneId, Scene> = {
  door: { star: true, sky: SKY.sky, land: GRASS, hills: [-172, -106], dog: { x: 0, y: -86, k: 1.6 }, sun: [62, 90], room: 366, big: 2.6, tree: -132, wide: { ground: 0.74, at: 0.5, k: 1, sun: [0.86, 0.2] } },
  hello: { ...GREETS, star: true },
  /** to sign up or log in */
  enter: GREETS,
  /** to get the app on a phone */
  get: GREETS,
  // The introduction: the pile, the tiny step with its bone, and the days that go by.
  pile: { star: true, calm: true, sky: SKY.sky, land: GRASS, hills: [-116, -50], dog: { x: -92, y: -58, k: 1.02 }, foot: 48, sun: null, room: 372, most: 1.25, big: 2, pile: { x: 84, y: -48, half: 62 }, says: 'above', wide: { ground: 0.8, at: 0.54, k: 0.86, sun: [0.56, 0.14] } },
  step: { star: true, calm: true, sky: SKY.cream, land: GRASS, hills: [-116, -50], dog: { x: -86, y: -66, k: 1.05 }, sun: null, room: 260, most: 1.25, big: 2, props: ['treat'], says: 'right', wide: { ground: 0.76, at: 0.5, k: 1, sun: [0.88, 0.24] } },
  nights: { star: true, calm: true, sky: SKY.sky, land: GRASS, hills: [-116, -50], dog: { x: 0, y: -62, k: 1.2 }, sun: [58, 196, 158], room: 372, says: 'above', tree: -128, wide: { ground: 0.76, at: 0.5, k: 1, sun: [0.86, 0.2] } },
  energy: { sky: SKY.sky, land: GRASS, hills: [-172, -106], dog: { x: 0, y: -86, k: 1 }, sun: [62, 196, 138], room: 378, most: 1.3, props: ['bones'], tree: -126, wide: { ground: 0.74, at: 0.5, k: 1, sun: [0.86, 0.2] } },
  today: { sky: SKY.meadow, land: GRASS, hills: [-130, -64], dog: { x: 135, y: -69, k: 0.6 }, sun: [44, 62, 50], room: 241, says: 'left', roomy: { from: 168, room: 262, hills: [-104, -38], dog: { x: 0, y: -16, k: 1.15 }, says: 'left', aside: 90, tree: -132 }, tree: -40, wide: { ground: 0.78, at: 0.55, k: 0.92, sun: [0.9, 0.16] } },
  done: { sky: SKY.meadow, land: GRASS, hills: [-130, -64], dog: { x: 135, y: -69, k: 0.6 }, sun: [44, 62, 50], room: 241, props: ['bones'], roomy: { from: 150, room: 262, most: 1.16, hills: [-104, -38], dog: { x: 0, y: -16, k: 1.25 }, cast: 70, tree: [-134, 'near'] }, tree: -40, wide: { ground: 0.76, at: 0.5, k: 1.08, sun: [0.9, 0.16] } },
  start: { calm: true, sky: SKY.cream, land: GRASS, hills: [-154, -88], dog: { x: -45, y: -117, k: 1.1 }, sun: null, room: 280, most: 1.25, props: ['fetch'], books: { x: 132, y: -92 }, tree: 150, wide: { ground: 0.72, at: 0.42, k: 1.06, sun: [0.88, 0.24] } },
  bones: { sky: SKY.linen, land: GRASS, hills: [-84, -14], dog: { x: -65, y: -8, k: 0.72 }, sun: null, room: 147, most: 1.08, props: ['kennel'], says: 'above', wide: { ground: 0.76, at: 0.34, k: 0.85, sun: [0.84, 0.15], tree: [0.405, 0.92] } },
  safe: { calm: true, sky: SKY.safe, land: DUSK, hills: [-130, -50], dog: { x: 0, y: -54, k: 0.8 }, sun: [70, 84, 44], room: 168, most: 1.2, wide: { ground: 0.76, at: 0.5, k: 0.96, sun: [0.85, 0.2] } },
  tools: { sky: SKY.linen, land: [GRASS[0], GRASS[0]], hills: [-60, null], dog: { x: 0, y: -11, k: 0.6 }, sun: null, room: 92, says: 'below', wide: { ground: 0.82, at: 0.56, k: 0.92, sun: [0.91, 0.18] } },
  music: { calm: true, sky: SKY.down, land: [GRASS[0], GRASS[0]], hills: [-32, null], dog: { x: 0, y: -24, k: 0.8 }, sun: null, room: 202, props: ['notes'], tree: -152, wide: { ground: 0.76, at: 0.5, k: 1, sun: [0.86, 0.17] } },
  focus: { calm: true, sky: SKY.cream, land: [GRASS[0], GRASS[0]], hills: [54, null], dog: { x: 0, y: -31, k: 0.75 }, sun: null, room: 185, wide: { ground: 0.8, at: 0.52, k: 0.9, sun: [0.89, 0.2] } },
  dump: { calm: true, sky: SKY.meadow, land: GRASS, hills: [130, null], dog: null, sun: null, room: 160, wide: { ground: 0.8, at: 0.5, k: 0.9, sun: [0.87, 0.16] } },
  habits: { sky: SKY.sky, land: [GRASS[0], GRASS[0]], hills: [-70, null], dog: { x: 0, y: -64, k: 0.65 }, sun: null, room: 260, tree: -122, wide: { ground: 0.8, at: 0.48, k: 0.92, sun: [0.86, 0.22] } },
  breathe: { calm: true, sky: SKY.down, land: [GRASS[0], GRASS[0]], hills: [-70, null], dog: { x: 0, y: -60, k: 1 }, sun: null, room: 260, tree: -122, wide: { ground: 0.8, at: 0.48, k: 0.92, sun: [0.86, 0.22] } },
  buddy: { calm: true, sky: SKY.cream, land: [GRASS[0], GRASS[0]], hills: [54, null], dog: { x: 0, y: -136, k: 1 }, foot: 64, sun: null, room: 367, most: 1.2, props: ['desk'], wide: { ground: 0.84, at: 0.5, k: 1.1, sun: [0.88, 0.18] } },
  pick: { sky: SKY.meadow, land: [GRASS[0], GRASS[0]], hills: [-90, null], dog: { x: 0, y: -85, k: 0.75 }, sun: null, room: 326, tree: -122, wide: { ground: 0.76, at: 0.5, k: 0.96, sun: [0.87, 0.2] } },
  empty: { sky: SKY.meadow, land: [GRASS[0], GRASS[0]], hills: [-84, null], dog: { x: 0, y: -80, k: 0.75 }, sun: null, room: 200, tree: -124, wide: { ground: 0.77, at: 0.5, k: 0.98, sun: [0.88, 0.17] } },
  welcome: { sky: SKY.sky, land: GRASS, hills: [-116, -50], dog: { x: 0, y: -90, k: 1.2 }, sun: null, room: 448, tree: -130, wide: { ground: 0.74, at: 0.5, k: 1.06, sun: [0.86, 0.18] } },
  plain: { calm: true, sky: SKY.linen, land: GRASS, hills: [-60, null], dog: { x: 104, y: -40, k: 0.9 }, sun: null, room: 176, wide: { ground: 0.8, at: 0.55, k: 0.9, sun: [0.88, 0.18] } },
}
