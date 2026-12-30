import { PAIR, SCENES, type Prop } from './scenes.ts'
import { BonePath } from './Biscuit.tsx'

/**
 * The things around Biscuit, in the pixels of the design: 0 0 is the middle of the free space,
 * at its lower edge.
 */
export function Props({ of, took, friend, winter, layer }: { of: Prop[]; took: boolean; friend: boolean; winter: boolean; layer: 'back' | 'front' }) {
  return of.map((p) => (
    <svg key={p} className={`w-prop w-${p}`} viewBox="-195 -300 390 300" width="390" height="300">
      {layer === 'back' ? <Back prop={p} took={took} winter={winter} /> : <Front prop={p} friend={friend} />}
    </svg>
  ))
}

function Back({ prop, took, winter }: { prop: Prop; took: boolean; winter: boolean }) {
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
          {winter && <Snowed />}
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

/** Snow on the roof of the kennel, and a wreath over its door. */
const Snowed = () => (
  <>
    <path className="w-frost-roof" d="M-56-45.5C-40-59-18-78 0-92.5C18-78 40-59 56-45.5C52-41.5 46-43 43-47C38-43 32-47 30-52C24-49 19-55 18-59C12-58 6-64 0-71C-6-64-12-58-18-59C-19-55-24-49-30-52C-32-47-38-43-43-47C-46-43-52-41.5-56-45.5Z" />
    <g transform="translate(0 -52)">
      <circle className="w-wreath" r="7" />
      <path className="w-wreath-bow" d="M0 7C-2 3-8 3-7.5 7C-8 11-2 11 0 7C2 3 8 3 7.5 7C8 11 2 11 0 7Z" />
      <circle className="w-berry" cx="-5.2" cy="-4.6" r="1.7" />
      <circle className="w-berry" cx="5.4" cy="-4.4" r="1.7" />
      <circle className="w-berry" cy="-7" r="1.7" />
    </g>
  </>
)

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
