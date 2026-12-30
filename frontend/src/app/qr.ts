/**
 * Draws a QR code, so a friend can point a camera at the screen. Written out here because a
 * library or a web service would be a lot of weight, or a leak, for one small square.
 *
 * Text up to 213 bytes, error correction level M: about 15% of it may be dirty or covered.
 * The steps are those of the standard (ISO 18004): bytes, spare bytes, squares, best mask.
 */

/** For versions 1 to 10 at level M: spare bytes in each block, and the number of blocks. */
const SPARE = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26]
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5]
/** All bytes that fit in the square, data and spare. */
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346]
/** Centres of the small alignment squares. */
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]]

/* ---------- arithmetic of the spare bytes (Reed-Solomon) ---------- */

function times(a: number, b: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((b >>> i) & 1) * a
  }
  return z
}

function spareBytes(data: number[], n: number): number[] {
  const divisor = Array<number>(n).fill(0)
  divisor[n - 1] = 1
  let root = 1
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) divisor[j] = times(divisor[j], root) ^ (divisor[j + 1] ?? 0)
    root = times(root, 2)
  }
  const rest = Array<number>(n).fill(0)
  for (const byte of data) {
    const f = byte ^ rest.shift()!
    rest.push(0)
    divisor.forEach((d, i) => (rest[i] ^= times(d, f)))
  }
  return rest
}

/** The text as bytes, padded, cut into blocks, each with its spare bytes, then dealt out like cards. */
function allBytes(text: string): { version: number; bytes: number[] } {
  const input = [...new TextEncoder().encode(text)]
  const room = (v: number) => TOTAL[v - 1] - SPARE[v - 1] * BLOCKS[v - 1]
  const sizeBits = (v: number) => (v < 10 ? 8 : 16)
  let version = 1
  while (version <= 10 && 4 + sizeBits(version) + input.length * 8 > room(version) * 8) version++
  if (version > 10) throw new Error('too long for one code')

  const bits: number[] = []
  const put = (value: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  put(0b0100, 4) // "bytes follow"
  put(input.length, sizeBits(version))
  for (const b of input) put(b, 8)
  put(0, Math.min(4, room(version) * 8 - bits.length))
  put(0, (8 - (bits.length % 8)) % 8)
  for (let pad = 0xec; bits.length < room(version) * 8; pad ^= 0xec ^ 0x11) put(pad, 8)
  const data = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((n, b) => n * 2 + b, 0))

  const count = BLOCKS[version - 1]
  const spare = SPARE[version - 1]
  const short = Math.floor(data.length / count)
  const long = data.length % count // this many blocks at the end hold one byte more
  let at = 0
  const blocks = Array.from({ length: count }, (_, i) => {
    const part = data.slice(at, (at += short + (i >= count - long ? 1 : 0)))
    return { part, extra: spareBytes(part, spare) }
  })
  const bytes: number[] = []
  for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.part.length) bytes.push(b.part[i])
  for (let i = 0; i < spare; i++) for (const b of blocks) bytes.push(b.extra[i])
  return { version, bytes }
}

/* ---------- the square ---------- */

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

/** Lower is easier to read for a camera: no long runs, no blocks, no false corners, half dark. */
function hardToRead(m: boolean[][]): number {
  const size = m.length
  let score = 0
  for (const line of [...m, ...m.map((_, x) => m.map((row) => row[x]))]) {
    const s = line.map((d) => (d ? 1 : 0)).join('')
    for (const run of s.match(/0{5,}|1{5,}/g) ?? []) score += run.length - 2
    for (const corner of ['10111010000', '00001011101']) for (let i = s.indexOf(corner); i >= 0; i = s.indexOf(corner, i + 1)) score += 40
  }
  for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) if (m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) score += 3
  const dark = m.flat().filter(Boolean).length / (size * size)
  return score + Math.floor(Math.abs(dark - 0.5) * 20) * 10
}

/** The code as rows of squares, true is dark. Leave 4 light squares around it when drawing. */
export function qr(text: string): boolean[][] {
  const { version, bytes } = allBytes(text)
  const size = 17 + 4 * version
  const grid: (boolean | undefined)[][] = Array.from({ length: size }, () => Array<boolean | undefined>(size).fill(undefined))
  const set = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) grid[y][x] = dark
  }

  // Fixed parts: two dotted lines, three corners, the small alignment squares.
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy))
        set(cx + dx, cy + dy, ring !== 2 && ring !== 4)
      }
  const centres = ALIGN[version - 1]
  const end = centres.length - 1
  centres.forEach((cy, i) =>
    centres.forEach((cx, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === end) || (i === end && j === 0)) return
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
    }),
  )

  /** Which mask was used, written twice beside the corners. Level M is 00. */
  const drawFormat = (mask: number) => {
    let rest = mask
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537)
    const bits = ((mask << 10) | rest) ^ 0x5412
    const bit = (i: number) => ((bits >>> i) & 1) === 1
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  drawFormat(0)
  if (version >= 7) {
    let rest = version
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25)
    const bits = (version << 12) | rest
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1
      const a = size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      set(a, b, dark)
      set(b, a, dark)
    }
  }

  // The bytes run up and down in columns two wide, from the bottom right, around the fixed parts.
  const free: [number, number][] = []
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    const up = ((right + 1) & 2) === 0
    for (let v = 0; v < size; v++) for (const x of [right, right - 1]) {
      const y = up ? size - 1 - v : v
      if (grid[y][x] === undefined) free.push([x, y])
    }
  }
  const dark = free.map((_, i) => i < bytes.length * 8 && ((bytes[i >>> 3] >>> (7 - (i & 7))) & 1) === 1)

  let best: boolean[][] = []
  let least = Infinity
  MASKS.forEach((mask, n) => {
    drawFormat(n)
    free.forEach(([x, y], i) => (grid[y][x] = dark[i] !== mask(x, y)))
    const score = hardToRead(grid as boolean[][])
    if (score < least) {
      least = score
      best = grid.map((row) => [...row]) as boolean[][]
    }
  })
  return best
}
