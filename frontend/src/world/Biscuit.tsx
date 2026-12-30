import type { CSSProperties } from 'react'
import { Behind, BehindHead, Boot, OnBack, OnBody, OnEyes, OnHead, OnNeck } from './Clothes.tsx'

export type Pose = 'sit' | 'walk' | 'run' | 'sniff' | 'lie' | 'desk'
export type Mood = 'happy' | 'joy' | 'calm' | 'sleepy' | 'asleep' | 'listen' | 'jam' | 'think' | 'shy' | 'peek'

type Props = {
  /** how wide the drawing is, in pixels. He is drawn 160 wide. */
  size?: number
  pose?: Pose
  mood?: Mood
  bone?: boolean
  wears?: string | null
  /** a Santa cap and a muffler. What he has on his head or around his neck waits meanwhile, the rest stays on. */
  winter?: boolean
  barking?: boolean
  /** his mouth moves, for as long as he explains something */
  talking?: boolean
  /** a small thing he does by himself while nothing happens */
  idle?: string | null
  className?: string
  style?: CSSProperties
}

const BONE = 'M-18-6L18-6C19-16 33-14 30-4C29.33-2 28-.67 26 0C28 .67 29.33 2 30 4C33 14 19 16 18 6L-18 6C-19 16-33 14-30 4C-29.33 2-28 .67-26 0C-28-.67-29.33-2-30-4C-33-14-19-16-18-6Z'

/** A bone, drawn around its middle: 61 wide, 24 high. */
export const BonePath = ({ dashed = false }: { dashed?: boolean }) => <path className={dashed ? 'bone-dashed' : 'bone'} d={BONE} />

export function Bone({ size = 61, turn = 0, dashed = false, className }: { size?: number; turn?: number; dashed?: boolean; className?: string }) {
  return (
    <svg className={className} width={size} height={size * 0.42} viewBox="-32 -13.4 64 26.8" aria-hidden="true">
      <g transform={`rotate(${turn})`}>
        <BonePath dashed={dashed} />
      </g>
    </svg>
  )
}

/** The leg reaches from the hip to wherever the paw is, so the two can never come apart. */
const Leg = ({ name, boots }: { name: string; boots: boolean }) => (
  <g className={`b-leg b-${name}`}>
    <g className="b-shin">
      <path className="b-step" d={name.endsWith('back') ? 'M-12-1A12 12 0 0 1 12-1C12 9 6.8 13 6.6 22A6.6 6.6 0 0 1-6.6 22C-6.8 14-12 9-12-1Z' : 'M-8.6 0A8.6 8.6 0 0 1 8.6 0C8.6 9 6.8 14 6.6 22A6.6 6.6 0 0 1-6.6 22C-6.8 14-8.6 9-8.6 0Z'} />
    </g>
    <g className="b-foot">
      <g className="b-paw">{boots ? <Boot /> : <ellipse cy="26" rx="13" ry="8" />}</g>
    </g>
  </g>
)

/**
 * Biscuit. One drawing with joints: every part has a place for each pose, and CSS moves it there.
 * Sitting is exactly the drawing of the design. He walks to the left; to walk right he is mirrored.
 */
