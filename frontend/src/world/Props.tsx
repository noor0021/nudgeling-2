import { PAIR, SCENES, type Prop } from './scenes.ts'
import { BonePath } from './Biscuit.tsx'

/**
 * The things around Biscuit, in the pixels of the design: 0 0 is the middle of the free space,
 * at its lower edge.
 */
export function Props({ of, took, friend, layer }: { of: Prop[]; took: boolean; friend: boolean; layer: 'back' | 'front' }) {
  return of.map((p) => (
    <svg key={p} className={`w-prop w-${p}`} viewBox="-195 -300 390 300" width="390" height="300">
      {layer === 'back' ? <Back prop={p} took={took} /> : <Front prop={p} friend={friend} />}
    </svg>
  ))
}

function Back({ prop, took }: { prop: Prop; took: boolean }) {
  switch (prop) {
    case 'bones':
      return (
        <>
          <g transform="translate(-103 -94) rotate(-17) scale(.8)"><BonePath /></g>
          <g transform="translate(109 -86) rotate(22) scale(.7)"><BonePath /></g>
        </>
      )
    case 'fetch':
      return (
        <g className="w-lies" data-took={took || undefined} transform="translate(67 -134) rotate(-12) scale(1.2)"><BonePath /></g>
      )
    case 'treat':
      return (
        <g className="w-lies" data-took={took || undefined} transform="translate(67 -83) rotate(-12) scale(1.2)"><BonePath /></g>
      )
    case 'kennel':
      return (
        <g transform="translate(97 -14)">
          <path fill="#f4d3c6" d="M-44 0V-46L0-82L44-46V0Z" />
          <path fill="none" stroke="#a98572" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" d="M-54-42L0-88L54-42" />
          <path className="w-door" d="M-16 0V-26A16 16 0 0 1 16-26V0Z" />
        </g>
      )
    case 'notes':
      return (
        <>
          <g className="w-note"><Note x={-105} y={-66} /></g>
          <g className="w-note"><Note x={105} y={-90} /></g>
        </>
      )
    default:
      return null
  }
}

function Front({ prop, friend }: { prop: Prop; friend: boolean }) {
  if (prop !== 'desk') return null
  const half = friend ? 150 : 100
  return (
    <>
      {(friend ? [-66, 66] : [0]).map((x) => (
        <g key={x} transform={friend ? `translate(${x} ${SCENES.buddy.dog!.y * (1 - PAIR)}) scale(${PAIR})` : undefined}>
          <path fill="#9c8fc4" d="M-45-150L-35-194H35L45-150Z" />
          <circle fill="#fffdf8" cy="-172" r="6" />
        </g>
      ))}
      <rect fill="#c9a581" x={-half} y="-150" width={half * 2} height="16" rx="8" />
      <rect fill="#c9a581" x={-half + 17} y="-134" width="10" height="70" />
      <rect fill="#c9a581" x={half - 27} y="-134" width="10" height="70" />
    </>
  )
}

const Note = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} fill="#9c8fc4">
    <circle r="6" />
    <path d="M5 0V-26L19-31V-26L8-22V0Z" />
  </g>
)
