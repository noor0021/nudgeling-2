import { memo, type CSSProperties, type RefObject } from 'react'

/**
 * Everything somebody should do, stacked up to the sky. It is only in the introduction: Biscuit
 * nudges it once, and all that is left is one sheet of paper with one tiny step.
 */
type Kind = 'spine' | 'pages' | 'sheets' | 'folder'
export type Piece = [kind: Kind, wide: number, high: number, x: number, turn: number, colour?: string]

export const LILAC = '#9c8fc4'
export const ROSE = '#e39a8b'
export const BLUE = '#8fa8c8'
export const GREEN = '#6e9479'
export const SUN = '#f3d98c'

/** From the ground up. How many of them are there depends on how much sky there is. */
const PIECES: Piece[] = [
  ['pages', 124, 28, 0, 0, LILAC], ['spine', 112, 22, -4, -1.5, ROSE], ['sheets', 118, 14, 3, 1], ['spine', 120, 24, 5, 1.5, BLUE], ['pages', 100, 26, -5, -2, GREEN],
  ['folder', 114, 18, 2, 1, SUN], ['spine', 96, 20, 6, 2.5, '#b7acd6'], ['sheets', 108, 14, -3, -2], ['pages', 110, 28, 0, -1, ROSE], ['spine', 90, 22, -7, 2, GREEN],
  ['spine', 104, 20, 4, -2.5, '#f3c3b9'], ['sheets', 100, 13, 0, 2], ['pages', 94, 26, 6, 1.5, BLUE], ['folder', 102, 17, -4, -2, '#cfc5ea'], ['spine', 84, 22, 2, -3, LILAC],
  ['sheets', 96, 13, 5, 3], ['pages', 88, 26, -5, -1.5, SUN], ['spine', 92, 20, 3, 3, ROSE], ['spine', 78, 22, -2, -3.5, BLUE], ['sheets', 84, 13, 2, 4],
]

/** Always the same luck, so it never looks different from what was tested. */
const luck = (i: number, n: number) => {
  const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453
  return v - Math.floor(v)
}

const STACK = PIECES.reduce<{ piece: Piece; y: number }[]>((all, piece) => {
  const last = all.at(-1)
  return [...all, { piece, y: last ? last.y + last.piece[2] : 0 }]
}, [])

export const Pile = memo(function Pile({ at, bursts }: { at: RefObject<HTMLDivElement | null>; bursts: boolean }) {
  return (
    <div ref={at} className="w-pile" data-bursts={bursts || undefined} aria-hidden="true">
      <i className="w-pile-shade" />
      <div className="w-lean">
        {STACK.map(({ piece: [kind, wide, high, x, turn, colour], y }, i) => (
          <span
            key={i}
            className="w-piece"
            data-top={y + high}
            style={
              {
                left: x - wide / 2,
                bottom: y,
                rotate: `${turn}deg`,
                '--i': i,
                // His head hits it about here: what is near flies first and farthest.
                '--late': `${Math.abs(i - 5) * 13}ms`,
                '--fx': `${Math.round((luck(i, 1) - 0.34) * 420)}px`,
                '--fy': `${Math.round(-70 - luck(i, 2) * 150)}px`,
                '--fr': `${Math.round((luck(i, 3) - 0.5) * 760)}deg`,
              } as CSSProperties
            }
          >
            <svg viewBox={`0 0 ${wide} ${high}`} width={wide} height={high}>
              <Drawn kind={kind} w={wide} h={high} colour={colour ?? '#fffdf8'} i={i} />
            </svg>
          </span>
        ))}
      </div>
      <svg className="w-last" viewBox="0 0 104 66" width="104" height="66">
        <rect width="104" height="66" rx="9" fill="#fffdf8" />
        <path d="M22 26H82M33 40H71" stroke="#3d405b" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </div>
  )
})

export function Drawn({ kind, w, h, colour, i }: { kind: Kind; w: number; h: number; colour: string; i: number }) {
  switch (kind) {
    case 'spine':
      return (
        <>
          <rect width={w} height={h} rx="4.5" fill={colour} />
          <path d={`M${w * 0.12} 0V${h}M${w * 0.88} 0V${h}`} stroke="#fffdf8" strokeOpacity=".5" strokeWidth="4" />
          <path d={`M${w * 0.34} ${h / 2}H${w * (0.56 + luck(i, 4) * 0.14)}`} stroke="#fffdf8" strokeOpacity=".8" strokeWidth="4" strokeLinecap="round" />
        </>
      )
    case 'pages':
      return (
        <>
          <rect width={w} height={h} rx="4.5" fill={colour} />
          <path d={`M${w} 4.5H9A${(h - 9) / 2} ${(h - 9) / 2} 0 0 0 9 ${h - 4.5}H${w}Z`} fill="#fffdf8" />
          <path d={`M12 ${h * 0.4}H${w}M12 ${h * 0.6}H${w}`} stroke="#e3dccd" strokeWidth="1.2" />
        </>
      )
    case 'folder':
      return (
        <>
          <rect x="5" width={w - 16} height={h * 0.6} rx="2" fill="#fffdf8" />
          <path d={`M4 5H${w * 0.3}L${w * 0.3 + 6} 9H${w - 4}A4 4 0 0 1 ${w} 13V${h - 4}A4 4 0 0 1 ${w - 4} ${h}H4A4 4 0 0 1 0 ${h - 4}V9A4 4 0 0 1 4 5Z`} fill={colour} />
        </>
      )
    default:
      return Array.from({ length: Math.round(h / 3.4) }, (_, n) => <rect key={n} x={luck(i, n) * 9} y={h - 3.4 * (n + 1)} width={w - 10} height="3.4" rx="1" fill="#fffdf8" stroke="#ddd3c0" strokeWidth=".8" />)
  }
}