export function Biscuit({ size = 160, pose = 'sit', mood = 'happy', bone = false, wears = null, winter = false, barking = false, talking = false, idle = null, className = '', style }: Props) {
  const boots = wears === 'boots'
  const warm = winter ? 'winter' : wears
  return (
    <svg
      className={`biscuit ${className}`}
      width={size}
      height={size}
      viewBox="-80 -60 160 160"
      data-pose={pose}
      data-mood={mood}
      data-bark={barking || undefined}
      data-talk={talking || undefined}
      data-idle={idle ?? undefined}
      data-bone={bone || undefined}
      data-wears={wears ?? undefined}
      style={style}
      aria-hidden="true"
    >
      <g className="b-all">
        <Leg name="far-front" boots={boots} />
        <Leg name="far-back" boots={boots} />
        <g className="b-ride">
          <g className="b-front">
            <Behind id={wears} />
          </g>
          <g className="b-tail">
            <path className="b-wag" d="M26 66C52 62 56 40 50 30" />
          </g>
          <g className="b-body">
            <ellipse className="b-breath b-fur" cy="50" rx="32" ry="36" />
          </g>
          {/* The neck. It goes deep into the head and the chest, so nothing shows between them, however he moves. */}
          <path className="b-nape" d="M0 4V36" />
          <g className="b-belly">
            <ellipse className="b-breath b-cream" cy="58" rx="18" ry="24" />
          </g>
          <g className="b-body">
            <g className="b-breath b-front">
              <OnBody id={wears} />
            </g>
            <g className="b-breath b-flank">
              <OnBody id={wears} side />
            </g>
          </g>
        </g>
        <Leg name="near-back" boots={boots} />
        <g className="b-ride">
        <g className="b-back">
          <OnBack id={wears} />
        </g>
        <g className="b-side">
          <path className="b-collar" d="M-31 26.5C-22 31.5-4 27.5 7 13" />
          <OnNeck id={warm} side />
        </g>
        <g className="b-head">
          <g className="b-nod">
            <g className="b-tilt">
              <BehindHead id={warm} />
              <ellipse className="b-fur" cy="-4" rx="34" ry="30" />
              <g className="b-ear b-ear-left">
                <g className="b-swish">
                  <ellipse className="b-flap" cx="-33" rx="12" ry="25" transform="rotate(18 -33 0)" />
                </g>
              </g>
              <g className="b-ear b-ear-right">
                <g className="b-swish">
                  <ellipse className="b-flap" cx="33" rx="12" ry="25" transform="rotate(-18 33 0)" />
                </g>
              </g>
              <g className="b-face">
                <g className="b-snout">
                  <ellipse className="b-cream" cy="8" rx="19" ry="14" />
                </g>
                <g className="b-eyes">
                  <g className="b-open">
                    <circle cx="-12" cy="-8" r="3.2" />
                    <circle cx="12" cy="-8" r="3.2" />
                  </g>
                  <path className="b-smile" d="M-16-6.5C-14.5-10.5-9.5-10.5-8-6.5M8-6.5C9.5-10.5 14.5-10.5 16-6.5" />
                  <path className="b-shut" d="M-16-8.5C-14.5-5.5-9.5-5.5-8-8.5M8-8.5C9.5-5.5 14.5-5.5 16-8.5" />
                </g>
                <g className="b-snout">
                  <g className="b-woof">
                    <ellipse cy="15.5" rx="8" ry="7.5" />
                    <ellipse className="b-tongue" cy="19.5" rx="4.6" ry="3" />
                  </g>
                  <ellipse className="b-nose" cy="2" rx="6.5" ry="4.5" />
                  <g className="b-mouth">
                    <path className="b-lips" d="M-7 11C-4.3 13.7-2 13.7 0 11C2 13.7 4.3 13.7 7 11" />
                    <path className="b-tongue b-lick" d="M-4 15C-1.3 21.7 1.3 21.7 4 15Z" />
                  </g>
                  <g className="b-carry">
                    <g transform="translate(0 17) rotate(-4) scale(.78)">
                      <BonePath />
                    </g>
                  </g>
                </g>
                <OnEyes id={wears} />
              </g>
              <OnHead id={warm} />
            </g>
          </g>
        </g>
        <g className="b-neck">
          <path className="b-collar" d="M-22 24C-7.3 32 7.3 32 22 24" />
          <OnNeck id={warm} />
        </g>
        {/* His paws over his eyes, while somebody types a password. */}
        <g className="b-hands">
          {[-1, 1].map((x) => (
            <g key={x} className={x < 0 ? 'b-hand' : 'b-hand b-hand-right'}>
              <path d={`M${21 * x} 44C${33 * x} 30 ${31 * x} 10 ${15 * x}-5`} />
              <ellipse cx={13 * x} cy="-8" rx="12" ry="9.5" transform={`rotate(${-28 * x} ${13 * x} -8)`} />
            </g>
          ))}
        </g>
        </g>
        <Leg name="near-front" boots={boots} />
      </g>
    </svg>
  )
}
